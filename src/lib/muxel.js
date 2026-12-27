/**
 * Muxels on a 2D canvas: an ordered dither whose cells, at rest, become tiles, and whose even areas
 * fuse four by four into bigger and bigger tiles. Tiles always fill their place and differ by shade,
 * not by size, so the gap between two neighbours is the same everywhere.
 * The WebGL scenes do the same in dither-pass.js, with the constants exported here.
 * All lengths are in canvas pixels.
 */
import { bayer } from './dither'
import { watchAttention } from './rest'

export const LEVELS = 5
/** Blocks whose tone or colour spreads more than this never fuse. */
export const TOLERANCE = 0.2
/** Nor do areas fainter than this: they stay fine-grained and quiet. */
export const FAINTEST = 0.1
/** Corner radius of a tile: a share of its side, up to a number of cells. */
export const ROUNDING = 0.24
export const ROUNDEST = 0.8
/** How far a group of four pulls together while it fuses. */
export const SQUEEZE = 0.08

const TOP = 2 ** (LEVELS - 1)
const STEP = 0.17
const STAGGER = 0.3
/** Seconds from plain dither to the last muxel. */
const LONGEST = STAGGER + STEP * LEVELS

export const smooth = value => {
	const t = Math.min(1, Math.max(0, value))
	return t * t * (3 - 2 * t)
}
const mix = (a, b, t) => a + (b - a) * t
/** Opacity of a resting tile for its share of ink. */
const shadeOf = tone => Math.max(0, (tone - 0.05) / 0.95) ** 0.55

/** Sizes a canvas to its box at the screen's density. `cell` comes back in whole canvas pixels. */
export function fitCanvas(canvas, cell) {
	const ratio = Math.min(2, window.devicePixelRatio || 1)
	const width = Math.max(1, Math.round(canvas.clientWidth * ratio))
	const height = Math.max(1, Math.round(canvas.clientHeight * ratio))
	if (canvas.width !== width) canvas.width = width
	if (canvas.height !== height) canvas.height = height
	return { width, height, cell: Math.round(cell * ratio), gap: Math.max(1, Math.round(ratio)) }
}

/**
 * An empty field covering a box from `fitCanvas`. Each cell holds [tone, r, g, b], all 0–1.
 * A `solid` field shows its colours in full at rest; otherwise the tone sets the opacity.
 */
export function createField({ width, height, cell, gap }, solid = false) {
	const cover = size => Math.max(1, Math.ceil(size / cell / TOP)) * TOP
	const [cols, rows] = [cover(width), cover(height)]
	return { width, height, cols, rows, cell, gap, solid, data: new Float32Array(cols * rows * 4) }
}

function mergeCells(source, target, from, at) {
	let sum = 0
	let min = 1
	let max = 0
	for (const index of from) {
		sum += source.mean[index]
		min = Math.min(min, source.min[index])
		max = Math.max(max, source.max[index])
	}
	target.mean[at] = sum / 4
	target.min[at] = min
	target.max[at] = max
}

/** The same level at half the resolution, keeping the mean and the extremes of every 2×2 block. */
function halve(source) {
	const cols = source.cols / 2
	const rows = source.rows / 2
	const make = () => new Float32Array(cols * rows * 4)
	const target = { cols, rows, mean: make(), min: make(), max: make() }
	const from = [0, 0, 0, 0]
	for (let at = 0; at < cols * rows * 4; at++) {
		const x = (at >> 2) % cols
		const y = ((at >> 2) - x) / cols
		from[0] = (y * 2 * source.cols + x * 2) * 4 + (at & 3)
		from[1] = from[0] + 4
		from[2] = from[0] + source.cols * 4
		from[3] = from[2] + 4
		mergeCells(source, target, from, at)
	}
	return target
}

function isEven(level, at, solid) {
	if (!solid && level.min[at] < FAINTEST) return false
	for (let channel = 0; channel < 4; channel++) {
		if (level.max[at + channel] - level.min[at + channel] > TOLERANCE) return false
	}
	return true
}

