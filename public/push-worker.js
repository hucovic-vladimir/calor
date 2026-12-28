// Part of the service worker, see importScripts in vite.config.ts.
// Newer iPhones show reminders by themselves. Other browsers need this.

self.addEventListener("push", (event) => {
  const { title, body, navigate } = event.data.json().notification;
  event.waitUntil(self.registration.showNotification(title, { body, icon: "/icons/icon-192.png", data: navigate }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(open(event.notification.data));
});

// An open window isn't reloaded, because something may be half typed there.
async function open(address) {
  const [window] = await self.clients.matchAll({ type: "window" });
  if (!window) return self.clients.openWindow(address);
  window.postMessage("open-habits");
  return window.focus();
}
