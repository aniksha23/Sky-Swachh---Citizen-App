# CitizenApp 🗑️→🏆

**Turn trash into trophies. Gamified civic engagement for cleaner cities.**

CitizenApp empowers citizens in Bengaluru to report illegal dump sites and earn rewards while helping authorities identify environmental hotspots. Powered by AI-driven waste verification and real-time GPS tracking.

---

## 🎯 Features

### Core Functionality
- **📸 Dual Capture Methods**
  - Live camera capture with automatic GPS geolocation.
  - Gallery upload with EXIF metadata parsing.
  - Fallback dummy location for testing (12.9716°N, 77.5946°E) when GPS is unavailable.

- **🤖 AI-Powered Waste Verification**
  - Real-time ML classification via Hugging Face API.
  - Detects: cardboard, glass, metal, paper, plastic, trash.
  - Confidence score-based verification (≥80% confidence = verified report).
  - Auto-rejection if waste not clearly identified or confidence is low.

- **🏆 Gamification System**
  - 50 points per AI-verified report.
  - 4-tier ranking system:
    - Newcomer (0–49 pts)
    - Citizen Watcher (50–199 pts)
    - Active Reporter (200–499 pts)
    - Environmental Hero (500+ pts)
  - Real-time leaderboard (top 10 citizens).
  - Progress tracking toward next rank.

- **👤 User Management**
  - Email/password authentication (Firebase).
  - User profile with stats dashboard (Total Points, Reports, Badge).
  - Report history and rank tracking.
  - Sign-out functionality.

---

## 🛠️ Tech Stack

### Frontend
- **React Native** (v0.83.4) - Cross-platform mobile framework.
- **Expo** (v55.0.9) - Development & deployment platform.
- **React** (v19.2.0) - UI library.

### Backend & Services
- **Firebase** (v12.11.0)
  - Authentication (email/password).
  - Firestore (real-time database).
  - Project: `sky-swachh`
  
- **Cloudinary** - Image hosting & optimization.
  - Cloud: `djhigcqht`
  - Upload Preset: `citizenapp_uploads`
  
- **Hugging Face** - ML inference.
  - Model: `aniksha23-waste-classifier`
  - Endpoint: `https://aniksha23-waste-classifier.hf.space/predict`

### Location & Media
- **expo-location** (v55.1.4) - GPS and permission handling.
- **expo-image-picker** (v55.0.14) - Camera & gallery access.
- **expo-media-library** (v55.0.10) - Local media access.
- **@react-native-async-storage/async-storage** (v2.2.0) - Local storage management.

---

## 📦 Project Structure

```text
citizenapp-user/
├── App.js                    # Main app component (Routing, UI, Firebase logic, API calls)
├── firebaseConfig.js         # Firebase initialization and credentials
├── app.json                  # Expo config (EAS project ID, icons, splash screen)
├── package.json              # Project dependencies and scripts
├── index.js                  # Entry point
├── eas.json                  # EAS Build config
└── assets/                   # App icons & splash screens
```

### App Screens
1. **Login Screen** - Auth (signup/signin) with name, email, and password.
2. **Home Screen** - Main dashboard with quick actions, real-time GPS readiness indicator, and user stats.
3. **Preview Screen** - Photo review before submission, location & timestamp metadata, and optional description.
4. **Success Screen** - Confirmation, AI validation status, and points earned.
5. **Leaderboard Screen** - Top 10 users ranked by points.
6. **Profile Screen** - User stats, current rank, progress bar to the next rank, and sign-out.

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
   - Ensure `firebaseConfig.js` has valid credentials:
   ```javascript
   const firebaseConfig = {
     apiKey: "YOUR_API_KEY",
     authDomain: "sky-swachh.firebaseapp.com",
     projectId: "sky-swachh",
     storageBucket: "sky-swachh.firebasestorage.app",
     messagingSenderId: "YOUR_SENDER_ID",
     appId: "YOUR_APP_ID"
   };
   ```

4. **Configure Cloudinary**
   - Ensure constants in `App.js` match your Cloudinary configuration:
   ```javascript
   const CLOUDINARY_CLOUD_NAME = 'djhigcqht';
   const CLOUDINARY_UPLOAD_PRESET = 'citizenapp_uploads';
   ```

### Running the App

```bash
# Start Expo dev server
npm start

# Tunnel mode (recommended - works without same Wi-Fi)
npx expo start --tunnel
```

**On Your Phone:**
- Download **Expo Go** (iOS App Store / Google Play).
- Scan the QR code from the terminal.
- The app will open and bundle.

---

## 📱 User Workflows