/** Finds the tiles a field comes to rest as: `blocks` of 2^depth cells a side. */
export function planMuxels(field) {
	const { cols, rows, data, cell, solid, width, height } = field
	const levels = [{ cols, rows, mean: data, min: data, max: data }]
	while (levels.length < LEVELS) levels.push(halve(levels.at(-1)))
	const blocks = []
	const visit = (depth, x, y, delay) => {
		const size = cell * 2 ** depth
		if (x * size >= width || y * size >= height) return
		const level = levels[depth]
		if (depth === 0 || isEven(level, (y * level.cols + x) * 4, solid)) {
			blocks.push({ depth, x, y, delay })
			return
		}
		for (let child = 0; child < 4; child++) visit(depth - 1, x * 2 + (child & 1), y * 2 + (child >> 1), delay)
	}
	const top = levels.at(-1)
	for (let y = 0; y < top.rows; y++) {
		for (let x = 0; x < top.cols; x++) visit(LEVELS - 1, x, y, bayer(x * 3, y * 5) * STAGGER)
	}
	return { field, levels, blocks }
}

/** Colour of a resting tile, as [r, g, b, opacity]. */
function inkOf({ field, levels }, depth, x, y) {
	const level = levels[depth]
	const at = (y * level.cols + x) * 4
	const { mean } = level
	return [mean[at + 1], mean[at + 2], mean[at + 3], field.solid ? 1 : shadeOf(mean[at])]
}
const css = ([r, g, b, a]) =>
	`rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)} / ${a.toFixed(3)})`

const radiusOf = (side, cell) => Math.min(side * ROUNDING, cell * ROUNDEST)

/** A square with rounded corners. `radius` is a number, or one per corner. */
export function fillTile(context, x, y, side, radius) {
	if (side <= 0) return
	context.beginPath()
	context.roundRect(x, y, side, side, radius)
	context.fill()
}

/** Four tiles on their way (0–1) to becoming one: they pull together, and the gaps between them close. */
export function drawFusion(context, { x, y, size, gap, cell, way, styleOf }) {
	const pull = 1 - SQUEEZE * Math.sin(way * Math.PI)
	const whole = size - gap
	const side = mix(size / 2 - gap, whole / 2, way) * pull
	const outer = mix(radiusOf(size / 2 - gap, cell), radiusOf(whole, cell), way)
	const inner = radiusOf(size / 2 - gap, cell) * (1 - way)
	const stride = mix(size / 2, whole / 2, way) * pull
	const inset = (whole * (1 - pull)) / 2
	for (let corner = 0; corner < 4; corner++) {
		const [right, down] = [corner & 1, corner >> 1]
		context.fillStyle = styleOf(corner)
		// Corners in canvas order: top left, top right, bottom right, bottom left.
		const radii = [0, 1, 3, 2].map(index => (index === corner ? outer : inner))
		// A hair of overlap once they touch, so that no seam shows.
		const seam = way > 0.98 ? 0.5 : 0
		const [left, top] = [x + inset + right * stride, y + inset + down * stride]
		fillTile(context, left - right * seam, top - down * seam, side + seam, radii)
	}
}

/** Fills one resting tile, scaled around its centre. */
function drawBlock(context, plan, { depth, x, y }, scale = 1) {
	const { cell, gap } = plan.field
	const size = cell * 2 ** depth
	const side = (size - gap) * scale
	const inset = (size - gap - side) / 2
	context.fillStyle = css(inkOf(plan, depth, x, y))
	// Rounding thousands of shrinking specks costs a lot and shows nothing.
	if (depth === 0 && scale < 1) context.fillRect(x * size + inset, y * size + inset, side, side)
	else fillTile(context, x * size + inset, y * size + inset, side, radiusOf(size - gap, cell) * scale)
}

/** Writes one pixel per cell: its colour, as opaque as its place between dither (0) and resting tile (1). */
function paintCells(pixels, { cols, rows, data, solid }, wayOf) {
	for (let index = 0; index < cols * rows; index++) {
		const at = index * 4
		const x = index % cols
		const y = (index - x) / cols
		const way = wayOf(x, y)
		const shade = solid ? 1 : shadeOf(data[at])
		const on = data[at] > bayer(x, y) ? 1 : 0
		pixels[at] = data[at + 1] * 255
		pixels[at + 1] = data[at + 2] * 255
		pixels[at + 2] = data[at + 3] * 255
		pixels[at + 3] = way === null ? 0 : mix(on, shade, way) * 255
	}
}

