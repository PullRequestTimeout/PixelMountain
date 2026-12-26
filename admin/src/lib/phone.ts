// Canadian and US numbers, with or without the 1, and an extension if there is one
const NUMBER = /^(?:\+?1)?([2-9]\d{2})([2-9]\d{2})(\d{4})$/;
const EXTENSION = /\s*(?:,|;)?\s*(?:extension|ext|x|#)[.:]?\s*(\d{1,6})$/i;

// "250 555 0100" becomes "+1 (250) 555 - 0100". Anything else, such as a number from another country,
// is left as it was typed, because guessing could make it wrong
export function formatPhone(typed: string): string {
	const text = typed.trim();
	const extension = text.match(EXTENSION)?.[1];
	const main = text.replace(EXTENSION, "");
	if (/[^\d\s().+\-–]/.test(main)) return text;
	const parts = main.replace(/[^\d+]/g, "").match(NUMBER);
	if (!parts) return text;
	const [, area, first, last] = parts;
	return `+1 (${area}) ${first} - ${last}${extension ? ` ext. ${extension}` : ""}`;
}

// What a tel: or sms: link needs. The extension is left off, or it would be dialled as part of the number
export const dialable = (phone: string) =>
	formatPhone(phone)
		.replace(EXTENSION, "")
		.replace(/[^\d+]/g, "");
