
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";

import {
  initializeFirestore,
  persistentLocalCache
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyDQmabVXfAHdaJqd_EEObUaAsDfVunDb68",
  authDomain: "fixitnow-b3453.firebaseapp.com",
  projectId: "fixitnow-b3453",
  storageBucket: "fixitnow-b3453.appspot.com",
  messagingSenderId: "758560163353",
  appId: "1:758560163353:web:0e7f2d3b5e71e9f0becc88"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

export const db = initializeFirestore(app, {
  localCache: persistentLocalCache()
});