### Submit a Report (Verified)
1. Tap "Take Photo" (Camera) or "Upload from Gallery" (Media Library).
2. Review location (GPS/EXIF) & metadata on the Preview screen.
3. Add an optional description (e.g., size, hazard level).
4. Submit → Image uploads to Cloudinary securely.
5. ML API analyzes image → Auto-verifies if confidence ≥ 80%.
6. 50 Points awarded → User profile and report stats updated.
7. Success screen shows confirmation, validation status, and total points.

### Unverified Report
- If ML confidence < 80% → Marked as "rejected" or "unverified".
- Still saved to the Firestore database for manual review.
- 0 points awarded.

### Browse Leaderboard
1. Tap "Ranks" in the bottom navigation.
2. View top 10 users sorted by points.
3. Check your own rank dynamically highlighted.

---

## 🔐 Security & Permissions

### Required Device Permissions
- **Camera:** Required for taking live photos of dump sites.
- **Location (Foreground):** Required to fetch accurate GPS coordinates of the report.
- **Media Library:** Required when picking an existing photo from the gallery.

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
  - **Primary:** `#6B8C3E` (Sage green)
  - **Background:** `#0C0F0A` (Dark mode)
  - **Cards & Inputs:** `#0F1A0C` (Dark variant with subtle borders)
  - **Accent:** `#FFD700` (Gold for top rank/hero elements)

- **Typography & Styling**
  - Emphasizes large bold numbers (800-900 weight) for stats.
  - Subtle micro-animations (active opacity on buttons).
  - Pills and badges to represent active ranks.

---

## 📊 Database Schema

### Firestore Collections

**`users`**
```javascript
{
  name: string,
  email: string,
  points: number,
  report_count: number,
  created_at: timestamp
}
```

**`reports`**
```javascript
{
  image_url: string,            // Cloudinary URL
  location: { 
    lat: number, 
    lng: number, 
    source: string              // 'gps' | 'exif' | 'dummy' | 'gps_fallback'
  },
  location_source: string,
  description: string,
  ml_label: boolean,            // true if considered a dump site
  ml_confidence: number,        // Confidence score from HuggingFace
  status: string,               // 'ml_verified' | 'rejected'
  submitted_at: timestamp,
  ml_processed_at: timestamp,
  user_id: string,              // Reference to users collection
  user_name: string,
  dump_site_id: string | null   // For future clustering/tracking
}
```

---

## 🚦 API Integrations

### Cloudinary Upload
```http
POST https://api.cloudinary.com/v1_1/djhigcqht/image/upload
Body: FormData { file, upload_preset: 'citizenapp_uploads' }
Response: { secure_url, ... }
```

### Hugging Face ML Inference
```http
POST https://aniksha23-waste-classifier.hf.space/predict
Headers: { "Content-Type": "application/json" }
Body: { "image_url": "https://res.cloudinary.com/..." }
Response: { "label": "plastic", "confidence": 0.95 }
```

---

## 🐛 Troubleshooting

### App Won't Connect
- Ensure phone & dev machine are **on same Wi-Fi** OR use `--tunnel` mode.
- Check firewall settings blocking Expo ports.
- Restart Expo with cache clearing: `npx expo start --clear`

### ML API Timeout or Failure
- Default Hugging Face Space timeout may occur during a cold start.
- Fallback logic: Assumes it is a dump site with confidence 1.0 if API fails, to prevent blocking user flow.

### Missing GPS
- Foreground location permission is **required**.
- App falls back to dummy coordinates (`12.9716°N, 77.5946°E`) if GPS fetching fails completely (e.g., in emulators).

### Firebase Auth Errors
- Check internet connection.
- Verify Firebase credentials in `firebaseConfig.js`.
- Ensure Email/Password Auth is enabled in the Firebase Console.

---

## 📈 Future Roadmap

- [ ] Offline-first with local async storage backup for reports.
- [ ] Report clustering on a map view using Mapbox or Google Maps.
- [ ] Authority dashboard for report management and resolution tracking.
- [ ] Social sharing & achievement badges.
- [ ] Push notifications for when a report is actioned by authorities.
- [ ] Image compression before upload to reduce bandwidth.

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

MIT License - See LICENSE file for details

---

## 👨‍💻 Author

Built for Whitefield, Bengaluru

**Links:**
- 🌍 Firebase Project: `sky-swachh`
- ☁️ Cloudinary: `djhigcqht`
- 🤖 ML Model: `aniksha23-waste-classifier`

---

## 📞 Support

For issues or questions:
1. Check the troubleshooting section.
2. Review Expo docs: https://docs.expo.dev
3. Firebase docs: https://firebase.google.com/docs
4. Open an issue on GitHub.

---

**Last Updated:** April 2026  
**Status:** Active Development  
**Node Version:** 16+  
**React Native Version:** 0.83.4  
**Expo Version:** ~55.0.9
