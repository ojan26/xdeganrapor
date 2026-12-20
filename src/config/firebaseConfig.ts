import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getDatabase, type Database } from 'firebase/database';

export const USER_FIREBASE_CONFIG = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyCdK6VDPlGekwviLkWlVafn_J68dnP0kmY',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'device-streaming-622fe2e9.firebaseapp.com',
  databaseURL:
    import.meta.env.VITE_FIREBASE_DATABASE_URL ||
    'https://device-streaming-622fe2e9-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'device-streaming-622fe2e9',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'device-streaming-622fe2e9.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '1085886008979',
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID || '1:1085886008979:web:c10927c75cf70fe9eb4766',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-KJ1GJZF5ZV',
};

let cachedApp: FirebaseApp | null = null;
let cachedDb: Database | null = null;

export function getActivationFirebaseApp(): FirebaseApp {
  if (cachedApp) return cachedApp;
  cachedApp = getApps().length > 0 ? getApp() : initializeApp(USER_FIREBASE_CONFIG);
  return cachedApp;
}

export function getActivationRtdb(): Database {
  if (cachedDb) return cachedDb;
  const app = getActivationFirebaseApp();
  cachedDb = getDatabase(app, USER_FIREBASE_CONFIG.databaseURL);
  return cachedDb;
}
