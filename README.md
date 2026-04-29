# CitizenApp 🗑️→🏆

**Turn trash into trophies. Gamified civic engagement for cleaner cities.**

CitizenApp empowers citizens in Bengaluru to report illegal dump sites and earn rewards while helping authorities identify environmental hotspots. Powered by AI-driven waste verification and real-time GPS tracking.

---

## 🎯 Features

### Core Functionality
- **📸 Dual Capture Methods**
  - Live camera capture with automatic GPS geolocation
  - Gallery upload with EXIF metadata parsing
  - Fallback dummy location for testing (12.9716°N, 77.5946°E)

- **🤖 AI-Powered Waste Verification**
  - Real-time ML classification via Hugging Face API
  - Detects: cardboard, glass, metal, paper, plastic, trash
  - Confidence score-based verification (>80% confidence = verified)
  - Auto-rejection if waste not clearly identified

- **🏆 Gamification System**
  - 50 points per verified report
  - 4-tier ranking system (Newcomer → Environmental Hero)
  - Real-time leaderboard (top 10 citizens)
  - Progress tracking toward next rank

- **👤 User Management**
  - Email/password authentication (Firebase)
  - User profile with stats dashboard
  - Report history and rank tracking
  - Sign-out functionality

---

## 🛠️ Tech Stack

### Frontend
- **React Native** 0.83.2 - Cross-platform mobile framework
- **Expo** 55.0.8 - Development & deployment platform
- **React** 19.2.0 - UI library

### Backend & Services
- **Firebase**
  - Authentication (email/password)
  - Firestore (real-time database)
  - Project: `sky-swachh`
  
- **Cloudinary** - Image hosting & optimization
  - Cloud: `djhigcqht`
  
- **Hugging Face** - ML inference
  - Model: aniksha23-waste-classifier
  - Endpoint: `https://aniksha23-waste-classifier.hf.space/predict`

### Maps & Location
- **expo-location** 55.1.4 - GPS and permission handling

### Media
- **expo-image-picker** 55.0.13 - Camera & gallery access
- **expo-media-library** 55.0.10 - Local media access

---

## 📦 Project Structure

```
citizenapp-user/
├── App.js                    # Main app component (1000+ lines)
├── firebaseConfig.js         # Firebase initialization
├── app.json                  # Expo config
├── package.json              # Dependencies
├── index.js                  # Entry point
├── eas.json                  # EAS Build config
└── assets/                   # App icons & splash screens
```

### App Screens (React Navigation)
1. **Login Screen** - Auth (signup/signin)
2. **Home Screen** - Main dashboard with quick actions
3. **Preview Screen** - Photo review before submission
4. **Success Screen** - Confirmation & points earned
5. **Leaderboard Screen** - Top 10 users ranked by points
6. **Profile Screen** - User stats, rank, progress bar

---

## 🚀 Getting Started

### Prerequisites
- Node.js 16+ and npm/yarn
- Expo Go app (iOS/Android)
- Firebase account with Firestore & Auth enabled
- Cloudinary account

### Installation

1. **Clone the repository**
   ```bash
   git clone <repo-url>
   cd citizenapp-user
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure Firebase**
   - Update `firebaseConfig.js` with your credentials:
   ```javascript
   const firebaseConfig = {
     apiKey: "YOUR_API_KEY",
     authDomain: "your-project.firebaseapp.com",
     projectId: "your-project",
     storageBucket: "your-project.firebasestorage.app",
     messagingSenderId: "YOUR_SENDER_ID",
     appId: "YOUR_APP_ID"
   };
   ```

4. **Configure Cloudinary**
   - Update constants in `App.js`:
   ```javascript
   const CLOUDINARY_CLOUD_NAME = 'your-cloud-name';
   const CLOUDINARY_UPLOAD_PRESET = 'your-upload-preset';
   ```

### Running the App

```bash
# Start Expo dev server
npm start

# Tunnel mode (recommended - works without same Wi-Fi)
npx expo start --tunnel

