import type { Img } from "./types";
import { cloudinaryImg, localImg } from "./media";

// Copy carried over from the previous site; the services copy is shortened and shared with /websites

export const services = [
	{
		title: "End-to-end website creation",
		body: "We design and build a site tailored to your business, from concept to launch, with no technical input needed from you.",
		image: localImg("images/blogs/bialkowski-gallery-card", "", 899, 1200)
	},
	{
		title: "Ongoing management",
		body: "Once you’re live, we look after updates, security and speed, so you can focus on running your business.",
		image: localImg("images/blogs/hard-knock-cafe-card", "", 900, 1200)
	},
	{
		title: "Multimedia services",
		body: "Wedding and event photography, plus photo, video and graphics for your website, social media and promotion.",
		image: localImg("images/photos/kelly-alisa-recessional-2000", "", 2000, 1396)
	}
];

export const values = [
	{
		title: "In-house",
		body: "Design, development and photography under one roof, for a result that fits together."
	},
	{
		title: "Ongoing support",
		body: "We stay on after launch, with the support and updates that keep your project running well."
	},
	{
		title: "Accessible",
		body: "Every website we build is mobile-first, accessible and responsive."
	},
	{
		title: "Client first",
		body: "We listen, then shape the work around your business and your goals."
	}
];

type Testimonial = {
	quote: string;
	name: string;
	org: string;
	// Slug of the website it's about, if there is one: the quote shows beside that project
	project?: string;
	image: Img;
};

export const testimonials: Testimonial[] = [
	{
		quote:
			"The website Pixel Mountain created for my business was beyond expectations! I love the design, and attention to detail with the animations and function, and many of my own clients have given numerous compliments on the quality of the site and how easy it was to book in. The increase in business since the launch more than pays for the cost of the services.",
		name: "Michelle",
		org: "rootedinmotion.ca",
		project: "rooted-in-motion",
		image: localImg("images/blogs/rooted-in-motion-card", "", 900, 1200)
	},
	{
		quote:
			"Working with the team at Pixel Mountain has been a great experience, so happy with the results! They are professional, creative, and always deliver on time. I would highly recommend them!",
		name: "Chloe",
		org: "Multimedia Services",
		image: cloudinaryImg("DSC03363_nnsxju.jpg", "", 1000, 1250)
	},
	{
		quote:
			"Pixel Mountain does amazing work. They created a website that is super fast and functions well. I loved their creativity in adding more design elements than I had planned for. Their communication is great, so they are quite reliable too! As usual in development, they came across many problems but always fixed them very quickly, and I probably wasn't even aware of all the problems they fixed!",
		name: "Sean",
		org: "Creative Collaborator",
		// Iceland placeholder (c3): replace with a catalogue image
		image: cloudinaryImg("DSC03570_yvfj9x.jpg", "", 1000, 1250)
	}
];
