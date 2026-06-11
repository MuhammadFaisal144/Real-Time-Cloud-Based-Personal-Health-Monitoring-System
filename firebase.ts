import { initializeApp } from "firebase/app";
import { getDatabase, ref, onValue, get } from "firebase/database";
import { getAuth, signInAnonymously, onAuthStateChanged, User } from "firebase/auth";

const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  databaseURL: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: "",
  measurementId: ""
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const database = getDatabase(app);
const auth = getAuth(app);

// A promise that resolves when the user is authenticated
let authUser: User | null = null;
let authResolve: (user: User) => void;
const authReady = new Promise<User>((resolve) => {
  authResolve = resolve;
});

onAuthStateChanged(auth, (user) => {
  if (user) {
    authUser = user;
    authResolve(user);
    console.log("Firebase Auth: Ready", user.uid);
  }
});

// Logic to ensure we are connected
export const initFirebaseConnection = async (onConnected?: (msg: string) => void) => {
  try {
    const cred = await signInAnonymously(auth);
    console.log("Firebase: Connected anonymously", cred.user.uid);
    if (onConnected) onConnected("PulseLink IoT Core: Online");

    // Diagnostic Listener for healthData
    onValue(ref(database, "healthData"), (snapshot) => {
      if (snapshot.exists()) {
        console.log("Firebase Real-time Update:", snapshot.val());
      }
    });
  } catch (error: any) {
    console.error("Firebase Connection Error:", error);
    if (onConnected) onConnected(`Connection Error: ${error.message}`);
  }
};

export { database, auth };

/**
 * Fetches the current health data from the 'healthData' node.
 */
export const fetchLatestHealthData = async () => {
  try {
    // Wait for auth to be ready if it isn't yet
    if (!authUser) {
      console.log("Firebase: Waiting for authentication before fetch...");
      await authReady;
    }

    const healthRef = ref(database, 'healthData');
    const snapshot = await get(healthRef);
    
    let data = snapshot.exists() ? snapshot.val() : null;
    
    // If 'healthData' doesn't exist, check root '/' just in case data is flat
    if (!data) {
      const rootSnapshot = await get(ref(database, '/'));
      if (rootSnapshot.exists()) {
        const rootData = rootSnapshot.val();
        data = rootData.healthData || rootData;
      }
    }

    if (data) {
      console.log("Firebase: Syncing data package ->", data);
      
      // 1. Detect Heart Rate
      const rawHR = data.heartRate || data.heartrate || data.hr || 78;
      const hr = typeof rawHR === 'string' ? parseInt(rawHR) : Math.round(Number(rawHR));
      
      // 2. Detect Blood Pressure (Supporting sysP/diaP, bloodPressure string, or decimals)
      let sys = 120, dia = 80;

      // New structure: sysP and diaP
      if (data.sysP !== undefined || data.diaP !== undefined) {
        sys = parseInt(data.sysP) || 120;
        dia = parseInt(data.diaP) || 80;
      } 
      // Legacy/Alternative structure: bloodPressure string or number
      else {
        const rawBP = data.bloodPressure || data.bloodpressure || data.bp;
        if (typeof rawBP === 'string') {
          const parts = rawBP.split(/[/-\s]/).map(p => p.trim());
          if (parts.length >= 2) {
            sys = parseInt(parts[0]) || 120;
            dia = parseInt(parts[1]) || 80;
          } else {
            const val = parseFloat(parts[0]);
            if (!isNaN(val) && parts[0].includes('.')) {
              sys = Math.floor(val);
              const decimalPart = val - sys;
              dia = Math.round(decimalPart * 10) * 10 || Math.round(decimalPart * 100);
            } else {
              sys = parseInt(parts[0]) || 120;
            }
          }
        } else if (typeof rawBP === 'number') {
          sys = Math.floor(rawBP);
          const decimalPart = rawBP - sys;
          if (decimalPart > 0) {
            const scaled = Math.round(decimalPart * 100);
            dia = (scaled < 10 && decimalPart < 0.1) ? scaled * 10 : (scaled >= 10 ? scaled : scaled * 10);
            if (rawBP.toString().endsWith('.8')) dia = 80;
            if (rawBP.toString().endsWith('.9')) dia = 90;
          }
        } else if (typeof rawBP === 'object' && rawBP !== null) {
          sys = rawBP.systolic || rawBP.sys || rawBP.s || 120;
          dia = rawBP.diastolic || rawBP.dia || rawBP.d || 80;
        }
      }
      
      console.log(`Firebase Live Sync: HR ${hr}, BP ${sys}/${dia}, SpO2 ${data.spO2 || 98}`);
      return { 
        heartRate: hr, 
        systolic: sys, 
        diastolic: dia, 
        spO2: parseInt(data.spO2) || 98 
      };
    } else {
      console.warn("Firebase: Path 'healthData' is empty.");
    }
  } catch (error: any) {
    console.error("Firebase Sync Error:", error.message);
    throw error; // Let the UI handle the alert
  }
  return null;
};
