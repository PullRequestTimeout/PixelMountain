import type { Img } from "./types";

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

export const cloudinaryVideo = (id: string) => `${CLOUDINARY}/video/upload/f_auto/q_auto/${id}`;
