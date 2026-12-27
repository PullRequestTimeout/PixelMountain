// For the unsubscribe button that mail apps add. They post a form from their own servers, which
// SvelteKit refuses, so this passes the token on as JSON. The app checks it
export default async (request: Request) => {
	const { origin, searchParams } = new URL(request.url);
	const token = searchParams.get("token") ?? "";
	// Opened as a page. Scanners do this too, so it changes nothing
	if (request.method !== "POST")
		return new Response(null, {
			status: 303,
			headers: { location: `${origin}/unsubscribe/${encodeURIComponent(token)}` }
		});
	const { status } = await fetch(`${origin}/api/unsubscribe`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ token })
	});
	return new Response(null, { status });
};
