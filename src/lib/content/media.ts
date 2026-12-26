import type { Clip, Img } from "./types";

const CLOUDINARY = "https://res.cloudinary.com/dvdwz9dpc";
const WIDTHS = [640, 960, 1280, 1920];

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
	const file = `/assets/videos/${path}${size.startsWith("tile") ? "-tile" : ""}`;
	return { video: `${file}.mp4`, label, poster: { src: `${file}.jpg`, alt: label, width, height } };
}

// 16:9 device mockup that opens a case study
export const mockup = (slug: string, alt: string): Img => {
	const file = `/assets/images/blogs/${slug}-wide`;
	return {
		src: `${file}.jpg`,
		srcset: `${file}-1200.jpg 1200w, ${file}.jpg 2400w`,
		alt,
		width: 2400,
		height: 1350
	};
};
