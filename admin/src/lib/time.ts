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
