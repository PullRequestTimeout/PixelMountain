import type { WebsiteProject } from "./types";
import { cloudinaryImg, cloudinaryVideo } from "./media";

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
			alt: "The Ophir Saunas home page, with the sauna on a riverbank",
			width: 1200,
			height: 900
		},
		preview: {
			src: "/assets/images/blogs/ophir-saunas-card.jpg",
			alt: "",
			width: 900,
			height: 1200
		},
		blocks: [
			{
				layout: "full",
				item: {
					src: "/assets/images/blogs/ophir-saunas-how.jpg",
					alt: "The 'How it works' section, showing three steps from booking to sauna",
					width: 1200,
					height: 900
				}
			},
			{
				layout: "note",
				heading: "The brief",
				body: "A site that feels as relaxing as the sauna itself, makes the rental process and pricing easy to understand, and turns visitors into bookings."
			},
			{
				layout: "pair",
				items: [
					{
						src: "/assets/images/blogs/ophir-saunas-pricing.jpg",
						alt: "The Ophir Saunas pricing page on a phone",
						width: 900,
						height: 1200
					},
					{
						src: "/assets/images/blogs/ophir-saunas-rates.jpg",
						alt: "Rental rates, add-ons and delivery rates on the pricing page",
						width: 1200,
						height: 900,
						caption: "Rentals, add-ons and delivery at a glance"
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
				item: {
					src: "/assets/images/blogs/ophir-saunas-made.jpg",
					alt: "The Canada-Made section, with photos of the sauna and its wood-fired heater",
					width: 1200,
					height: 900
				}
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
			"A full redesign of a contemporary artist's online store: a professional portfolio and a seamless eCommerce platform for selling her artwork.",
		intro:
			"Morgan Bialkowski has been building a name for herself as a talented contemporary artist in Rossland, capturing the region's landscapes and wildlife in her vibrant acrylic paintings. Pixel Mountain Creative were excited to work with her on a full redesign of her existing online store, creating a website that serves as both a professional portfolio and a seamless e-commerce platform for selling her artwork.",
		cover: {
			src: "/assets/images/blogs/bialkowski-gallery-hero.jpg",
			alt: "Bialkowski Gallery website shown on a laptop",
			width: 1199,
			height: 900
		},
		preview: {
			src: "/assets/images/blogs/bialkowski-gallery-card.jpg",
			alt: "",
			width: 899,
			height: 1200
		},
		blocks: [
			{
				layout: "full",
				item: {
					src: "/assets/images/blogs/bialkowski-gallery-mockup.png",
					alt: "The Bialkowski Gallery home page on desktop and mobile",
					width: 959,
					height: 746
				}
			},
			{
				layout: "note",
				heading: "The brief",
				body: "A complete overhaul of the site's design and functionality, with a simpler purchasing process for customers and a portfolio that shows Morgan's work in the best light."
			},
			{
				layout: "pair",
				items: [
					{
						src: "/assets/images/blogs/bialkowski-gallery-card.jpg",
						alt: "A Bialkowski Gallery page on a phone",
						width: 899,
						height: 1200
					},
					{
						src: "/assets/images/blogs/bialkowski-gallery-hero.jpg",
						alt: "Bialkowski Gallery website shown on a laptop",
						width: 1199,
						height: 900,
						caption: "Portfolio and shop in one place"
					}
				],
				offsetSecond: 140
			},
			{
				layout: "note",
				heading: "What we did",
				list: [
					"Complete redesign of the site's design and functionality",
					"Streamlined eCommerce integration",
					"Photography and videography of Morgan's work",
					"Digital assets for a cohesive online presence"
				]
			},
			{
				layout: "full",
				item: {
					video: cloudinaryVideo("v1743126333/BialkowskiGalleryMockup_f4sb6w.mp4"),
					label: "Scrolling through the Bialkowski Gallery website",
					poster: {
						src: "/assets/images/blogs/bialkowski-gallery-hero.jpg",
						alt: "",
						width: 1199,
						height: 900
					}
				}
			},
			{
				layout: "note",
				heading: "Outcome",
				body: "Since launch, the website has enhanced Morgan's ability to connect with her audience, making it easier than ever for collectors to explore and purchase her art."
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
			"A website for one of Rossland's most popular venues that reflects its unique vibe and showcases the menu and events in a fun, engaging way.",
		intro:
			"Jonny and Tyler have quickly turned B&T's Hard Knock Cafe into one of the most popular venues in Rossland, and serve the town up some exceptional food, music, and great times. Pixel Mountain Creative were thrilled to work with them to create a website that reflects the cafe's unique vibe and showcases their menu and events in a fun, engaging way.",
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
		blocks: [
			{
				layout: "full",
				item: {
					video: cloudinaryVideo("v1743125398/HardKnockMockup_dmygps.mp4"),
					label: "Scrolling through the Hard Knock Cafe website",
					poster: {
						src: "/assets/images/blogs/hard-knock-cafe-hero.jpg",
						alt: "",
						width: 1200,
						height: 900
					}
				}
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
				layout: "offset-end",
				item: {
					src: "/assets/images/blogs/hard-knock-cafe-card.jpg",
					alt: "A Hard Knock Cafe page on a phone",
					width: 900,
					height: 1200
				}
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
			"A sleek, high-performance landing page for an osteopathy practice, integrated with its existing JaneApp booking system.",
		intro:
			"For this osteopathy business in Rossland, BC, Pixel Mountain delivered a sleek, high-performance landing page that integrates seamlessly with the client's existing booking system, JaneApp. We used vanilla CSS and JavaScript to create smooth animations and interactivity, ensuring a custom feel while keeping the site lightweight and fast.",
		cover: {
			src: "/assets/images/blogs/rooted-in-motion-hero.jpg",
			alt: "Rooted In Motion website shown on a laptop",
			width: 1200,
			height: 900
		},
		preview: {
			src: "/assets/images/blogs/rooted-in-motion-card.jpg",
			alt: "",
			width: 900,
			height: 1200
		},
		blocks: [
			{
				layout: "full",
				item: cloudinaryImg(
					"v1729739660/RootedInMotionMockupLaptop_cpyjkl.jpg",
					"The Rooted In Motion landing page on a laptop",
					1920,
					1280
				)
			},
			{
				layout: "note",
				heading: "What we did",
				list: [
					"Photography and image editing",
					"JaneApp booking integration",
					"Contact form and Google Maps",
					"Google Analytics for data-driven insights"
				]
			},
			{
				layout: "offset-start",
				item: {
					src: "/assets/images/blogs/rooted-in-motion-card.jpg",
					alt: "A Rooted In Motion page on a phone",
					width: 900,
					height: 1200
				}
			},
			{
				layout: "note",
				heading: "Outcome",
				body: "Designed with Sean Makura, the site blends function with aesthetic to create a streamlined, user-friendly experience for both the business and its clients."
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
		blocks: [
			{
				layout: "full",
				item: {
					src: "/assets/images/blogs/secret-spots-mockup.png",
					alt: "Secret Spots on desktop and mobile",
					width: 958,
					height: 758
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
				layout: "offset-end",
				item: {
					src: "/assets/images/blogs/secret-spots-card.jpg",
					alt: "Secret Spots on a phone",
					width: 900,
					height: 1200
				}
			}
		],
		featuredOnHome: true,
		order: 5
	}
];

export const getWebsite = (slug: string) => websites.find((w) => w.slug === slug);
