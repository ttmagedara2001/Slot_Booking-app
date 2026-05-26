// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getDatabase } from "firebase/database";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCgfkgUK44YXNX4Pr-32zticnPzkHYStVU",
  authDomain: "slot-booking-ae561.firebaseapp.com",
  projectId: "slot-booking-ae561",
  storageBucket: "slot-booking-ae561.firebasestorage.app",
  messagingSenderId: "289622824247",
  appId: "1:289622824247:web:0f7c19634f13cf7d9cf6b2",
  measurementId: "G-EBRMPZBGVN",
  databaseURL: "https://slot-booking-ae561-default-rtdb.asia-southeast1.firebasedatabase.app/"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
export const db = getDatabase(app);
