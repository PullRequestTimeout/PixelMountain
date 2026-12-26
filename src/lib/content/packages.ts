import type { ContactPackage } from "$lib/stores/contact";
import type { PhotoOffer } from "./types";

// Pricing carried over verbatim from the previous services page
export type Package = {
	key: ContactPackage;
	name: string;
	price: string;
	unit?: string;
	from?: boolean;
	description: string;
	features: string[];
	cta: string;
	// Highlighted as the recommended package
	featured?: boolean;
};

export const websitePackages: Package[] = [
	{
		key: "essential",
		name: "Essential",
		price: "149",
		unit: "/mo",
		description:
			"Perfect for startups and small businesses wanting a clean, professional online presence",
		features: [
			"Custom landing page website with up to 5 pages",
			"Basic monthly maintenance and updates",
			"Contact form for easy client connection",
			"Mobile-responsive and SEO-friendly design"
		],
		cta: "Choose Essential",
		featured: true
	},
	{
		key: "pro",
		name: "Pro",
		price: "169",
		unit: "/mo",
		description:
			"Ideal for growing businesses that want to share their latest updates with customers",
		features: [
			"Everything in Essential, plus:",
			"Integrated blog functionality",
			"Customized blog layout to match brand aesthetics",
			"SEO-optimized for blog content"
		],
		cta: "Choose Pro"
	},
	{
		key: "elite",
		name: "Elite",
		price: "199",
		unit: "/mo",
		description: "Tailored for businesses seeking an interactive, dynamic web presence",
		features: [
			"Everything in Pro, plus:",
			"Monthly multimedia creation (custom photography, video, or graphics)",
			"Advanced monthly website updates and optimizations",
			"Regular content refreshes to keep visuals engaging"
		],
		cta: "Choose Elite"
	},
	{
		key: "ecommerce",
		name: "eCommerce",
		price: "3499",
		from: true,
		description:
			"Designed for businesses ready to sell online with ease, combining style, functionality, and scalability",
		features: [
			"Customized design to support your company’s branding",
			"Social media integration support",
			"Multimedia for product display",
			"Inventory integration, performance analytics"
		],
		cta: "Ask about eCommerce"
	}
];

// One rate per Photography offer; video is only offered for websites
export const photographyPackages: Record<PhotoOffer, Package> = {
	"events-weddings": {
		key: "weddings",
		name: "Weddings & events",
		price: "200",
		unit: "/hr",
		from: true,
		description: "Photography for weddings, live music and celebrations",
		features: ["Professionally edited, high quality photos", "Candid and posed coverage"],
		cta: "Check a date"
	},
	websites: {
		key: "webPhoto",
		name: "Website photography",
		price: "200",
		unit: "/hr",
		from: true,
		description:
			"Elevate your brand with stunning visuals and captivating content that tell your story and engage your audience",
		// None: the page's "What we shoot" list and description already cover it
		features: [],
		cta: "Plan a shoot"
	}
};
