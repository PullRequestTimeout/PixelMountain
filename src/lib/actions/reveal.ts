// One-shot scroll reveal: adds `is-in` the first time the node scrolls into view.
// Pair with the .rv / .rv-img classes in app.css.
export function reveal(node: HTMLElement) {
	if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
		node.classList.add("is-in");
		return;
	}

	const io = new IntersectionObserver(
		([entry]) => {
			if (entry.isIntersecting) {
				node.classList.add("is-in");
				io.disconnect();
			}
		},
		{ rootMargin: "0px 0px -12% 0px", threshold: 0.12 }
	);
	io.observe(node);

	return { destroy: () => io.disconnect() };
}
