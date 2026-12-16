/* eslint-disable no-undef */
importScripts('https://www.gstatic.com/firebasejs/13.5.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/13.5.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyCw_g5T9TOfySS4En4VixcmP1Fgtzyg63c',
  authDomain: 'puredesi-19946.firebaseapp.com',
  projectId: 'puredesi-19946',
  storageBucket: 'puredesi-19946.firebasestorage.app',
  messagingSenderId: '607177320090',
  appId: '1:607177320090:web:236558a425ecda380d6123',
  measurementId: 'G-RD9EL2GM9Y',
});

const messaging = firebase.messaging();

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

messaging.onBackgroundMessage((payload) => {
  const data = payload?.data || {};
  const title = payload?.notification?.title || data.title || 'Pure देसी Alert';
  const body = payload?.notification?.body || data.body || 'You have a new update.';
  const link = data.link || payload?.fcmOptions?.link || '/admin/orders';

  self.registration.showNotification(title, {
    body,
    icon: '/logo.png',
    badge: '/logo.png',
    tag: data.orderNumber ? `puredesi-${data.orderNumber}` : `puredesi-${data.event || 'alert'}`,
    data: { link },
    requireInteraction: String(data.event || '').startsWith('order.'),
  });
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.link || '/admin/orders';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
