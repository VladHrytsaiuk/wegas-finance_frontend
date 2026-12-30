// Сповіщення на екран блокування. Цей файл підключає service worker застосунку.

self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    // Нечитабельне сповіщення все одно треба показати: інакше iPhone скасує дозвіл.
  }
  const badge = Number(message.badge) || 0;
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(message.title || "WEGAS", {
        body: message.body || "",
        tag: message.tag || undefined,
        icon: "/OurBranding/icons/icon-192.png",
        badge: "/OurBranding/icons/monochrome-192.png",
        lang: "uk",
        data: { url: message.url || "/" },
      }),
      badge > 0 && self.navigator.setAppBadge ? self.navigator.setAppBadge(badge).catch(() => {}) : null,
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const wanted = event.notification.data?.url || "/";
  // Лише екрани самого застосунку.
  const url = wanted.startsWith("/") && !wanted.startsWith("//") ? wanted : "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      const open = windows.find((w) => w.visibilityState === "visible") || windows[0];
      if (!open) return self.clients.openWindow(url);
      // Відкритий застосунок переходить сам: перезавантаження скинуло б розпочату роботу.
      open.postMessage({ type: "open", url });
      return open.focus();
    }),
  );
});

// Збережена на пристрої стара версія не знає сторінки подарунка й каже «не знайдено».
// Щойно нова версія стала на місце, відкриваємо таку вкладку наново. На першому
// встановленні нічого не чіпаємо: там сторінка й так свіжа.
let hadOlderVersion = false;
self.addEventListener("install", () => {
  hadOlderVersion = !!self.registration.active;
});
self.addEventListener("activate", (event) => {
  if (!hadOlderVersion) return;
  event.waitUntil(
    self.clients
      .claim()
      .then(() => self.clients.matchAll({ type: "window" }))
      .then((tabs) => {
        for (const tab of tabs) {
          const url = new URL(tab.url);
          if (url.pathname !== "/gift" || url.search) continue;
          // Інша адреса, бо перехід на ту саму з «#» сторінку не перезавантажує.
          url.search = "?new";
          // Не чекаємо: сторінка сама чекає, поки ця версія запрацює.
          tab.navigate(url.href).catch(() => {});
        }
      }),
  );
});
