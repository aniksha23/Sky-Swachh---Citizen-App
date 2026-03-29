import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyAuTMuNSOljjgJiTGpal10dp5Oo5ZaO22Q",
  authDomain: "sky-swachh.firebaseapp.com",
  projectId: "sky-swachh",
  storageBucket: "sky-swachh.firebasestorage.app",
  messagingSenderId: "728952020193",
  appId: "1:728952020193:web:1b53c857fad71b70d82ba0"
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
export const db = getFirestore(app);
export const auth = getAuth(app);