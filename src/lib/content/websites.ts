import type { WebsiteProject } from "./types";
import { clip, cloudinaryImg, mockup } from "./media";

const rootedInMotionLaptop = cloudinaryImg(
	"v1729739660/RootedInMotionMockupLaptop_cpyjkl.jpg",
	"The Rooted In Motion landing page on a laptop",
	1920,
	1280
);

// Website projects, in display order. Copy comes from the previous blog posts.
// Sizes for Cloudinary images are approximate; frames crop to a fixed aspect ratio anyway.
export const websites: WebsiteProject[] = [
	{
		slug: "ophir-saunas",
		title: "Ophir Saunas",
		client: "Colwyn Sierra",
		year: "2026",
		sector: "Health & wellness",
		type: "Rentals & bookings",
		location: "Rossland, BC",
		services: ["UI/UX Design", "Development"],
		liveUrl: "https://ophirsaunas.ca/",
		summary:
			"A warm, earthy website for a mobile sauna rental service, with clear pricing and online booking built in.",
		intro:
			"Ophir Mobile Saunas delivers a wood-fired, Western Red Cedar sauna to backyards, cabins and retreats across the West Kootenays, from Rossland and Trail to Castlegar, Nelson and Christina Lake. Pixel Mountain Creative designed and built a website that captures the calm of the sauna ritual, explains how a rental works in a few simple steps, and lets customers check availability and book without leaving the page.",
		cover: {
			src: "/assets/images/blogs/ophir-saunas-hero.jpg",
			alt: "The Ophir Saunas home page on a laptop and phone, on a pattern of their logo",
			width: 1600,
			height: 1200
		},
		preview: {
			src: "/assets/images/blogs/ophir-saunas-card.jpg",
			alt: "",
			width: 900,
			height: 1200
		},
		clips: [
			clip(
				"ophir-saunas/desktop-how-it-works",
				"tileLaptop",
				"The Ophir Saunas home page scrolling to How it works, on a laptop"
			),
			clip("ophir-saunas/mobile-pricing", "tilePhone", "The Ophir Saunas pricing page on a phone")
		],
		blocks: [
			{
				layout: "full",
				item: mockup("ophir-saunas", "The Ophir Saunas home page on a laptop and phone")
			},
			{
				layout: "note",
				heading: "The brief",
				body: "A site that feels as relaxing as the sauna itself, makes the rental process and pricing easy to understand, and turns visitors into bookings."
			},
			{
				layout: "pair",
				items: [
					clip(
						"ophir-saunas/mobile-pricing",
						"tall",
						"Scrolling through the Ophir Saunas pricing page on a phone"
					),
					{
						...clip(
							"ophir-saunas/desktop-faq",
							"wide",
							"Opening questions in the Ophir Saunas FAQ"
						),
						caption: "Common questions answered next to the prices"
					}
				],
				offsetSecond: 140
			},
			{
				layout: "note",
				heading: "What we did",
				list: [
					"Design built around the brand's natural, earthy palette",
					"Online booking and payment through YouCanBookMe",
					"Pricing, service area map and FAQs",
					"Development and deployment with SvelteKit"
				]
			},
			{
				layout: "full",
				item: clip(
					"ophir-saunas/desktop-how-it-works",
					"full",
					"The three booking steps appearing as the Ophir Saunas home page scrolls"
				)
			}
		],
		featuredOnHome: true,
		order: 1
	},
	{
		slug: "bialkowski-gallery",
		title: "Bialkowski Gallery",
		client: "Morgan Bialkowski",
		year: "2025",
		sector: "Art & eCommerce",
		type: "Portfolio & eCommerce",
		location: "Rossland, BC",
		services: ["UI/UX Design", "Digital Media", "eCommerce"],
		liveUrl: "https://bialkowskigallery.ca/",
		summary:
			"A full redesign of a contemporary artist's online store, with her portfolio and shop in one place.",
		intro:
			"Morgan Bialkowski is a contemporary artist in Rossland who paints the region's landscapes and wildlife in vibrant acrylics. We fully redesigned her existing online store, so one website is now both her portfolio and her shop.",
		cover: {
			src: "/assets/images/blogs/bialkowski-gallery-hero.jpg",
			alt: "Bialkowski Gallery website shown on a laptop",
			width: 1199,
			height: 900
		},
		spread: "large",
		preview: {
			src: "/assets/images/blogs/bialkowski-gallery-card.jpg",
			alt: "",
			width: 899,
			height: 1200
		},
		clips: [
			clip(
				"bialkowski-gallery/desktop-product-hover",
				"tileLaptop",
				"Best-selling prints on the Bialkowski Gallery home page, on a laptop"
			),
			clip(
				"bialkowski-gallery/mobile-product",
				"tilePhone",
				"A Bialkowski Gallery print on a phone"
			)
		],
		blocks: [
			{
				layout: "full",
				item: mockup("bialkowski-gallery", "The Bialkowski Gallery home page on a laptop and phone")
			},
			{
				layout: "note",
				heading: "The brief",
				body: "A complete overhaul of the site's design and functionality, with a simpler purchasing process for customers and a portfolio that shows Morgan's work in the best light."
			},
			{
				layout: "pair",
				items: [
					clip(
						"bialkowski-gallery/mobile-product",
						"tall",
						"Swiping through photos of a Bialkowski Gallery print on a phone"
					),
					{
						...clip(
							"bialkowski-gallery/desktop-product-hover",
							"wide",
							"Prints switching to a photo of them on a wall as the cursor passes over"
						),
						caption: "Hover over a print to see it on a wall"
					}
				],
				offsetSecond: 140
			},
			{
				layout: "note",
				heading: "What we did",
				list: [
					"Complete redesign of the site's design and functionality",
					"eCommerce integration",
					"Photography and videography of Morgan's work",
					"Digital assets for her online presence"
				]
			},
			{
				layout: "full",
				item: clip(
					"bialkowski-gallery/desktop-quick-add",
					"full",
					"Choosing a print's size from the Bialkowski Gallery home page"
				)
			},
			{
				layout: "note",
				heading: "Outcome",
				body: "Collectors can now explore Morgan's art and buy it in the same place."
			}
		],
		featuredOnHome: true,
		order: 2
	},
	{
		slug: "hard-knock-cafe",
		title: "B&T's Hard Knock Cafe",
		client: "Jonny & Tyler",
		year: "2025",
		sector: "Hospitality",
		type: "Restaurant & events",
		location: "Rossland, BC",
		services: ["UI/UX Design", "Digital Media", "Development"],
		liveUrl: "https://thehardknockcafe.ca",
		summary:
			"A website for one of Rossland's most popular venues, built to show off its menu and events.",
		intro:
			"Jonny and Tyler have quickly turned B&T's Hard Knock Cafe into one of the most popular venues in Rossland, serving up food, music and great times. We built them a website that matches the cafe's character and shows off its menu and events.",
		cover: {
			src: "/assets/images/blogs/hard-knock-cafe-hero.jpg",
			alt: "B&T's Hard Knock Cafe website shown on a laptop",
			width: 1200,
			height: 900
		},
		preview: {
			src: "/assets/images/blogs/hard-knock-cafe-card.jpg",
			alt: "",
			width: 900,
			height: 1200
		},
		clips: [
			clip(
				"hard-knock-cafe/desktop-hero-carousel",
				"tileLaptop",
				"The Hard Knock Cafe home page on a laptop"
			),
			clip(
				"hard-knock-cafe/mobile-events",
				"tilePhone",
				"The Hard Knock Cafe events page on a phone"
			)
		],
		blocks: [
			{
				layout: "full",
				item: mockup("hard-knock-cafe", "The Hard Knock Cafe home page on a laptop and phone")
			},
			{
				layout: "note",
				heading: "What we did",
				list: [
					"Photography and image editing",
					"Web design assets built on Kickstart Customs' branding",
					"Web development and deployment",
					"Ongoing support managing their online presence"
				]
			},
			{
				layout: "pair",
				items: [
					clip(
						"hard-knock-cafe/mobile-events",
						"tall",
						"Scrolling through upcoming events at the Hard Knock Cafe on a phone"
					),
					{
						...clip(
							"hard-knock-cafe/desktop-menu-tabs",
							"wide",
							"Switching between the breakfast, lunch and dinner menus"
						),
						caption: "Every menu on one page"
					}
				],
				offsetSecond: 140
			},
			{
				layout: "full",
				item: clip(
					"hard-knock-cafe/desktop-hero-carousel",
					"full",
					"Photos of the cafe changing on the Hard Knock Cafe home page"
				)
			},
			{
				layout: "note",
				heading: "Outcome",
				body: "The website grew quickly in the first few weeks after launch to thousands of weekly pageviews, and our ongoing support saw a direct increase in revenue and event attendance."
			}
		],
		featuredOnHome: true,
		order: 3
	},
	{
		slug: "rooted-in-motion",
		title: "Rooted In Motion",
		client: "Michelle",
		year: "2023",
		sector: "Health & wellness",
		type: "Landing page",
		location: "Rossland, BC",
		services: ["Digital Media", "Development"],
		liveUrl: "https://rootedinmotion.ca",
		summary:
			"A fast, lightweight landing page for an osteopathy practice, connected to its existing JaneApp booking system.",
		intro:
			"For this osteopathy business in Rossland, BC, we built a landing page that connects to the client's existing booking system, JaneApp. The animations and interactivity are written in vanilla CSS and JavaScript, which keeps the site lightweight and fast.",
		cover: {
			src: "/assets/images/blogs/rooted-in-motion-hero.jpg",
			alt: "Rooted In Motion website shown on a laptop",
			width: 1200,
			height: 900
		},
		spread: "wide",
		wideCover: rootedInMotionLaptop,
		preview: {
			src: "/assets/images/blogs/rooted-in-motion-card.jpg",
			alt: "",
			width: 900,
			height: 1200
		},
		clips: [
			clip(
				"rooted-in-motion/desktop-services-modal",
				"tileLaptop",
				"The Rooted In Motion services page on a laptop"
			),
			clip("rooted-in-motion/mobile-home", "tilePhone", "The Rooted In Motion home page on a phone")
		],
		blocks: [
			{ layout: "full", item: rootedInMotionLaptop },
			{
				layout: "note",
				heading: "What we did",
				list: [
					"Photography and image editing",
					"JaneApp booking integration",
					"Contact form and Google Maps",
					"Google Analytics"
				]
			},
			{
				layout: "pair",
				items: [
					clip(
						"rooted-in-motion/mobile-home",
						"tall",
						"Scrolling through the Rooted In Motion home page on a phone"
					),
					{
						...clip(
							"rooted-in-motion/desktop-services-modal",
							"wide",
							"Opening the details of a treatment on the Rooted In Motion services page"
						),
						caption: "Each reason for a visit opens its own details"
					}
				],
				offsetSecond: 140
			},
			{
				layout: "full",
				item: clip(
					"rooted-in-motion/desktop-testimonials",
					"full",
					"Client testimonials changing on the Rooted In Motion about page"
				)
			},
			{
				layout: "note",
				heading: "Outcome",
				body: "Designed with Sean Makura, the site gives clients one place to learn about the practice and book a visit."
			}
		],
		testimonial: {
			quote:
				"The website Pixel Mountain created for my business was beyond expectations! I love the design, and attention to detail with the animations and function, and many of my own clients have given numerous compliments on the quality of the site and how easy it was to book in.",
			name: "Michelle",
			org: "rootedinmotion.ca"
		},
		featuredOnHome: true,
		order: 4
	},
	{
		slug: "secret-spots",
		title: "Secret Spots",
		client: "Pixel Mountain",
		year: "2024",
		sector: "Web app",
		type: "Full-stack web app",
		location: "Rossland, BC",
		services: ["UI/UX Design", "Development"],
		liveUrl: "https://secretspots.app/",
		summary:
			"A personal logbook of favourite locations, built with SvelteKit and Firebase to showcase authentication, database integration and API usage.",
		intro:
			"Secret Spots is a web app built with SvelteKit and Firebase that lets users keep a personal logbook of their favourite locations on a map, and record notes from each visit. The Pixel Mountain team built it to showcase the more advanced features available for client projects, such as user authentication, database integration and API usage.",
		cover: {
			src: "/assets/images/blogs/secret-spots-hero.jpg",
			alt: "Secret Spots web app shown on a laptop",
			width: 1200,
			height: 900
		},
		preview: {
			src: "/assets/images/blogs/secret-spots-card.jpg",
			alt: "",
			width: 900,
			height: 1200
		},
		clips: [
			clip(
				"secret-spots/desktop-register",
				"tileLaptop",
				"The Secret Spots sign-up page on a laptop"
			),
			clip("secret-spots/mobile-login", "tilePhone", "The Secret Spots login page on a phone")
		],
		blocks: [
			{
				layout: "full",
				item: {
					src: "/assets/images/blogs/secret-spots-hero.jpg",
					alt: "The Secret Spots map on a laptop and phone",
					width: 1200,
					height: 900
				}
			},
			{
				layout: "note",
				heading: "What we did",
				list: [
					"Concept, design and deployment",
					"Responsive interface built from the ground up",
					"Authentication and database with Firebase",
					"Search and account settings"
				]
			},
			{
				layout: "pair",
				items: [
					clip("secret-spots/mobile-login", "tall", "Logging in to Secret Spots on a phone"),
					{
						...clip(
							"secret-spots/desktop-register",
							"wide",
							"Filling in the Secret Spots sign-up form"
						),
						caption: "User accounts built on Firebase"
					}
				],
				offsetSecond: 140
			}
		],
		featuredOnHome: true,
		order: 5
	}
];

export const getWebsite = (slug: string) => websites.find((w) => w.slug === slug);
