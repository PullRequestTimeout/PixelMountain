// Content model for the catalogue (see redesign/SPEC.md §11)

export type Img = {
	src: string;
	alt: string;
	width: number;
	height: number;
	srcset?: string;
	caption?: string;
};

export type Video = {
	video: string;
	poster?: Img;
	// Describes the video for screen readers
	label: string;
	// Has an audio track, so the player offers "Play with sound"
	sound?: boolean;
	caption?: string;
};

export type Media = Img | Video;

// A short silent loop of a site on a device, for the home mosaic
export type Clip = Video & { poster: Img };

export type MediaBlock =
	| { layout: "full"; item: Media }
	| { layout: "row"; items: Img[] }
	| { layout: "pair"; items: [Media, Media]; offsetSecond?: number }
	| { layout: "offset-end" | "offset-start"; item: Media }
	| { layout: "note"; heading: string; body?: string; list?: string[] };

export type WebsiteProject = {
	slug: string;
	title: string;
	client: string;
	year: string;
	sector: string;
	type: string;
	location: string;
	services: string[];
	liveUrl?: string;
	summary: string;
	intro: string;
	cover: Img;
	// Portrait (3:4) image for the Websites index preview; falls back to the cover
	preview?: Img;
	// How the project is shown on the Websites page: a bigger image, or the full width with its
	// client's testimonial. Leave out for the standard size
	spread?: "large" | "wide";
	// High-resolution image for the "wide" spread; falls back to the cover
	wideCover?: Img;
	blocks: MediaBlock[];
	// Shown in the home mosaic instead of the cover
	clips?: Clip[];
	testimonial?: { quote: string; name: string; org?: string };
	featuredOnHome?: boolean;
	order: number;
};

export type PhotoOffer = "events-weddings" | "websites";

export type PhotoItem = Img & {
	offer: PhotoOffer;
	title: string;
	year?: string;
	featuredOnHome?: boolean;
	// Position in the moving strip on the About page, which loops; leave out to keep it off the strip
	aboutStrip?: number;
};

export type InUse = { project: string; blurb: string; image: Img };

export const isVideo = (media: Media): media is Video => "video" in media;
