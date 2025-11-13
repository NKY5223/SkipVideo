/** 
 * @typedef {import("../SkapEdit/src/savefile/skap.ts").SkapFile.Map} SkapMap
 * @typedef {SkapMap["maps"][number]["objects"][number] & { type: "block" }} SkapBlock
 * @typedef {[number, number, number, number]} Color
 */
/**
 * @param {SkapMap} map
 * @param {string} password
 */
const postMap = (map, password) => password.length === 8 && fetch("https://skip.nightly.pw:6661/editorsync", {
	method: "POST",
	body: JSON.stringify({ map, password })
});
const similarEnough = (color1, color2) => {
	const [r1, g1, b1, a1] = color1;
	const [r2, g2, b2, a2] = color2;
	return Math.hypot(r1 - r2, g1 - g2, b1 - b2, a1 - a2) < mergeThreshold;
}
const mixf = (a, b, t) => a + (b - a) * t;
const mixColor = (color1, color2, mix) => {
	const [r1, g1, b1, a1] = color1;
	const [r2, g2, b2, a2] = color2;
	return [
		mixf(r1, r2, mix),
		mixf(g1, g2, mix),
		mixf(b1, b2, mix),
		mixf(a1, a2, mix),
	];
}
/** @param {Color} */
const str = ([r, g, b, a]) => `#` + [r, g, b, a].map(n => n.toString(16).padStart(2, "0")).join("");

const label = document.createElement("label");
const input = document.createElement("input");
input.type = "text";
label.append("editorsync key:", input);

const video = document.createElement("video");
// // 480 x 360
// video.src = "./videos/badapple.mp4";
// // 1440 x 1080
// video.src = "./videos/rickroll.mp4";
// 1920 x 1080
video.src = "./videos/lagtrain.mp4";
// ^ this is where the video is. put videos in a videos folder next to index.html.

video.controls = true;
video.muted = true;

// This is how close colors have to be together in order to merge into 1 block
// (in rgba euclidean space)
const mergeThreshold = 5;

const output = document.createElement("output");

document.body.append(label, video, output);

// const height = 3 * 20;
// const height = 3 * 10;
const height = 3 * 15;
// ^ height determines how many pixels make up the height of the video.

video.addEventListener("loadeddata", () => {
	const { videoWidth, videoHeight } = video;
	if (videoHeight % height !== 0) {
		console.warn("height not divisor of video height");
	}
	const width = Math.round(videoWidth / videoHeight * height);
	if (videoWidth % width !== 0) {
		console.warn("width not divisor of video width");
	}

	video.width = 480;
	video.height = video.width * height / width;

	const canvas = document.createElement("canvas");
	const ctx = canvas.getContext("2d", {
		willReadFrequently: true,
	});
	if (!ctx) throw new Error("no context");
	document.body.append(canvas);

	canvas.width = width;
	canvas.height = height;
	canvas.style.width = `${video.width}px`;
	canvas.style.height = `${video.height}px`;

	let log = true;
	setInterval(() => {
		ctx.drawImage(video, 0, 0, width, height);
		const { data } = ctx.getImageData(0, 0, width, height);
		/**
		 * @typedef {{ height: number; position: [number, number]; color: Color; }} BlockData
		 */
		/** @type {BlockData[][]} */
		const columns = [];
		for (let column = 0; column < width; column++) {
			/** @type {BlockData[]} */
			const blocks = [];
			columns.push(blocks);
			for (let row = 0; row < height; row++) {
				const index = 4 * (column + row * width);
				const color = data.slice(index, index + 4);
				const block = blocks.at(-1);
				if (!block || !similarEnough(block.color, color)) {
					blocks.push({
						height: 1,
						position: [column, row],
						color,
					});
				} else {
					block.height++;
					block.color = mixColor(block.color, color, 1 / block.height);
				}
			}
		}
		const pixelSize = 100 / width;
		const pixelBuffer = 0.5;
		const blocks = columns.flatMap((blocks, column) =>
			blocks.map((block, row) => /** @type {SkapBlock} */({
				type: "block",
				position: [pixelSize * block.position[0], pixelSize * block.position[1]],
				size: [pixelSize + pixelBuffer, pixelSize * block.height + 0.25],
				color: block.color.slice(0, 3),
				opacity: block.color[3] / 0xff,
				collide: false,
				layer: 1,
			}))
		);
		// if (log) console.log(columns);
		output.value = blocks.length;
		log = false;

		postMap({
			settings: {
				name: "test",
				creator: "nky",
				version: null,
				spawnArea: "Home",
				spawnPosition: [0, 0],
			},
			maps: [
				{
					name: "Home",
					size: [100, 100],
					objects: [
						{
							type: "text",
							position: [50, 105],
							text: `Time: ${video.currentTime}`,
						},
						...blocks,
					].slice(0, 800)
				}
			]
		}, input.value);
	}, 1000);
});
