// Shows notifications. It keeps nothing and handles no requests, and only runs on devices where
// notifications were turned on
self.addEventListener("push", (event) => {
	const { title, body, url, unseen } = event.data.json();
	event.waitUntil(
		Promise.all([
			self.registration.showNotification(title, {
				body,
				icon: "/favicons/icon-192.png",
				tag: url,
				data: { url }
			}),
			// The number on the app's icon. Not every browser has one
			unseen && self.navigator.setAppBadge?.(unseen).catch(() => {}),
			// Any page that's open updates its list, even one opened before notifications were turned on
			self.clients
				.matchAll({ includeUncontrolled: true })
				.then((pages) => pages.forEach((page) => page.postMessage("notification")))
		])
	);
});

self.addEventListener("notificationclick", (event) => {
	event.notification.close();
	const url = new URL(event.notification.data.url, self.location.origin);
	if (url.origin === self.location.origin) event.waitUntil(self.clients.openWindow(url.href));
});
