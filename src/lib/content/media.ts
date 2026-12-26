import type { Clip, Img } from "./types";

const CLOUDINARY = "https://res.cloudinary.com/dvdwz9dpc";
const WIDTHS = [320, 480, 640, 960, 1280, 1600, 1920];

// Image from static/assets, served as WebP at several widths. `path` is its place in static/assets,
// without the .jpg. The WebP files are made by `npm run images`, so run it after adding an image.
// Width and height are those of the original.
export function localImg(path: string, alt: string, width: number, height: number): Img {
	const url = (w: number) => `/assets/optimized/${path}-${w}.webp`;
	// Skips a width that's nearly the same as the original's
	const widths = [...WIDTHS.filter((w) => w < width * 0.9), width];
	return {
		src: url(widths.findLast((w) => w <= 1280) ?? width),
		srcset: widths.map((w) => `${url(w)} ${w}w`).join(", "),
		alt,
		width,
		height
	};
}

// Responsive image served through Cloudinary, sized by width
export function cloudinaryImg(id: string, alt: string, width: number, height: number): Img {
	const url = (w: number) => `${CLOUDINARY}/image/upload/f_auto/q_auto/c_scale,w_${w}/${id}`;
	return {
		src: url(1280),
		srcset: WIDTHS.map((w) => `${url(w)} ${w}w`).join(", "),
		alt,
		width,
		height
	};
}

const CLIP_SIZES = {
	// Case studies: phones fit the 4:5 slot, laptops the 3:2 and 16:9 ones
	tall: [1152, 1440],
	wide: [1440, 960],
	full: [1920, 1080],
	// Smaller files for the home mosaic
	tilePhone: [576, 720],
	tileLaptop: [960, 720]
};

// Silent 5-second loop rendered by the pixel-mountain-videos project; its poster is the first frame
export function clip(path: string, size: keyof typeof CLIP_SIZES, label: string): Clip {
	const [width, height] = CLIP_SIZES[size];
	const file = `videos/${path}${size.startsWith("tile") ? "-tile" : ""}`;
	return {
		video: `/assets/${file}.mp4`,
		label,
		poster: localImg(file, label, width, height)
	};
}

// 16:9 device mockup that opens a case study
export const mockup = (slug: string, alt: string): Img =>
	localImg(`images/blogs/${slug}-wide`, alt, 2400, 1350);
