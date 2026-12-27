// Shows notifications. It keeps nothing and handles no requests, and only runs on devices where
// notifications were turned on
self.addEventListener("push", (event) => {
	const { title, body, url } = event.data.json();
	event.waitUntil(
		self.registration.showNotification(title, {
			body,
			icon: "/favicons/icon-192.png",
			tag: url,
			data: { url }
		})
	);
});

self.addEventListener("notificationclick", (event) => {
	event.notification.close();
	const url = new URL(event.notification.data.url, self.location.origin);
	if (url.origin === self.location.origin) event.waitUntil(self.clients.openWindow(url.href));
});
