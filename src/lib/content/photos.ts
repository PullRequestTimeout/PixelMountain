import type { Img, InUse, PhotoItem, PhotoOffer } from "./types";
import { cloudinaryImg, localImg } from "./media";

// A photo in static/assets/images/photos, named after its width. Portraits are 1280px wide and
// landscapes up to 2000px.
const local = (name: string, alt: string, width: number, height: number): Img =>
	localImg(`images/photos/${name}-${width}`, alt, width, height);

// Chosen by Jacob. The order sets the layout of the Photography page, where each offer's first photo
// is also its cover: one landscape across the full width, then two rows of two, and so on.
export const photos: PhotoItem[] = [
	// Weddings & events
	{
		...local(
			"kelly-alisa-recessional",
			"Kelly and Alisa walking back up the aisle as their guests applaud",
			2000,
			1396
		),
		offer: "events-weddings",
		title: "Kelly & Alisa Wedding",
		year: "2026",
		featuredOnHome: true,
		aboutStrip: 1
	},
	{
		...local(
			"kelly-alisa-veil",
			"The bride smiling in a mirror as her veil is put in place",
			1280,
			1848
		),
		offer: "events-weddings",
		title: "Kelly & Alisa Wedding",
		year: "2026",
		featuredOnHome: true
	},
	{
		...local(
			"kelly-alisa-portrait",
			"Kelly and Alisa embracing in the forest, her lace train spread across the ground",
			1280,
			1706
		),
		offer: "events-weddings",
		title: "Kelly & Alisa Wedding",
		year: "2026"
	},
	{
		...local(
			"kelly-alisa-ceremony",
			"Kelly and Alisa holding hands in front of their officiant",
			2000,
			1600
		),
		offer: "events-weddings",
		title: "Kelly & Alisa Wedding",
		year: "2026",
		featuredOnHome: true
	},
	{
		...local(
			"kelly-alisa-guests",
			"Kelly and Alisa standing still while guests blur past them",
			1280,
			1600
		),
		offer: "events-weddings",
		title: "Kelly & Alisa Wedding",
		year: "2026",
		featuredOnHome: true,
		aboutStrip: 8
	},
	{
		...local(
			"blizzard-festival-band",
			"A band playing to a full hall, seen from behind the drummer",
			2000,
			1333
		),
		offer: "events-weddings",
		title: "Blizzard Festival",
		year: "2026",
		featuredOnHome: true
	},
	{
		...local(
			"blizzard-festival-red-jacket",
			"A guitarist in a red jacket facing the crowd from the stage",
			1280,
			1707
		),
		offer: "events-weddings",
		title: "Blizzard Festival",
		year: "2026",
		featuredOnHome: true,
		aboutStrip: 7
	},
	{
		...local(
			"blizzard-festival-banjo",
			"A barefoot musician singing and playing the banjo",
			1280,
			1599
		),
		offer: "events-weddings",
		title: "Blizzard Festival",
		year: "2026"
	},
	{
		...local(
			"tiny-lights-duo",
			"A guitar and banjo duo playing to a clapping crowd in a sunlit room",
			2000,
			1468
		),
		offer: "events-weddings",
		title: "Tiny Lights",
		year: "2026",
		featuredOnHome: true,
		aboutStrip: 2
	},
	{
		...local("tiny-lights-fiddle", "A fiddle player singing into a microphone", 1280, 1600),
		offer: "events-weddings",
		title: "Tiny Lights",
		year: "2026",
		featuredOnHome: true
	},
	{
		...local(
			"joe-jana-cabin",
			"Joe and Jana on the steps of Chimo Cabin, with mountains behind",
			2000,
			1520
		),
		offer: "events-weddings",
		title: "Joe & Jana Wedding",
		year: "2024"
	},
	{
		...local(
			"joe-jana-kiss",
			"Joe and Jana kissing in the forest at sunset, with an autumn bouquet",
			1280,
			1706
		),
		offer: "events-weddings",
		title: "Joe & Jana Wedding",
		year: "2024",
		featuredOnHome: true
	},
	{
		...cloudinaryImg(
			"v1729125067/DSC05572_btk3bq.jpg",
			"Joe and Jana kicking up their boots on a forest trail",
			1500,
			2000
		),
		offer: "events-weddings",
		title: "Joe & Jana Wedding",
		year: "2024"
	},
	{
		...local("joe-jana-rings", "Joe and Jana exchanging rings", 1827, 1370),
		offer: "events-weddings",
		title: "Joe & Jana Wedding",
		year: "2024",
		featuredOnHome: true
	},
	{
		...local(
			"kelly-alisa-bridesmaids",
			"The bride laughing with her bridesmaids, all holding bouquets",
			2000,
			1155
		),
		offer: "events-weddings",
		title: "Kelly & Alisa Wedding",
		year: "2026"
	},
	{
		...local(
			"winter-carnival-crowd",
			"Crowds and tents around a snow jump in downtown Rossland",
			2000,
			1333
		),
		offer: "events-weddings",
		title: "Rossland Winter Carnival",
		year: "2026",
		featuredOnHome: true
	},
	{
		...local(
			"winter-carnival-rail",
			"A snowboarder sliding a rail in front of a church and a crowd",
			1280,
			1600
		),
		offer: "events-weddings",
		title: "Rossland Winter Carnival",
		year: "2026",
		featuredOnHome: true
	},
	{
		...localImg("images/gallery/61", "A snowboarder riding a rail in front of a crowd", 750, 1000),
		offer: "events-weddings",
		title: "Rossland Winter Carnival",
		year: "2025",
		featuredOnHome: true
	},
	{
		...local(
			"winter-carnival-skier",
			"A skier waiting to drop in to a jump lined with spectators",
			2000,
			1333
		),
		offer: "events-weddings",
		title: "Rossland Winter Carnival",
		year: "2026",
		featuredOnHome: true,
		aboutStrip: 12
	},
	{
		...local(
			"huckenberry-jam-jump",
			"A mountain biker in the air above a dirt jump, with forest behind",
			1280,
			1920
		),
		offer: "events-weddings",
		title: "Huckenberry Jam",
		year: "2022"
	},
	{
		...local("funduro-corner", "A mountain biker blurring past on a forest trail", 2000, 1333),
		offer: "events-weddings",
		title: "Christina Lake Funduro",
		year: "2026",
		featuredOnHome: true
	},
	{
		...local(
			"funduro-jump",
			"A mountain biker jumping off a wooden ramp in a dark forest",
			1280,
			1600
		),
		offer: "events-weddings",
		title: "Christina Lake Funduro",
		year: "2026",
		featuredOnHome: true,
		aboutStrip: 5
	},
	{
		...local(
			"funduro-trail",
			"A mountain biker riding down a leaf-covered forest trail",
			1280,
			1706
		),
		offer: "events-weddings",
		title: "Christina Lake Funduro",
		year: "2026"
	},
	{
		...localImg(
			"images/blogs/treehugger-hare-scramble-hero",
			"Dirt bike riders racing off the start line",
			979,
			652
		),
		offer: "events-weddings",
		title: "TreeHugger Hare Scramble",
		year: "2023"
	},
	{
		...localImg("images/gallery/11", "Dirt bike riders climbing a rocky forest trail", 749, 1000),
		offer: "events-weddings",
		title: "TreeHugger Hare Scramble",
		year: "2023"
	},
	{
		...local(
			"kelly-alisa-forest",
			"Kelly and Alisa in a patch of sunlight between tall trees",
			2000,
			1333
		),
		offer: "events-weddings",
		title: "Kelly & Alisa Wedding",
		year: "2026",
		featuredOnHome: true,
		aboutStrip: 6
	},
	{
		...local(
			"tiny-lights-stage",
			"Two musicians on a stage draped in fabric and lit in orange",
			1280,
			1600
		),
		offer: "events-weddings",
		title: "Tiny Lights",
		year: "2026",
		featuredOnHome: true,
		aboutStrip: 4
	},
	{
		...local(
			"tiny-lights-workshop",
			"Children making collages with an instructor at a festival workshop",
			1280,
			1706
		),
		offer: "events-weddings",
		title: "Tiny Lights",
		year: "2026",
		featuredOnHome: true
	},
	{
		...local(
			"tiny-lights-circle",
			"People sitting in a circle on cushions, listening to a speaker",
			2000,
			1333
		),
		offer: "events-weddings",
		title: "Tiny Lights",
		year: "2026"
	},
	{
		...local("tiny-lights-night", "A silhouetted crowd watching a brightly lit stage", 2000, 1500),
		offer: "events-weddings",
		title: "Tiny Lights",
		year: "2026",
		featuredOnHome: true,
		aboutStrip: 9
	},
	{
		...local(
			"blizzard-festival-bow",
			"A band posing on stage with the crowd behind them",
			2000,
			1333
		),
		offer: "events-weddings",
		title: "Blizzard Festival",
		year: "2026",
		featuredOnHome: true,
		aboutStrip: 11
	},
	{
		...localImg("images/gallery/17", "Two dirt bike riders racing through the forest", 1000, 666),
		offer: "events-weddings",
		title: "TreeHugger Hare Scramble",
		year: "2023"
	},
	{
		...localImg(
			"images/gallery/68",
			"A rider in blue powering a dirt bike around a corner",
			750,
			1000
		),
		offer: "events-weddings",
		title: "TreeHugger Hare Scramble",
		year: "2023",
		featuredOnHome: true
	},
	{
		...localImg(
			"images/blogs/treehugger-hare-scramble-card",
			"A dirt bike rider between dark tree trunks",
			667,
			889
		),
		offer: "events-weddings",
		title: "TreeHugger Hare Scramble",
		year: "2023"
	},
	{
		...local(
			"kelly-alisa-walk",
			"Kelly and Alisa walking away together through the forest",
			2000,
			1500
		),
		offer: "events-weddings",
		title: "Kelly & Alisa Wedding",
		year: "2026",
		featuredOnHome: true
	},
	{
		...local(
			"kelly-alisa-candles",
			"Kelly and Alisa at their candlelit table after dark",
			2000,
			1443
		),
		offer: "events-weddings",
		title: "Kelly & Alisa Wedding",
		year: "2026"
	},

	// Website photography
	{
		...local(
			"ophir-saunas-river",
			"A mobile sauna on a bend in the river, seen from above",
			2000,
			1500
		),
		offer: "websites",
		title: "Ophir Saunas",
		featuredOnHome: true,
		aboutStrip: 3
	},
	{
		...local("ophir-saunas-stove", "Water being ladled onto hot sauna stones", 1280, 1600),
		offer: "websites",
		title: "Ophir Saunas"
	},
	{
		...localImg("images/DSC09910", "Jacob snowboarding through powder", 1290, 1720),
		offer: "websites",
		title: "Red Mountain Resort"
	},
	{
		...local(
			"ophir-saunas-inside",
			"Three friends with drinks inside a sauna, with the river outside the door",
			2000,
			1333
		),
		offer: "websites",
		title: "Ophir Saunas",
		featuredOnHome: true,
		aboutStrip: 10
	},
	{
		...localImg(
			"images/gallery/64",
			"A snowboarder jumping past snow-covered trees under a blue sky",
			746,
			1000
		),
		offer: "websites",
		title: "Red Mountain Resort",
		featuredOnHome: true
	},
	{
		...local(
			"hard-knock-cafe-band",
			"A band playing to a full room at the Hard Knock Cafe",
			2000,
			1333
		),
		offer: "websites",
		title: "B&T's Hard Knock Cafe"
	},
	{
		...localImg("images/gallery/67", "A skier in red spraying powder snow", 1000, 750),
		offer: "websites",
		title: "Red Mountain Resort",
		featuredOnHome: true
	},
	{
		...localImg("images/gallery/74", "A skier carving through fresh snow", 1000, 666),
		offer: "websites",
		title: "Red Mountain Resort",
		featuredOnHome: true
	},
	{
		...local(
			"ophir-saunas-riverbank",
			"A wood-fired sauna and outdoor sofa on a riverbank",
			2000,
			1500
		),
		offer: "websites",
		title: "Ophir Saunas",
		featuredOnHome: true
	},
	{
		...local(
			"hard-knock-cafe-bar",
			"Staff serving customers at the Hard Knock Cafe bar",
			2000,
			1333
		),
		offer: "websites",
		title: "B&T's Hard Knock Cafe"
	}
];

export const photosFor = (offer: PhotoOffer) => photos.filter((p) => p.offer === offer);

export const inUse: InUse = {
	project: "bialkowski-gallery",
	blurb:
		"We photographed and filmed Morgan's work for her new gallery site, so every painting looks its best online.",
	image: localImg(
		"images/blogs/bialkowski-gallery-card",
		"Bialkowski Gallery on a phone",
		899,
		1200
	)
};
