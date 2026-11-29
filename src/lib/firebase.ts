import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const emulator = import.meta.env.DEV && import.meta.env.VITE_FIREBASE_EMULATOR === '1';
const app = initializeApp(emulator ? { ...firebaseConfig, projectId: 'demo-stranger-guess', apiKey: 'demo-key' } : firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth();
if (emulator) {
  connectFirestoreEmulator(db, '127.0.0.1', 8085);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
}

export const authReady = signInAnonymously(auth)
  .then((userCredential) => {
    console.log('Firebase anonymous sign-in successful:', userCredential.user.uid);
    return userCredential.user;
  })
  .catch((error) => {
    console.error('Firebase anonymous sign-in failed:', error);
    return Promise.reject(error);
  });

// To use Anonymous Auth, enable it in the Firebase Console:
// Authentication > Sign-in method > Anonymous
