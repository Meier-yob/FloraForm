import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from 'firebase/auth'
import { getFirestore, type Firestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

const { apiKey, authDomain, projectId, appId } = firebaseConfig
export const isFirebaseConfigured = [apiKey, authDomain, projectId, appId].every(Boolean)

export const firebaseApp: FirebaseApp | null = isFirebaseConfigured
  ? (getApps().some(({ name }) => name === '[DEFAULT]') ? getApp() : initializeApp(firebaseConfig))
  : null

export const auth: Auth | null = firebaseApp
  ? initializeAuth(firebaseApp, {
      persistence: [indexedDBLocalPersistence, browserLocalPersistence],
      popupRedirectResolver: browserPopupRedirectResolver,
    })
  : null
export const db: Firestore | null = firebaseApp ? getFirestore(firebaseApp) : null
