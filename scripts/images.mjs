// Makes the WebP files the site serves (npm run images). It reads the content modules to find every
// image made with localImg, and writes each width they ask for to static/assets/optimized from the
// original .jpg in static/assets. Files that exist are kept (pass --force to redo them all, e.g. after
// replacing an original), and files nothing uses any more are deleted.
import { mkdir, readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { createServer } from "vite";

const ASSETS = "static/assets";
const OUT = `${ASSETS}/optimized`;
const QUALITY = 75;
// The footer's line art: far smaller as an image than as the original 1.7MB SVGs
const ARTWORK = ["mountain-wireframe", "mountain-wireframe-light"];
const ARTWORK_WIDTHS = [1280, 1920, 2560];

const force = process.argv.includes("--force");
const exists = (file) =>
	stat(file).then(
		() => true,
		() => false
	);

const vite = await createServer({ server: { middlewareMode: true }, appType: "custom" });
const images = new Map();
function collect(value) {
	if (!value || typeof value !== "object") return;
	if (typeof value.srcset === "string" && value.src.startsWith("/assets/optimized/")) {
		images.set(value.src.replace(/-\d+\.webp$/, ""), value);
	}
	Object.values(value).forEach(collect);
}
try {
	for (const name of ["websites", "photos", "about"]) {
		collect({ ...(await vite.ssrLoadModule(`/src/lib/content/${name}.ts`)) });
	}
} finally {
	await vite.close();
}

const keep = new Set();
let made = 0;

async function write(pipeline, file, options) {
	keep.add(path.normalize(file));
	if (!force && (await exists(file))) return;
	await mkdir(path.dirname(file), { recursive: true });
	await pipeline()
		.webp({ effort: 6, ...options })
		.toFile(file);
	made++;
}

for (const [url, image] of images) {
	const source = `${ASSETS}${url.replace("/assets/optimized", "")}.jpg`;
	const { width, height } = await sharp(source).metadata();
	if (width !== image.width || height !== image.height) {
		throw new Error(`${source} is ${width}x${height}, not ${image.width}x${image.height}`);
	}
	for (const entry of image.srcset.split(", ")) {
		const [file, w] = entry.split(" ");
		await write(() => sharp(source).resize(parseInt(w)), `static${file}`, {
			quality: QUALITY,
			smartSubsample: true
		});
	}
}

for (const name of ARTWORK) {
	const source = `${ASSETS}/vectors/${name}.svg`;
	for (const w of ARTWORK_WIDTHS) {
		// Density scales the SVG up before it's drawn, so its lines stay sharp
		const draw = () => sharp(source, { density: (72 * w) / 765, unlimited: true }).resize(w);
		await write(draw, `${OUT}/vectors/${name}-${w}.webp`, { quality: 80 });
	}
}

let removed = 0;
for (const entry of await readdir(OUT, { recursive: true, withFileTypes: true })) {
	const file = path.join(entry.parentPath, entry.name);
	if (entry.isFile() && !keep.has(file)) {
		await rm(file);
		removed++;
	}
}
console.log(`${keep.size} images: ${made} made, ${removed} unused removed`);
