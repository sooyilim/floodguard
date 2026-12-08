// Import the functions you need from the SDKs you need
import { initializeApp, getApps } from "firebase/app";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

import { getFirestore, collection } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getStorage } from "firebase/storage";
import { getDatabase } from "firebase/database";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: process.env.FIREBASE_API_KEY,
  authDomain: "floodguard-851eb.firebaseapp.com",
  projectId: "floodguard-851eb",
  storageBucket: "floodguard-851eb.firebasestorage.app",
  messagingSenderId: "505270432899",
  appId: "1:505270432899:web:1c3afac6dbc4ef1bc497b6",
  databaseURL:
    "https://floodguard-851eb-default-rtdb.asia-southeast1.firebasedatabase.app/",
};
const app =
  getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

// Initialize Firebase
// const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const database = getDatabase(app);
export default app;
