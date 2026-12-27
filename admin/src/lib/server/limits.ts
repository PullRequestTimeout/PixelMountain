// How many tries at signing in are allowed. Passwords are limited by network, not by account, so nobody
// can lock Jacob out by guessing at his. Codes are limited by account: only someone who already has the
// password can try one.
export const LIMITS = {
	password: {
		most: 10,
		minutes: 15,
		message: "Too many tries. Wait 15 minutes, then try again."
	},
	// Emails with a password reset link
	reset: { most: 3, minutes: 60, message: "Too many tries. Wait an hour, then try again." },
	code: { most: 10, minutes: 60, message: "Too many tries. Wait an hour, then try again." }
};

export type Limit = keyof typeof LIMITS;

// One connection usually has a whole /64 of IPv6 addresses to pick from, so those count as one
export function networkOf(address: string): string {
	const ip = address.toLowerCase().split("%")[0];
	const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
	if (mapped) return mapped[1];
	if (!ip.includes(":")) return ip;
	const [start, end] = ip.split("::");
	const groups = start ? start.split(":") : [];
	if (end !== undefined) {
		const last = end ? end.split(":") : [];
		while (groups.length + last.length < 8) groups.push("0");
		groups.push(...last);
	}
	return `${groups
		.slice(0, 4)
		.map((g) => g.replace(/^0+(?=.)/, ""))
		.join(":")}::/64`;
}