/** Reusable sheet for single cells: colours are written one pixel per cell, enlarged, then cut into tiles. */
export function createCellSheet() {
	const small = document.createElement('canvas')
	const large = document.createElement('canvas')
	let image = null
	let holes = null
	const cutter = ({ cell, gap }) => {
		const stamp = document.createElement('canvas')
		stamp.width = cell
		stamp.height = cell
		const context = stamp.getContext('2d')
		fillTile(context, 0, 0, cell - gap, radiusOf(cell - gap, cell))
		return large.getContext('2d').createPattern(stamp, 'repeat')
	}
	return {
		/** Draws every cell for which `wayOf(x, y)` is not null: 0 is the plain dither, 1 the resting tile. */
		draw(context, field, wayOf) {
			const { cols, rows, cell, width, height } = field
			if (small.width !== cols || small.height !== rows || large.width !== width || large.height !== height) {
				Object.assign(small, { width: cols, height: rows })
				Object.assign(large, { width, height })
				image = null
				holes = null
			}
			const pen = small.getContext('2d')
			image ??= pen.createImageData(cols, rows)
			holes ??= cutter(field)
			paintCells(image.data, field, wayOf)
			pen.putImageData(image, 0, 0)
			const sheet = large.getContext('2d')
			sheet.globalCompositeOperation = 'copy'
			sheet.imageSmoothingEnabled = false
			sheet.drawImage(small, 0, 0, cols * cell, rows * cell)
			sheet.globalCompositeOperation = 'destination-in'
			sheet.fillStyle = holes
			sheet.fillRect(0, 0, width, height)
			context.drawImage(large, 0, 0)
		},
	}
}

/** How many levels a block has gone through `elapsed` seconds into the fusion: 1 is a tile per cell. */
const stageOf = (block, elapsed) => Math.min(block.depth + 1, Math.max(0, (elapsed - block.delay) / STEP))

/** A block somewhere between two levels: every group of four on its way to one tile. */
function drawGroups(context, plan, block, stage) {
	const { cell, gap } = plan.field
	const depth = Math.floor(stage)
	const way = smooth(stage - depth)
	const count = 2 ** (block.depth - depth)
	const size = cell * 2 ** depth
	for (let y = block.y * count; y < (block.y + 1) * count; y++) {
		for (let x = block.x * count; x < (block.x + 1) * count; x++) {
			const goal = inkOf(plan, depth, x, y)
			const styleOf = corner => {
				const own = inkOf(plan, depth - 1, x * 2 + (corner & 1), y * 2 + (corner >> 1))
				return css(own.map((value, index) => mix(value, goal[index], way)))
			}
			drawFusion(context, { x: x * size, y: y * size, size, gap, cell, way, styleOf })
		}
	}
}

/** Draws the picture `elapsed` seconds into its fusion: 0 is the plain dither, LONGEST the muxels. */
function paintFusion(context, plan, sheet, elapsed) {
	const { field, blocks } = plan
	const { cols, rows } = field
	const ways = new Float32Array(cols * rows).fill(-1)
	const merged = []
	for (const block of blocks) {
		const stage = stageOf(block, elapsed)
		if (stage > 1) {
			merged.push([block, stage])
			if (block.depth > 0) continue
		}
		const count = 2 ** block.depth
		for (let y = 0; y < count; y++) {
			const from = (block.y * count + y) * cols + block.x * count
			ways.fill(smooth(stage), from, from + count)
		}
	}
	sheet.draw(context, field, (x, y) => {
		const way = ways[y * cols + x]
		return way < 0 ? null : way
	})
	for (const [block, stage] of merged) {
		if (stage >= block.depth + 1) drawBlock(context, plan, block)
		else drawGroups(context, plan, block, stage)
	}
}

/** Calls `step(delta)` about thirty times a second, plenty for tiles, for as long as it returns true. */
function createLoop(step) {
	let frame = 0
	let last = 0
	const tick = now => {
		frame = 0
		if (now - last >= 28) {
			const delta = Math.min(0.05, (now - last) / 1000)
			last = now
			if (!step(delta)) return
		}
		frame = requestAnimationFrame(tick)
	}
	return {
		wake() {
			if (!frame) frame = requestAnimationFrame(tick)
		},
		stop: () => cancelAnimationFrame(frame),
	}
}

/**
 * A drawing that rests as muxels and turns back into live dither while someone looks at it.
 * `read(time)` returns its field; with `living`, time runs as long as it is awake.
 */
