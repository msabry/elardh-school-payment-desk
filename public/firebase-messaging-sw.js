// Messaging only: no fetch handler, page cache, or changes to receipt sharing.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
// Register click handling before Firebase installs its default handler.
self.addEventListener("notificationclick", event => {
  event.stopImmediatePropagation();
  event.notification.close();
  const url = new URL("/review", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const client = windows.find(client => new URL(client.url).origin === self.location.origin);
    if (client) { await client.navigate(url); return client.focus(); }
    return self.clients.openWindow(url);
  })());
});
importScripts("https://www.gstatic.com/firebasejs/12.0.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/12.0.0/firebase-messaging-compat.js");
firebase.initializeApp(Object.fromEntries(new URL(self.location).searchParams));
firebase.messaging();