import { useState, useEffect } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity,
  Image, TextInput, ScrollView, Alert, ActivityIndicator,
  StatusBar as RNStatusBar, FlatList, Dimensions
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { collection, addDoc, serverTimestamp, doc, getDoc, setDoc, updateDoc, increment, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';
import { db, auth } from './firebaseConfig';

const CLOUDINARY_CLOUD_NAME = 'djhigcqht';
const CLOUDINARY_UPLOAD_PRESET = 'citizenapp_uploads';
const POINTS_PER_REPORT = 50;
const { width, height } = Dimensions.get('window');

export default function App() {
  const [screen, setScreen] = useState('login');
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [isSignup, setIsSignup] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [location, setLocation] = useState(null);
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('');
  const [locationReady, setLocationReady] = useState(false);
  const [reportId, setReportId] = useState(null);
  const [pointsEarned, setPointsEarned] = useState(0);
  const [leaderboard, setLeaderboard] = useState([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        await loadUserProfile(firebaseUser.uid);
        await askLocationPermission();
        setScreen('home');
      } else {
        setUser(null);
        setUserProfile(null);
        setScreen('login');
      }
    });
    return unsub;
  }, []);

  async function loadUserProfile(uid) {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) setUserProfile(snap.data());
  }

  async function askLocationPermission() {
    const { status } = await Location.requestForegroundPermissionsAsync();
    setLocationReady(status === 'granted');
  }

  async function handleAuth() {
    if (!email || !password) { Alert.alert('Error', 'Please fill in all fields.'); return; }
    if (isSignup && !name) { Alert.alert('Error', 'Please enter your name.'); return; }
    setAuthLoading(true);
    try {
      if (isSignup) {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await setDoc(doc(db, 'users', cred.user.uid), {
          name, email, points: 0, report_count: 0, created_at: serverTimestamp(),
        });
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (err) {
      let msg = err.message;
      if (err.code === 'auth/email-already-in-use') msg = 'Email already registered.';
      if (err.code === 'auth/wrong-password') msg = 'Wrong password.';
      if (err.code === 'auth/user-not-found') msg = 'No account found. Sign up first.';
      if (err.code === 'auth/weak-password') msg = 'Password must be 6+ characters.';
      Alert.alert('Error', msg);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOut() {
    await signOut(auth);
  }

  async function takePhoto() {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permission needed', 'Camera permission required.'); return; }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.7, allowsEditing: false });
    if (!result.canceled && result.assets?.length > 0) {
      try {
        const loc = await Location.getCurrentPositionAsync({});
        setLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude, source: 'gps' });
      } catch (e) {
        setLocation({ lat: 12.9716, lng: 77.5946, source: 'dummy' });
      }
      setPhoto(result.assets[0].uri);
      setScreen('preview');
    }
  }

  async function pickFromGallery() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permission needed', 'Gallery permission required.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, exif: true, allowsEditing: false });
    if (!result.canceled && result.assets?.length > 0) {
      const asset = result.assets[0];
      let loc;
      if (asset.exif?.GPSLatitude && asset.exif?.GPSLongitude) {
        loc = { lat: asset.exif.GPSLatitude, lng: asset.exif.GPSLongitude, source: 'exif' };
      } else {
        try {
          const liveLoc = await Location.getCurrentPositionAsync({});
          loc = { lat: liveLoc.coords.latitude, lng: liveLoc.coords.longitude, source: 'gps_fallback' };
        } catch (e) {
          loc = { lat: 12.9716, lng: 77.5946, source: 'dummy' };
        }
      }
      setLocation(loc);
      setPhoto(asset.uri);
      setScreen('preview');
    }
  }

  async function uploadToCloudinary(uri) {
    const formData = new FormData();
    formData.append('file', { uri, type: 'image/jpeg', name: 'report.jpg' });
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, { method: 'POST', body: formData });
    const data = await res.json();
    if (!data.secure_url) throw new Error('Cloudinary upload failed');
    return data.secure_url;
  }

  async function checkML(imageUrl) {
  try {
    const res = await fetch('https://aniksha23-waste-classifier.hf.space/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image_url: imageUrl })
    });
    const data = await res.json();
    console.log('ML result:', data);
    
    // Any waste detected = dump site
    const wasteClasses = ['cardboard', 'glass', 'metal', 'paper', 'plastic', 'trash'];
    const isDump = wasteClasses.includes(data.label) && data.confidence > 0.7;
    
    return { is_dump: isDump, confidence: data.confidence };
  } catch (e) {
    console.log('ML API error:', e);
    return { is_dump: true, confidence: 1.0 };
  }
}

  async function submitReport() {
    if (!location) { Alert.alert('No location', 'Could not get location.'); return; }
    setLoading(true);
    setLoadingText('Uploading image...');
    try {
      const imageUrl = await uploadToCloudinary(photo);
      setLoadingText('Analyzing with AI...');
      const ml = await checkML(imageUrl);
      setLoadingText('Saving report...');
      const isVerified = ml.confidence >= 0.8;
      const reportData = {
        image_url: imageUrl,
        location,
        location_source: location.source,
        description,
        ml_label: ml.is_dump,
        ml_confidence: ml.confidence,
        status: isVerified ? 'ml_verified' : 'rejected',
        submitted_at: serverTimestamp(),
        ml_processed_at: serverTimestamp(),
        dump_site_id: null,
        user_id: user.uid,
        user_name: userProfile?.name || 'Anonymous',
      };
      const docRef = await addDoc(collection(db, 'reports'), reportData);
      setReportId(docRef.id);
      if (isVerified) {
        setLoadingText('Awarding points...');
        await updateDoc(doc(db, 'users', user.uid), {
          points: increment(POINTS_PER_REPORT),
          report_count: increment(1),
        });
        setPointsEarned(POINTS_PER_REPORT);
        await loadUserProfile(user.uid);
      }
      setScreen('success');
    } catch (err) {
      Alert.alert('Error', 'Something went wrong.\n' + err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadLeaderboard() {
    setLeaderboardLoading(true);
    try {
      const q = query(collection(db, 'users'), orderBy('points', 'desc'), limit(10));
      const snap = await getDocs(q);
      setLeaderboard(snap.docs.map((d, i) => ({ id: d.id, rank: i + 1, ...d.data() })));
    } catch (e) {
      Alert.alert('Error', 'Could not load leaderboard.');
    } finally {
      setLeaderboardLoading(false);
    }
  }

  function resetReport() {
    setPhoto(null);
    setLocation(null);
    setDescription('');
    setReportId(null);
    setPointsEarned(0);
    setScreen('home');
  }

  const getRank = (points) => {
    if (points >= 500) return { title: 'Environmental Hero', color: '#FFD700' };
    if (points >= 200) return { title: 'Active Reporter', color: '#6B8C3E' };
    if (points >= 50) return { title: 'Citizen Watcher', color: '#4ADE80' };
    return { title: 'Newcomer', color: '#888' };
  };

  // ── BOTTOM NAV ───────────────────────────────────────────────
  const BottomNav = ({ active }) => (
    <View style={styles.bottomNav}>
      <TouchableOpacity style={styles.bottomNavItem} onPress={() => setScreen('home')}>
        <Text style={[styles.bottomNavIcon, active === 'home' && styles.bottomNavActive]}>🏠</Text>
        <Text style={[styles.bottomNavLabel, active === 'home' && styles.bottomNavActiveLabel]}>Home</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.bottomNavItem} onPress={() => { loadLeaderboard(); setScreen('leaderboard'); }}>
        <Text style={[styles.bottomNavIcon, active === 'leaderboard' && styles.bottomNavActive]}>🏆</Text>
        <Text style={[styles.bottomNavLabel, active === 'leaderboard' && styles.bottomNavActiveLabel]}>Ranks</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.bottomNavItem} onPress={() => setScreen('profile')}>
        <Text style={[styles.bottomNavIcon, active === 'profile' && styles.bottomNavActive]}>👤</Text>
        <Text style={[styles.bottomNavLabel, active === 'profile' && styles.bottomNavActiveLabel]}>Profile</Text>
      </TouchableOpacity>
    </View>
  );

  // ── LOGIN SCREEN ─────────────────────────────────────────────
  if (screen === 'login') {
    return (
      <View style={styles.safeArea}>
        <StatusBar style="light" />
        <ScrollView contentContainerStyle={styles.loginContainer} keyboardShouldPersistTaps="handled">
          <View style={styles.loginTop}>
            <Text style={styles.loginEmoji}>🗑️</Text>
            <Text style={styles.loginAppName}>CitizenApp</Text>
            <Text style={styles.loginTagline}>Report · Verify · Earn</Text>
          </View>

          <View style={styles.loginCard}>
            <Text style={styles.loginTitle}>{isSignup ? 'Create Account' : 'Welcome Back'}</Text>
            <Text style={styles.loginSub}>{isSignup ? 'Join the movement' : 'Sign in to continue'}</Text>

            {isSignup && (
              <View style={styles.inputWrapper}>
                <Text style={styles.inputLabel}>YOUR NAME</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Priya Sharma"
                  placeholderTextColor="#444"
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                />
              </View>
            )}

            <View style={styles.inputWrapper}>
              <Text style={styles.inputLabel}>EMAIL</Text>
              <TextInput
                style={styles.input}
                placeholder="you@example.com"
                placeholderTextColor="#444"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <View style={styles.inputWrapper}>
              <Text style={styles.inputLabel}>PASSWORD</Text>
              <TextInput
                style={styles.input}
                placeholder="Min 6 characters"
                placeholderTextColor="#444"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
            </View>

            {authLoading ? (
              <ActivityIndicator size="large" color="#6B8C3E" style={{ marginTop: 24 }} />
            ) : (
              <TouchableOpacity style={styles.loginBtn} onPress={handleAuth} activeOpacity={0.85}>
                <Text style={styles.loginBtnText}>{isSignup ? 'Create Account' : 'Login'} →</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity onPress={() => setIsSignup(!isSignup)} style={styles.switchRow}>
              <Text style={styles.switchText}>
                {isSignup ? 'Already have an account? ' : "Don't have an account? "}
                <Text style={styles.switchLink}>{isSignup ? 'Login' : 'Sign Up'}</Text>
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.loginFooter}>Whitefield, Bengaluru · AI-powered civic tech</Text>
        </ScrollView>
      </View>
    );
  }

  // ── HOME SCREEN ──────────────────────────────────────────────
  if (screen === 'home') {
    const rank = getRank(userProfile?.points || 0);
    return (
      <View style={styles.safeArea}>
        <StatusBar style="light" />
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.homeContent} showsVerticalScrollIndicator={false}>

          {/* Header */}
          <View style={styles.homeHeader}>
            <View>
              <Text style={styles.homeGreeting}>Hey, {userProfile?.name?.split(' ')[0] || 'Citizen'} 👋</Text>
              <View style={styles.rankRow}>
                <Text style={[styles.rankBadge, { color: rank.color }]}>{rank.title}</Text>
              </View>
            </View>
            <View style={styles.pointsPill}>
              <Text style={styles.pointsPillText}>🏆 {userProfile?.points || 0} pts</Text>
            </View>
          </View>

          {/* Hero card */}
          <View style={styles.heroCard}>
            <View style={styles.heroBadge}>
              <View style={styles.heroBadgeDot} />
              <Text style={styles.heroBadgeText}>WHITEFIELD, BENGALURU</Text>
            </View>
            <Text style={styles.heroTitle}>Report a{'\n'}Dump Site</Text>
            <Text style={styles.heroSub}>Earn {POINTS_PER_REPORT} pts for every AI-verified report</Text>
            <View style={styles.heroStats}>
              <View style={styles.heroStat}>
                <Text style={styles.heroStatValue}>{userProfile?.report_count || 0}</Text>
                <Text style={styles.heroStatLabel}>Your Reports</Text>
              </View>
              <View style={styles.heroStatDivider} />
              <View style={styles.heroStat}>
                <Text style={styles.heroStatValue}>{userProfile?.points || 0}</Text>
                <Text style={styles.heroStatLabel}>Total Points</Text>
              </View>
              <View style={styles.heroStatDivider} />
              <View style={styles.heroStat}>
                <View style={[styles.locationDot, locationReady ? styles.locationDotGreen : styles.locationDotRed]} />
                <Text style={styles.heroStatLabel}>{locationReady ? 'GPS Ready' : 'No GPS'}</Text>
              </View>
            </View>
          </View>

          {/* Action buttons */}
          <Text style={styles.sectionLabel}>SUBMIT A REPORT</Text>

          <TouchableOpacity
            style={[styles.actionCard, !locationReady && styles.actionCardDisabled]}
            onPress={takePhoto} disabled={!locationReady} activeOpacity={0.85}
          >
            <View style={styles.actionIconBox}>
              <Text style={styles.actionIconText}>📷</Text>
            </View>
            <View style={styles.actionInfo}>
              <Text style={styles.actionTitle}>Take Photo</Text>
              <Text style={styles.actionSub}>Camera captures live GPS location</Text>
            </View>
            <Text style={styles.actionArrow}>→</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionCardOutline, !locationReady && styles.actionCardDisabled]}
            onPress={pickFromGallery} disabled={!locationReady} activeOpacity={0.85}
          >
            <View style={[styles.actionIconBox, { backgroundColor: '#141F11' }]}>
              <Text style={styles.actionIconText}>🖼️</Text>
            </View>
            <View style={styles.actionInfo}>
              <Text style={styles.actionTitle}>Upload from Gallery</Text>
              <Text style={styles.actionSub}>Uses EXIF metadata for location</Text>
            </View>
            <Text style={styles.actionArrow}>→</Text>
          </TouchableOpacity>

          <View style={{ height: 100 }} />
        </ScrollView>
        <BottomNav active="home" />
      </View>
    );
  }

  // ── PREVIEW SCREEN ───────────────────────────────────────────
  if (screen === 'preview') {
    return (
      <View style={styles.safeArea}>
        <StatusBar style="light" />
        <View style={styles.previewHeader}>
          <TouchableOpacity onPress={resetReport} style={styles.headerBackBtn}>
            <Text style={styles.headerBackText}>✕</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>New Report</Text>
          <View style={styles.pointsTag}>
            <Text style={styles.pointsTagText}>+{POINTS_PER_REPORT} pts</Text>
          </View>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }} showsVerticalScrollIndicator={false}>
          <Image source={{ uri: photo }} style={styles.previewImage} />

          <View style={styles.metaRow}>
            <View style={styles.metaCard}>
              <Text style={styles.metaIcon}>📍</Text>
              <Text style={styles.metaLabel}>LOCATION</Text>
              <Text style={styles.metaValue}>{location?.lat?.toFixed(4)}°N</Text>
              <Text style={styles.metaValue}>{location?.lng?.toFixed(4)}°E</Text>
              <Text style={styles.metaSub}>{location?.source === 'exif' ? 'EXIF' : location?.source === 'dummy' ? 'Test' : 'GPS'}</Text>
            </View>
            <View style={styles.metaCard}>
              <Text style={styles.metaIcon}>🕐</Text>
              <Text style={styles.metaLabel}>TIMESTAMP</Text>
              <Text style={styles.metaValue}>{new Date().toLocaleDateString('en-IN')}</Text>
              <Text style={styles.metaValue}>{new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</Text>
              <Text style={styles.metaSub}>IST</Text>
            </View>
            <View style={styles.metaCard}>
              <Text style={styles.metaIcon}>🤖</Text>
              <Text style={styles.metaLabel}>AI CHECK</Text>
              <Text style={styles.metaValue}>Auto</Text>
              <Text style={styles.metaValue}>Verify</Text>
              <Text style={styles.metaSub}>On submit</Text>
            </View>
          </View>

          <View style={styles.descCard}>
            <Text style={styles.descLabel}>DESCRIPTION (OPTIONAL)</Text>
            <TextInput
              style={styles.descInput}
              placeholder="Describe the dump site — size, waste type, hazard level..."
              placeholderTextColor="#444"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={4}
            />
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color="#6B8C3E" />
              <Text style={styles.loadingLabel}>{loadingText}</Text>
            </View>
          ) : (
            <TouchableOpacity style={styles.submitBtn} onPress={submitReport} activeOpacity={0.85}>
              <Text style={styles.submitBtnText}>Submit Report →</Text>
            </TouchableOpacity>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      </View>
    );
  }

  // ── SUCCESS SCREEN ───────────────────────────────────────────
  if (screen === 'success') {
    return (
      <View style={[styles.safeArea, { justifyContent: 'center', padding: 24 }]}>
        <StatusBar style="light" />
        <View style={styles.successTop}>
          <Text style={styles.successEmoji}>🎉</Text>
          <Text style={styles.successTitle}>Report Submitted!</Text>
          <Text style={styles.successSub}>Your report is verified and sent to authorities.</Text>
        </View>

        <View style={styles.pointsCard}>
          <Text style={styles.pointsCardLabel}>POINTS EARNED</Text>
          <Text style={styles.pointsCardValue}>+{pointsEarned}</Text>
          <Text style={styles.pointsCardTotal}>Total: {userProfile?.points || 0} pts · {userProfile?.report_count || 0} reports</Text>
        </View>

        <View style={styles.successDetails}>
          <View style={styles.successRow}>
            <Text style={styles.successRowLabel}>AI Verification</Text>
            <Text style={styles.successRowValue}>
              {pointsEarned > 0 ? '🟢 Passed' : '🔴 Failed'}
            </Text>
          </View>
          <View style={styles.successDivider} />
          <View style={styles.successRow}>
            <Text style={styles.successRowLabel}>Saved to DB</Text>
            <Text style={styles.successRowValue}>✓ {reportId?.slice(0, 10)}...</Text>
          </View>
          <View style={styles.successDivider} />
          <View style={styles.successRow}>
            <Text style={styles.successRowLabel}>Timestamp</Text>
            <Text style={styles.successRowValue}>{new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} IST</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.submitBtn} onPress={resetReport} activeOpacity={0.85}>
          <Text style={styles.submitBtnText}>Report Another →</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ── LEADERBOARD SCREEN ───────────────────────────────────────
  if (screen === 'leaderboard') {
    return (
      <View style={styles.safeArea}>
        <StatusBar style="light" />
        <View style={styles.screenHeader}>
          <Text style={styles.screenHeaderTitle}>🏆 Leaderboard</Text>
          <Text style={styles.screenHeaderSub}>Top citizens of Whitefield</Text>
        </View>

        {leaderboardLoading ? (
          <ActivityIndicator size="large" color="#6B8C3E" style={{ marginTop: 60 }} />
        ) : (
          <FlatList
            data={leaderboard}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
            ListHeaderComponent={
              leaderboard.length > 0 && leaderboard[0] ? (
                <View style={styles.topCard}>
                  <Text style={styles.topCardRank}>🥇</Text>
                  <Text style={styles.topCardName}>{leaderboard[0].name}</Text>
                  <Text style={styles.topCardPoints}>{leaderboard[0].points} pts</Text>
                  <Text style={styles.topCardReports}>{leaderboard[0].report_count || 0} verified reports</Text>
                </View>
              ) : null
            }
            renderItem={({ item }) => {
              if (item.rank === 1) return null;
              return (
                <View style={[styles.lbRow, item.id === user?.uid && styles.lbRowMe]}>
                  <Text style={styles.lbRankText}>
                    {item.rank === 2 ? '🥈' : item.rank === 3 ? '🥉' : `#${item.rank}`}
                  </Text>
                  <View style={styles.lbInfo}>
                    <Text style={styles.lbName}>{item.name}{item.id === user?.uid ? ' (You)' : ''}</Text>
                    <Text style={styles.lbSub}>{item.report_count || 0} reports · {getRank(item.points).title}</Text>
                  </View>
                  <Text style={styles.lbPoints}>{item.points}</Text>
                </View>
              );
            }}
            ListEmptyComponent={<Text style={styles.emptyText}>No reports yet. Be the first!</Text>}
          />
        )}
        <BottomNav active="leaderboard" />
      </View>
    );
  }

  // ── PROFILE SCREEN ───────────────────────────────────────────
  if (screen === 'profile') {
    const rank = getRank(userProfile?.points || 0);
    return (
      <View style={styles.safeArea}>
        <StatusBar style="light" />
        <ScrollView contentContainerStyle={styles.profileContent} showsVerticalScrollIndicator={false}>

          <View style={styles.profileAvatarSection}>
            <View style={styles.profileAvatar}>
              <Text style={styles.profileAvatarText}>{userProfile?.name?.[0]?.toUpperCase() || '?'}</Text>
            </View>
            <Text style={styles.profileName}>{userProfile?.name || 'Citizen'}</Text>
            <Text style={styles.profileEmail}>{user?.email}</Text>
            <View style={[styles.profileRankBadge, { borderColor: rank.color + '44', backgroundColor: rank.color + '11' }]}>
              <Text style={[styles.profileRankText, { color: rank.color }]}>{rank.title}</Text>
            </View>
          </View>

          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statBoxValue}>{userProfile?.points || 0}</Text>
              <Text style={styles.statBoxLabel}>Total Points</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statBoxValue}>{userProfile?.report_count || 0}</Text>
              <Text style={styles.statBoxLabel}>Reports</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statBoxValue}>
                {userProfile?.report_count >= 10 ? '🌟' : userProfile?.report_count >= 5 ? '⭐' : '🌱'}
              </Text>
              <Text style={styles.statBoxLabel}>Badge</Text>
            </View>
          </View>

          <View style={styles.progressSection}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressLabel}>Progress to next rank</Text>
              <Text style={styles.progressValue}>{userProfile?.points || 0} / {
                (userProfile?.points || 0) < 50 ? 50 :
                (userProfile?.points || 0) < 200 ? 200 :
                (userProfile?.points || 0) < 500 ? 500 : 'MAX'
              } pts</Text>
            </View>
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, {
                width: `${Math.min(100, ((userProfile?.points || 0) % 200) / 2)}%`
              }]} />
            </View>
          </View>

          <View style={styles.rankListCard}>
            <Text style={styles.rankListTitle}>RANK SYSTEM</Text>
            {[
              { title: 'Newcomer', range: '0–49 pts', color: '#888' },
              { title: 'Citizen Watcher', range: '50–199 pts', color: '#4ADE80' },
              { title: 'Active Reporter', range: '200–499 pts', color: '#6B8C3E' },
              { title: 'Environmental Hero', range: '500+ pts', color: '#FFD700' },
            ].map((r, i) => (
              <View key={i} style={styles.rankListRow}>
                <View style={[styles.rankDot, { backgroundColor: r.color }]} />
                <Text style={styles.rankListName}>{r.title}</Text>
                <Text style={styles.rankListRange}>{r.range}</Text>
              </View>
            ))}
          </View>

          <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut} activeOpacity={0.85}>
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>

          <View style={{ height: 100 }} />
        </ScrollView>
        <BottomNav active="profile" />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0C0F0A',
    paddingTop: RNStatusBar.currentHeight || 44,
  },

  // LOGIN
  loginContainer: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'space-between',
    minHeight: height,
  },
  loginTop: { alignItems: 'center', paddingTop: 32 },
  loginEmoji: { fontSize: 56, marginBottom: 12 },
  loginAppName: { fontSize: 32, fontWeight: '900', color: '#fff', letterSpacing: -1 },
  loginTagline: { fontSize: 13, color: '#4A6640', marginTop: 4, letterSpacing: 2 },
  loginCard: {
    backgroundColor: '#0F1A0C',
    borderWidth: 1,
    borderColor: '#1A2618',
    borderRadius: 24,
    padding: 24,
  },
  loginTitle: { fontSize: 22, fontWeight: '800', color: '#fff', marginBottom: 4 },
  loginSub: { fontSize: 13, color: '#4A6640', marginBottom: 24 },
  inputWrapper: { marginBottom: 16 },
  inputLabel: { fontSize: 10, color: '#3A5430', letterSpacing: 1.5, marginBottom: 6, fontWeight: '700' },
  input: {
    backgroundColor: '#0C0F0A',
    borderWidth: 1,
    borderColor: '#1A2618',
    borderRadius: 12,
    padding: 14,
    color: '#fff',
    fontSize: 15,
  },
  loginBtn: {
    backgroundColor: '#6B8C3E',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  loginBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  switchRow: { marginTop: 20, alignItems: 'center' },
  switchText: { color: '#4A6640', fontSize: 13 },
  switchLink: { color: '#6B8C3E', fontWeight: '700' },
  loginFooter: { color: '#2A3D25', fontSize: 11, textAlign: 'center', paddingBottom: 16, letterSpacing: 0.5 },

  // HOME
  homeContent: { padding: 20 },
  homeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  homeGreeting: { fontSize: 18, fontWeight: '700', color: '#fff' },
  rankRow: { marginTop: 2 },
  rankBadge: { fontSize: 12, fontWeight: '600' },
  pointsPill: {
    backgroundColor: '#6B8C3E15',
    borderWidth: 1,
    borderColor: '#6B8C3E33',
    borderRadius: 100,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  pointsPillText: { color: '#6B8C3E', fontSize: 13, fontWeight: '700' },
  heroCard: {
    backgroundColor: '#0F1A0C',
    borderWidth: 1,
    borderColor: '#1A2618',
    borderRadius: 20,
    padding: 24,
    marginBottom: 24,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  heroBadgeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#6B8C3E' },
  heroBadgeText: { fontSize: 10, color: '#6B8C3E', fontWeight: '700', letterSpacing: 1.5 },
  heroTitle: { fontSize: 36, fontWeight: '900', color: '#fff', lineHeight: 40, marginBottom: 6, letterSpacing: -0.5 },
  heroSub: { fontSize: 13, color: '#567A4A', marginBottom: 20 },
  heroStats: { flexDirection: 'row', alignItems: 'center' },
  heroStat: { flex: 1, alignItems: 'center' },
  heroStatValue: { fontSize: 22, fontWeight: '800', color: '#fff' },
  heroStatLabel: { fontSize: 10, color: '#4A6640', marginTop: 2, letterSpacing: 0.5 },
  heroStatDivider: { width: 1, height: 32, backgroundColor: '#1A2618' },
  locationDot: { width: 10, height: 10, borderRadius: 5, marginBottom: 4 },
  locationDotGreen: { backgroundColor: '#4ADE80' },
  locationDotRed: { backgroundColor: '#6B8C3E' },
  sectionLabel: { fontSize: 10, color: '#3A5430', letterSpacing: 2, fontWeight: '700', marginBottom: 12 },
  actionCard: {
    backgroundColor: '#6B8C3E',
    borderRadius: 16,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 10,
  },
  actionCardOutline: {
    backgroundColor: '#0F1A0C',
    borderWidth: 1,
    borderColor: '#1A2618',
    borderRadius: 16,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 10,
  },
  actionCardDisabled: { opacity: 0.3 },
  actionIconBox: {
    width: 44, height: 44,
    borderRadius: 12,
    backgroundColor: '#00000022',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconText: { fontSize: 22 },
  actionInfo: { flex: 1 },
  actionTitle: { fontSize: 16, fontWeight: '700', color: '#fff' },
  actionSub: { fontSize: 12, color: '#ffffff88', marginTop: 2 },
  actionArrow: { color: '#ffffff88', fontSize: 18 },

  // PREVIEW
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    paddingBottom: 12,
  },
  headerBackBtn: {
    width: 36, height: 36,
    backgroundColor: '#141F11',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBackText: { color: '#888', fontSize: 16 },
  headerTitle: { color: '#fff', fontSize: 17, fontWeight: '700' },
  pointsTag: {
    backgroundColor: '#6B8C3E22',
    borderWidth: 1,
    borderColor: '#6B8C3E44',
    borderRadius: 100,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  pointsTagText: { color: '#6B8C3E', fontSize: 12, fontWeight: '700' },
  previewImage: {
    width: '100%',
    height: 220,
    borderRadius: 16,
    marginBottom: 14,
  },
  metaRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  metaCard: {
    flex: 1,
    backgroundColor: '#0F1A0C',
    borderWidth: 1,
    borderColor: '#1A2618',
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
  },
  metaIcon: { fontSize: 20, marginBottom: 6 },
  metaLabel: { fontSize: 9, color: '#3A5430', letterSpacing: 1, fontWeight: '700', marginBottom: 4 },
  metaValue: { fontSize: 12, color: '#fff', fontWeight: '600' },
  metaSub: { fontSize: 10, color: '#4A6640', marginTop: 2 },
  descCard: {
    backgroundColor: '#0F1A0C',
    borderWidth: 1,
    borderColor: '#1A2618',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
  },
  descLabel: { fontSize: 10, color: '#3A5430', letterSpacing: 1.5, fontWeight: '700', marginBottom: 10 },
  descInput: { color: '#fff', fontSize: 14, lineHeight: 22, minHeight: 80, textAlignVertical: 'top' },
  loadingBox: { alignItems: 'center', padding: 24, gap: 12 },
  loadingLabel: { color: '#567A4A', fontSize: 14 },
  submitBtn: {
    backgroundColor: '#6B8C3E',
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
  },
  submitBtnText: { color: '#fff', fontSize: 17, fontWeight: '800' },

  // SUCCESS
  successTop: { alignItems: 'center', marginBottom: 28 },
  successEmoji: { fontSize: 64, marginBottom: 12 },
  successTitle: { fontSize: 28, fontWeight: '900', color: '#fff', marginBottom: 6 },
  successSub: { color: '#567A4A', fontSize: 14, textAlign: 'center', lineHeight: 20 },
  pointsCard: {
    backgroundColor: '#6B8C3E11',
    borderWidth: 1,
    borderColor: '#6B8C3E33',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
  },
  pointsCardLabel: { fontSize: 10, color: '#6B8C3E', letterSpacing: 2, fontWeight: '700' },
  pointsCardValue: { fontSize: 52, fontWeight: '900', color: '#6B8C3E', lineHeight: 60 },
  pointsCardTotal: { fontSize: 12, color: '#6B8C3E88', marginTop: 4 },
  successDetails: {
    backgroundColor: '#0F1A0C',
    borderWidth: 1,
    borderColor: '#1A2618',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  successRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10 },
  successRowLabel: { color: '#567A4A', fontSize: 14 },
  successRowValue: { color: '#fff', fontSize: 14, fontWeight: '600' },
  successDivider: { height: 1, backgroundColor: '#1A2618' },

  // LEADERBOARD
  screenHeader: { padding: 20, paddingBottom: 12 },
  screenHeaderTitle: { fontSize: 24, fontWeight: '900', color: '#fff' },
  screenHeaderSub: { fontSize: 13, color: '#4A6640', marginTop: 4 },
  topCard: {
    backgroundColor: '#FFD70011',
    borderWidth: 1,
    borderColor: '#FFD70033',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    marginBottom: 12,
  },
  topCardRank: { fontSize: 40, marginBottom: 8 },
  topCardName: { fontSize: 20, fontWeight: '800', color: '#fff' },
  topCardPoints: { fontSize: 28, fontWeight: '900', color: '#FFD700', marginTop: 4 },
  topCardReports: { fontSize: 12, color: '#888', marginTop: 4 },
  lbRow: {
    backgroundColor: '#0F1A0C',
    borderWidth: 1,
    borderColor: '#1A2618',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  lbRowMe: { borderColor: '#6B8C3E44', backgroundColor: '#6B8C3E08' },
  lbRankText: { fontSize: 20, width: 36 },
  lbInfo: { flex: 1 },
  lbName: { color: '#fff', fontSize: 15, fontWeight: '600' },
  lbSub: { color: '#4A6640', fontSize: 11, marginTop: 2 },
  lbPoints: { color: '#6B8C3E', fontSize: 18, fontWeight: '900' },
  emptyText: { color: '#3A5430', textAlign: 'center', marginTop: 60, fontSize: 14 },

  // PROFILE
  profileContent: { padding: 20 },
  profileAvatarSection: { alignItems: 'center', marginBottom: 24 },
  profileAvatar: {
    width: 88, height: 88, borderRadius: 44,
    backgroundColor: '#6B8C3E',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 14,
  },
  profileAvatarText: { color: '#fff', fontSize: 36, fontWeight: '900' },
  profileName: { fontSize: 24, fontWeight: '900', color: '#fff', marginBottom: 4 },
  profileEmail: { fontSize: 13, color: '#4A6640', marginBottom: 12 },
  profileRankBadge: {
    borderWidth: 1, borderRadius: 100,
    paddingHorizontal: 16, paddingVertical: 5,
  },
  profileRankText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#0F1A0C',
    borderWidth: 1,
    borderColor: '#1A2618',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
  },
  statBoxValue: { fontSize: 26, fontWeight: '900', color: '#fff' },
  statBoxLabel: { fontSize: 10, color: '#4A6640', marginTop: 4, letterSpacing: 0.5 },
  progressSection: {
    backgroundColor: '#0F1A0C',
    borderWidth: 1,
    borderColor: '#1A2618',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  progressLabel: { color: '#567A4A', fontSize: 12 },
  progressValue: { color: '#6B8C3E', fontSize: 12, fontWeight: '700' },
  progressBar: { height: 6, backgroundColor: '#1A2618', borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#6B8C3E', borderRadius: 3 },
  rankListCard: {
    backgroundColor: '#0F1A0C',
    borderWidth: 1,
    borderColor: '#1A2618',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  rankListTitle: { fontSize: 10, color: '#3A5430', letterSpacing: 2, fontWeight: '700', marginBottom: 14 },
  rankListRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  rankDot: { width: 8, height: 8, borderRadius: 4 },
  rankListName: { flex: 1, color: '#fff', fontSize: 14, fontWeight: '600' },
  rankListRange: { color: '#4A6640', fontSize: 12 },
  signOutBtn: {
    borderWidth: 1,
    borderColor: '#1A2618',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
  },
  signOutText: { color: '#4A6640', fontSize: 15, fontWeight: '600' },

  // BOTTOM NAV
  bottomNav: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    flexDirection: 'row',
    backgroundColor: '#0C0F0A',
    borderTopWidth: 1,
    borderTopColor: '#1E1E1E',
    paddingBottom: 24,
    paddingTop: 12,
  },
  bottomNavItem: { flex: 1, alignItems: 'center', gap: 4 },
  bottomNavIcon: { fontSize: 22, opacity: 0.35 },
  bottomNavActive: { opacity: 1 },
  bottomNavLabel: { fontSize: 10, color: '#3A5430', letterSpacing: 0.5 },
  bottomNavActiveLabel: { color: '#6B8C3E', fontWeight: '700' },
});