export function runMuxels(canvas, { read, paper, host, living = false, still = false }) {
	const context = canvas.getContext('2d')
	const sheet = createCellSheet()
	let [time, fused, speed, awake] = [0, LONGEST, 0, false]
	let field = read(0)
	let plan = planMuxels(field)
	const draw = () => {
		context.fillStyle = paper
		context.fillRect(0, 0, canvas.width, canvas.height)
		if (fused > 0) {
			plan ??= planMuxels(field)
			paintFusion(context, plan, sheet, fused)
		} else sheet.draw(context, field, () => 0)
	}
	draw()
	if (still) return () => undefined

	const loop = createLoop(delta => {
		if (awake && fused > 0) fused = Math.max(0, fused - delta * 3.4)
		else if (living && (awake || speed > 0)) {
			speed = Math.min(1, Math.max(0, speed + delta * (awake ? 2.4 : -2.4)))
			time += delta * smooth(speed)
			field = read(time)
			plan = null
		} else if (!awake) fused = Math.min(LONGEST, fused + delta * 1.3)
		draw()
		return awake ? living || fused > 0 : fused < LONGEST
	})
	const forget = watchAttention(canvas, host, looking => {
		awake = looking
		loop.wake()
	})
	return () => {
		forget()
		loop.stop()
	}
}

/** Width of the wave that opens or closes a picture, and seconds it takes to cross it. */
const WAVE = 0.35
const CROSSING = 0.6

/**
 * Muxels lying over a picture. They first grow into place, then shrink away from the pointer to
 * show what is underneath, and grow back when it leaves. The canvas is clear where they are open.
 */
export function runCover(canvas, { field, paper, host, still = false }) {
	const context = canvas.getContext('2d')
	const plan = planMuxels(field)
	const { cell, width, height } = field
	const reach = Math.hypot(width, height)
	const centres = plan.blocks.map(({ depth, x, y }) => [(x + 0.5) * cell * 2 ** depth, (y + 0.5) * cell * 2 ** depth])
	const grain = plan.blocks.map(({ x, y }) => bayer(x, y) * 0.12)
	const shown = new Float32Array(plan.blocks.length)
	let origin = [width / 2, height]
	let [front, looking, arriving] = [1 + WAVE + 0.12, false, true]

	/** How far each tile is hidden (0–1), from the distance the wave has covered. Redraws what changed. */
	const draw = () => {
		for (let index = 0; index < plan.blocks.length; index++) {
			const [x, y] = centres[index]
			const distance = Math.hypot(x - origin[0], y - origin[1]) / reach + grain[index]
			const scale = 1 - smooth((front - distance) / WAVE)
			if (scale === shown[index]) continue
			shown[index] = scale
			const block = plan.blocks[index]
			const size = cell * 2 ** block.depth
			const bare = !arriving && scale < 1
			if (bare) context.clearRect(block.x * size, block.y * size, size, size)
			else {
				context.fillStyle = paper
				context.fillRect(block.x * size, block.y * size, size, size)
			}
			drawBlock(context, plan, block, scale)
		}
	}
	const [closed, open] = [0, 1 + WAVE + 0.12]
	context.fillStyle = paper
	context.fillRect(0, 0, width, height)
	if (still) {
		front = closed
		draw()
	}
	const loop = createLoop(delta => {
		const goal = looking && !arriving ? open : closed
		const step = still ? open : (delta * open) / CROSSING
		front = front < goal ? Math.min(goal, front + step) : Math.max(goal, front - step)
		draw()
		if (front !== goal) return true
		if (!arriving) return false
		arriving = false
		return looking
	})
	let forget = null
	const entrance = new IntersectionObserver(
		([entry]) => {
			if (!entry.isIntersecting) return
			entrance.disconnect()
			if (still) arriving = false
			loop.wake()
			forget = watchAttention(canvas, host, (isLooking, point) => {
				looking = isLooking
				// A wave under way keeps its centre: moving it would make tiles jump.
				if (point && !arriving && (front === closed || front === open)) {
					const box = canvas.getBoundingClientRect()
					const across = Math.min(1, Math.max(0, (point.x - box.left) / box.width))
					const down = Math.min(1, Math.max(0, (point.y - box.top) / box.height))
					origin = [across * width, down * height]
				}
				loop.wake()
			})
		},
		{ threshold: 0.12 }
	)
	entrance.observe(canvas)
	return () => {
		entrance.disconnect()
		forget?.()
		loop.stop()
	}
}
