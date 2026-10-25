import type { InUse, PhotoItem, PhotoOffer } from "./types";
import { cloudinaryImg } from "./media";

// Placeholder selection from the old /gallery until the client catalogue arrives.
// Titles, years and alt text all need confirming.
const gallery = (
	n: number,
	width: number,
	height: number,
	offer: PhotoOffer,
	title: string,
	alt: string,
	extra: Partial<PhotoItem> = {}
): PhotoItem => ({
	src: `/assets/images/gallery/${n}.jpg`,
	width,
	height,
	offer,
	title,
	alt,
	order: 0,
	...extra
});

const items: PhotoItem[] = [
	// 01 Weddings & events
	{
		...cloudinaryImg(
			"v1729124922/DSC05092-2_ceby2b.jpg",
			"Joe and Jana's elopement at Chemo Cabin above Rossland",
			1500,
			1000
		),
		offer: "events-weddings",
		title: "Joe & Jana",
		year: "2024",
		order: 0,
		featuredOnHome: true
	},
	gallery(
		7,
		1000,
		666,
		"events-weddings",
		"TreeHugger Hare Scramble",
		"Riders lined up at the start of an off-road motorcycle race",
		{ year: "2023", featuredOnHome: true }
	),
	gallery(
		17,
		1000,
		666,
		"events-weddings",
		"TreeHugger Hare Scramble",
		"Two dirt bike riders racing through the forest",
		{ year: "2023" }
	),
	{
		src: "/assets/images/blogs/joe-and-jana-wedding-card.jpg",
		alt: "Joe and Jana together in the mountains above Rossland",
		width: 563,
		height: 750,
		offer: "events-weddings",
		title: "Joe & Jana",
		year: "2024",
		order: 0
	},
	gallery(
		11,
		749,
		1000,
		"events-weddings",
		"TreeHugger Hare Scramble",
		"Dirt bike riders climbing a rocky forest trail",
		{ year: "2023" }
	),
	gallery(
		61,
		750,
		1000,
		"events-weddings",
		"Rail jam",
		"A snowboarder riding a rail in front of a crowd",
		{ featuredOnHome: true }
	),
	{
		...cloudinaryImg(
			"v1729125067/DSC05572_btk3bq.jpg",
			"Joe and Jana with family at their ceremony",
			1500,
			1000
		),
		offer: "events-weddings",
		title: "Joe & Jana",
		year: "2024",
		order: 0
	},
	gallery(
		68,
		750,
		1000,
		"events-weddings",
		"TreeHugger Hare Scramble",
		"A rider in blue powering a dirt bike out of a muddy corner",
		{ year: "2023", featuredOnHome: true }
	),
	{
		src: "/assets/images/blogs/treehugger-hare-scramble-hero.jpg",
		alt: "A rider racing at the TreeHugger Hare Scramble",
		width: 979,
		height: 652,
		offer: "events-weddings",
		title: "TreeHugger Hare Scramble",
		year: "2023",
		order: 0
	},
	{
		src: "/assets/images/blogs/joe-and-jana-wedding-hero.jpg",
		alt: "Joe and Jana's ceremony in the mountains above Rossland",
		width: 1200,
		height: 800,
		offer: "events-weddings",
		title: "Joe & Jana",
		year: "2024",
		order: 0
	},
	{
		src: "/assets/images/blogs/treehugger-hare-scramble-card.jpg",
		alt: "A dirt bike rider on the TreeHugger Hare Scramble course",
		width: 667,
		height: 889,
		offer: "events-weddings",
		title: "TreeHugger Hare Scramble",
		year: "2023",
		order: 0
	},

	// 02 Website photography
	gallery(
		24,
		658,
		1000,
		"websites",
		"Mountain biking",
		"A mountain biker in the air between forest trees",
		{ featuredOnHome: true }
	),
	gallery(53, 1000, 666, "websites", "Alpine lake", "A still alpine lake below snow-capped peaks", {
		featuredOnHome: true
	}),
	gallery(67, 1000, 750, "websites", "Powder skiing", "A skier in red spraying powder snow", {
		featuredOnHome: true
	}),
	gallery(
		31,
		750,
		1000,
		"websites",
		"Mountain biking",
		"A mountain biker jumping against a blue sky",
		{ featuredOnHome: true }
	),
	gallery(
		2,
		799,
		1000,
		"websites",
		"Autumn larches",
		"Golden larches on a ridge with mountains behind",
		{ featuredOnHome: true }
	),
	gallery(
		64,
		746,
		1000,
		"websites",
		"Snowboarding",
		"A snowboarder launching off a snow-covered tree",
		{ featuredOnHome: true }
	),
	gallery(
		62,
		1000,
		749,
		"websites",
		"Mountain railway",
		"A freight train winding below snowy peaks",
		{ featuredOnHome: true }
	),
	gallery(
		13,
		666,
		1000,
		"websites",
		"Mountain biking",
		"A mountain biker dropping into a forest trail"
	),
	gallery(55, 1000, 750, "websites", "Alpine meadow", "Mountains reflected in an alpine tarn"),
	gallery(74, 1000, 666, "websites", "Ski touring", "A skier carving through fresh snow", {
		featuredOnHome: true
	}),
	gallery(82, 799, 1000, "websites", "Fall colours", "An alpine lake surrounded by fall colours", {
		featuredOnHome: true
	}),
	{
		src: "/assets/images/rossland.jpg",
		alt: "Rossland from above",
		width: 1920,
		height: 1080,
		offer: "websites",
		title: "Rossland",
		order: 0,
		featuredOnHome: true
	},
	{
		src: "/assets/images/DSC09910.jpg",
		alt: "Jacob snowboarding",
		width: 1290,
		height: 1720,
		offer: "websites",
		title: "Snowboarding",
		order: 0
	},
	{
		src: "/assets/images/DSC02102.jpg",
		alt: "Old Glory mountain",
		width: 3576,
		height: 4768,
		offer: "websites",
		title: "Old Glory",
		order: 0
	},
	gallery(45, 800, 1000, "websites", "Alpine lake", "Snowy peaks above a turquoise lake"),
	gallery(81, 1000, 666, "websites", "Backcountry", "A snowboarder riding between snowy trees")
];

// Order follows the list above
export const photos: PhotoItem[] = items.map((item, i) => ({ ...item, order: i + 1 }));

export const photosFor = (offer: PhotoOffer) => photos.filter((p) => p.offer === offer);

export const inUse: InUse = {
	project: "bialkowski-gallery",
	blurb:
		"We photographed and filmed Morgan's work for her new gallery site, so every painting looks its best online.",
	image: {
		src: "/assets/images/blogs/bialkowski-gallery-card.jpg",
		alt: "Bialkowski Gallery on a phone",
		width: 899,
		height: 1200
	}
};
