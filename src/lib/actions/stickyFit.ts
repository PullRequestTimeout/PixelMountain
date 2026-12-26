// Keeps a position: sticky node fully reachable. If it fits the viewport it sticks at `top`;
// if it's taller, `top` goes negative so it scrolls until its bottom is in view, then sticks.
export function stickyFit(node: HTMLElement, { top = 112, bottom = 24 } = {}) {
	const fit = () => {
		node.style.top = `${Math.min(top, innerHeight - node.offsetHeight - bottom)}px`;
	};

	const ro = new ResizeObserver(fit);
	ro.observe(node);
	addEventListener("resize", fit);

	return {
		destroy: () => {
			ro.disconnect();
			removeEventListener("resize", fit);
		}
	};
}