# Scan QR code with Expo Go app
```

**On Your Phone:**
- Download Expo Go (iOS App Store / Google Play)
- Scan the QR code from terminal
- App opens in ~30 seconds

---

## 📱 User Workflows

### Submit a Report (Verified)
1. Tap "Take Photo" or "Upload from Gallery"
2. Review location & metadata on Preview screen
3. Add optional description
4. Submit → Image uploads to Cloudinary
5. ML API analyzes → Auto-verifies if confidence >80%
6. Points awarded → User profile updated
7. Success screen shows confirmation + points

### Unverified Report
- If ML confidence <80% → Marked "rejected"
- Still saved to database
- 0 points awarded
- User can report another

### Browse Leaderboard
1. Tap "Ranks" bottom nav
2. View top 10 users sorted by points
3. See your rank if in top 10
4. Tap to view full profile (future feature)

---

## 🔐 Security & Permissions

### Required Permissions
- **Camera** - Take photos of dump sites
- **Location (Foreground)** - GPS coordinates
- **Media Library** - Gallery photo access

### Firebase Rules (Recommended)
```javascript
// Allow all authenticated users to read/write their own data
match /users/{userId} {
  allow read, write: if request.auth.uid == userId;
}

match /reports {
  allow create: if request.auth != null;
  allow read: if request.auth != null;
}
```

---

## 🎨 Design System

- **Color Palette**
  - Primary: #6B8C3E (sage green)
  - Background: #0C0F0A (dark)
  - Cards: #0F1A0C (dark variant)
  - Accent: #FFD700 (gold for hero rank)

- **Typography**
  - Headings: 22-64px, weight 800-900
  - Body: 12-16px, weight 400-700
  - Mono: Letter spacing 1.5-2 for labels

---

## 📊 Database Schema

### Firestore Collections

**users/**
```javascript
{
  name: string,
  email: string,
  points: number,
  report_count: number,
  created_at: timestamp
}
```

**reports/**
```javascript
{
  image_url: string (Cloudinary),
  location: { lat, lng, source },
  location_source: string (gps|exif|dummy),
  description: string,
  ml_label: boolean,
  ml_confidence: number,
  status: string (ml_verified|rejected),
  submitted_at: timestamp,
  ml_processed_at: timestamp,
  user_id: string,
  user_name: string,
  dump_site_id: null (future use)
}
```

---

## 🚦 API Integrations

### Cloudinary Upload
```
POST https://api.cloudinary.com/v1_1/{cloud}/image/upload
Body: FormData { file, upload_preset }
Response: { secure_url, ... }
```

### Hugging Face ML Inference
```
POST https://aniksha23-waste-classifier.hf.space/predict
Body: { "image_url": "https://..." }
Response: { "label": "plastic", "confidence": 0.95 }
```

---

## 🐛 Troubleshooting

### App Won't Connect
- Ensure phone & dev machine are **on same Wi-Fi** OR use `--tunnel` mode
- Check firewall settings
- Restart Expo: `npx expo start --clear`

### ML API Timeout
- Default timeout: 45 seconds
- Hugging Face may be slow during cold start
- Fallback: assumes dump if API fails

### Missing GPS
- Foreground location permission is **required**
- Fallback to dummy coords (12.9716°N) for testing

### Firebase Auth Errors
- Check internet connection
- Verify Firebase credentials in `firebaseConfig.js`
- Ensure email/password auth is enabled in Firebase Console

---

## 📈 Future Roadmap

- [ ] Offline-first with local SQLite backup
- [ ] Report clustering on map view
- [ ] Authority dashboard for report management
- [ ] Social sharing & achievements
- [ ] Multi-city expansion
- [ ] Web dashboard for analytics
- [ ] Push notifications for verified reports
- [ ] Image compression before upload

---

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

---

## 📄 License

MIT License - See LICENSE file for details

---

## 👨‍💻 Author

Built for Whitefield, Bengaluru

**Links:**
- 🌍 Firebase Project: sky-swachh
- ☁️ Cloudinary: djhigcqht
- 🤖 ML Model: aniksha23-waste-classifier

---

## 📞 Support

For issues or questions:
1. Check troubleshooting section
2. Review Expo docs: https://docs.expo.dev
3. Firebase docs: https://firebase.google.com/docs
4. Open an issue on GitHub

---

**Last Updated:** March 2026  
**Status:** Active Development  
**Node Version:** 16+  
**React Native Version:** 0.83.2 
