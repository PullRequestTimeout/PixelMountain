// Like "Chrome on a Mac", from what the browser says about itself. Only for display: it can be faked
export function deviceName(agent: string): string {
	const find = (list: [RegExp, string][]) => list.find(([test]) => test.test(agent))?.[1];
	// Edge and Opera also call themselves Chrome, and Chrome calls itself Safari
	const browser =
		find([
			[/Edg(e|A|iOS)?\//, "Edge"],
			[/OPR\//, "Opera"],
			[/Firefox\/|FxiOS\//, "Firefox"],
			[/Chrome\/|CriOS\//, "Chrome"],
			[/Safari\//, "Safari"],
			// An iPhone app opened from the Home Screen leaves Safari out
			[/iPhone|iPad/, "the Home Screen app"]
		]) ?? "A browser";
	const system = find([
		[/iPhone/, "an iPhone"],
		[/iPad/, "an iPad"],
		[/Android/, "Android"],
		[/Macintosh/, "a Mac"],
		[/Windows/, "Windows"],
		[/Linux/, "Linux"]
	]);
	return system ? `${browser} on ${system}` : browser;
}
