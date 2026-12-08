import { initializeApp } from 'firebase/app'
import { getAuth, connectAuthEmulator } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore'
import { getFunctions } from 'firebase/functions'
import { getStorage } from 'firebase/storage'

const isDev = import.meta.env.DEV;

const firebaseConfig = {
  // Clé factice pour le mode émulateur
  apiKey: isDev ? "fake-api-key-for-emulator" : import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

const app = initializeApp(firebaseConfig)

// On exporte TOUS les services dont le code de votre camarade a besoin
export const auth = getAuth(app)
export const db = getFirestore(app)
export const functions = getFunctions(app, 'europe-west1')
export const storage = getStorage(app)

// Connexion aux émulateurs en mode développement
if (isDev) {
  connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, 'localhost', 8085)
  
  // Si votre camarade utilise les émulateurs de functions/storage :
  // connectFunctionsEmulator(functions, 'localhost', 5001)
  // connectStorageEmulator(storage, 'localhost', 9199)
}