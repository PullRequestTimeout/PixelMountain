import { cloudinaryImg } from "./media";

// Copy carried over from the previous site; the services copy is shortened and shared with /websites

export const services = [
	{
		title: "End to End Website Creation",
		body: "We design and build a site tailored to your business, from concept to launch, with no technical input needed from you.",
		image: "/assets/images/blogs/bialkowski-gallery-card.jpg"
	},
	{
		title: "Ongoing Management",
		body: "Once you’re live, we look after updates, security and speed, so you can focus on running your business.",
		image: "/assets/images/blogs/hard-knock-cafe-card.jpg"
	},
	{
		title: "Multimedia Services",
		body: "Wedding and event photography, plus photo, video and graphics for your website, social media and promotion.",
		image: "/assets/images/gallery/24.jpg"
	}
];

export const values = [
	{
		title: "Quality",
		body: "Every site and shoot is crafted with care, down to the smallest detail."
	},
	{
		title: "Ongoing support",
		body: "We stay on after launch, with the support and updates that keep your project running well."
	},
	{
		title: "In-house",
		body: "Design, development and photography under one roof, for a result that fits together."
	},
	{
		title: "Client first",
		body: "We listen first, then shape the work around your business and your goals."
	}
];

export const testimonials = [
	{
		quote:
			"The website Pixel Mountain created for my business was beyond expectations! I love the design, and attention to detail with the animations and function, and many of my own clients have given numerous compliments on the quality of the site and how easy it was to book in. The increase in business since the launch more than pays for the cost of the services.",
		name: "Michelle",
		org: "rootedinmotion.ca",
		image: cloudinaryImg("DSC08900_djk0pr.jpg", "", 1000, 1250)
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
