import type { Choice, FormTemplate } from "./types";

const choices = (...labels: string[]): Choice[] => labels.map((label) => ({ value: label, label }));

// Suggested page titles by type of business; five pages is what the Essential package includes
export const suggestedPages: Record<string, string[]> = {
	trades: ["Home", "About", "Services", "Our Work", "Contact"],
	wellness: ["Home", "About", "Treatments", "Classes & Events", "Contact"],
	food: ["Home", "Menu", "About", "Gallery", "Contact"],
	shop: ["Home", "Shop", "About", "FAQ", "Contact"],
	other: ["Home", "About", "Services", "Gallery", "Contact"]
};

export function websiteIntake(business: string, services: string[] = []): FormTemplate {
	const pages = suggestedPages[business] ?? suggestedPages.other;
	return {
		key: "website-intake",
		title: "Getting started",
		first: true,
		questions: [
			{
				id: "details",
				type: "confirm",
				ask: "Is this right?",
				fields: [
					{ id: "name", label: "Business name" },
					{ id: "phone", label: "Phone", input: "tel" },
					{ id: "email", label: "Email", input: "email" },
					{ id: "address", label: "Address" },
					{ id: "hours", label: "Hours" }
				]
			},
			{
				id: "goal",
				type: "choices",
				ask: "What should people do on your website?",
				choices: choices("Call me", "Book a time", "Buy something", "Send a message")
			},
			{
				id: "pages",
				type: "choices",
				ask: "Which pages would you like?",
				choices: choices(...pages),
				ticked: pages,
				max: 5,
				addYourOwn: true
			},
			services.length
				? {
						id: "services",
						type: "choices",
						ask: "What do you offer?",
						choices: choices(...services),
						ticked: services,
						addYourOwn: true
					}
				: {
						id: "services",
						type: "tell",
						ask: "What do you offer?",
						example: "Kitchen renovations, decks and small repairs"
					},
			{
				id: "logo",
				type: "link",
				ask: "Do you have a logo?",
				label: "Link to your logo",
				choices: choices("Jacob has it", "I need one"),
				byEmail: "Email it to Jacob"
			},
			{
				id: "photos",
				type: "link",
				ask: "Do you have photos we can use?",
				label: "Link to your photos",
				choices: choices("Use my Instagram", "I'd like a photo shoot")
			},
			{
				id: "domain",
				type: "choice",
				ask: "Do you have a website now?",
				choices: choices("Yes", "No")
			},
			{
				id: "deadline",
				type: "date",
				ask: "Is there a date you need it by?",
				skip: "No, there's no rush"
			}
		]
	};
}
