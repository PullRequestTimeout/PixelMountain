export const TIME_ZONE = "America/Vancouver";

// The date in Vancouver, like 2027-01-04
export const dayIn = (moment: Date) =>
	new Intl.DateTimeFormat("en-CA", {
		timeZone: TIME_ZONE,
		year: "numeric",
		month: "2-digit",
		day: "2-digit"
	}).format(moment);

// Midnight there. BC has been on UTC-7 all year since March 2026
export const startOfDay = (day: string) => new Date(`${day}T00:00:00-07:00`);

// Like "5 minutes ago", then the date after a week
export function timeAgo(moment: Date, now: Date): string {
	const minutes = Math.floor((now.getTime() - moment.getTime()) / 60_000);
	if (minutes < 1) return "Just now";
	const ago = new Intl.RelativeTimeFormat("en-CA");
	if (minutes < 60) return ago.format(-minutes, "minute");
	if (minutes < 24 * 60) return ago.format(-Math.floor(minutes / 60), "hour");
	const days = Math.floor(minutes / (24 * 60));
	if (days < 7) return ago.format(-days, "day");
	return new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeZone: TIME_ZONE }).format(
		moment
	);
}
