import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAnalytics, isSupported as isAnalyticsSupported } from 'firebase/analytics';
import {
  getMessaging,
  getToken,
  onMessage,
  isSupported as isMessagingSupported,
} from 'firebase/messaging';

export const FIREBASE_CONFIG = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyCw_g5T9TOfySS4En4VixcmP1Fgtzyg63c',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'puredesi-19946.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'puredesi-19946',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'puredesi-19946.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '607177320090',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:607177320090:web:236558a425ecda380d6123',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-RD9EL2GM9Y',
};

const TOKEN_STORAGE_KEY = 'puredesi_fcm_token';

export function getFirebaseApp() {
  return getApps().length > 0 ? getApp() : initializeApp(FIREBASE_CONFIG);
}

let analyticsInitPromise = null;
export function initFirebaseAnalytics() {
  if (!analyticsInitPromise) {
    analyticsInitPromise = isAnalyticsSupported()
      .then((supported) => (supported ? getAnalytics(getFirebaseApp()) : null))
      .catch(() => null);
  }
  return analyticsInitPromise;
}

export function getSavedFcmToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
}

export function setSavedFcmToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export async function isPushSupported() {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return false;
  }
  return isMessagingSupported().catch(() => false);
}

/**
 * Request browser notification permission, register the FCM service worker, and obtain an FCM token.
 */
export async function requestFcmToken(vapidKeyFromServer = '') {
  const supported = await isPushSupported();
  if (!supported) {
    throw new Error('Push notifications are not supported in this browser.');
  }

  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission();

  if (permission !== 'granted') {
    throw new Error('Browser notification permission was denied.');
  }

  let registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  if (!registration.active) {
    await new Promise((resolve) => {
      const sw = registration.installing || registration.waiting;
      if (!sw) {
        navigator.serviceWorker.ready.then(resolve);
        return;
      }
      const onStateChange = () => {
        if (sw.state === 'activated') {
          sw.removeEventListener('statechange', onStateChange);
          resolve();
        }
      };
      sw.addEventListener('statechange', onStateChange);
      navigator.serviceWorker.ready.then(resolve);
    });
    registration = await navigator.serviceWorker.ready;
  }

  const messaging = getMessaging(getFirebaseApp());
  const vapidKey = (import.meta.env.VITE_FIREBASE_VAPID_KEY || vapidKeyFromServer || '').trim();

  const token = await getToken(messaging, {
    serviceWorkerRegistration: registration,
    ...(vapidKey ? { vapidKey } : {}),
  });

  if (!token) {
    throw new Error('Could not obtain FCM device token. Check VAPID key in Firebase Cloud Messaging settings.');
  }

  setSavedFcmToken(token);
  return token;
}

/**
 * Silently fetch an existing FCM token if permission is already granted (never prompts user).
 */
export async function getExistingFcmTokenIfGranted(vapidKeyFromServer = '') {
  const saved = getSavedFcmToken();
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
    return '';
  }
  try {
    return await requestFcmToken(vapidKeyFromServer);
  } catch {
    return saved;
  }
}

/**
 * Subscribe to foreground FCM messages while the app tab is active.
 */
export async function subscribeForegroundMessages(handler) {
  const supported = await isPushSupported();
  if (!supported) return () => {};
  const messaging = getMessaging(getFirebaseApp());
  return onMessage(messaging, handler);
}

/**
 * Play a gentle two-tone chime using Web Audio API for incoming order alerts.
 */
export function playOrderAlertChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 880]; // D5 -> A5 warm bell chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  } catch {
    // Ignore autoplay audio restrictions when user hasn't interacted yet
  }
}
