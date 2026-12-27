'use client'

import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { BAYER_8, readStageTokens } from '@/lib/dither'
import { FAINTEST, LEVELS, ROUNDEST, ROUNDING, SQUEEZE, TOLERANCE } from '@/lib/muxel'
import { createTempo } from '@/lib/rest'

/** Seconds a cell must hold its tone to count as still. */
const CALM = '0.12'

const LEVEL_LIST = Array.from({ length: LEVELS - 1 }, (_, index) => index + 1)

const vertex = /* glsl */ `
void main() {
	gl_Position = vec4(position.xy, 0.0, 1.0);
}`

// How it works. Moving, the scene is an ordered dither (Bayer 8×8): one cell, one dot. Each cell also
// remembers since when its tone has not changed. Once the scene rests, still cells turn into tiles
// that fill their place and carry the tone as a shade; then even groups of four fuse into one, up to
// 16 cells wide: a muxel. The gap between tiles never changes. The first move undoes it all.

// Step 1: the scene and the atmosphere (fog, horizon arc) as one ink and one tone per cell.
const cellsFragment = /* glsl */ `
precision highp float;
uniform sampler2D tScene;
uniform vec2 uRes;
uniform float uCell;
uniform vec3 uInk;
uniform vec3 uInk2;
uniform vec3 uPaper;
uniform float uTime;
uniform float uGain;
uniform float uArc;
uniform float uArcY;
uniform float uFog;
uniform float uFloor;
uniform float uTint;
uniform float uDark;
uniform bool uHasAir;
uniform float uAside;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
	float v = 0.0, a = 0.5;
	for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
	return v;
}

void main() {
	vec2 uv = gl_FragCoord.xy * uCell / uRes;
	float aspect = uRes.x / uRes.y;
	vec2 q = vec2((uv.x - 0.5) * aspect, uv.y);

	vec4 scene = texture2D(tScene, uv);
	// On a dark surface bright areas carry the dots; on paper it is the dark areas.
	// uFloor keeps the faintest parts of a model readable as sparse dots instead of vanishing.
	float tone = min(dot(scene.rgb, vec3(0.299, 0.587, 0.114)), 1.0);
	float lum = mix(scene.a * (1.0 - tone), tone, uDark) * uGain + uFloor * scene.a;

	float radius = 2.4 * max(aspect, 0.75);
	float d = length(q - vec2(0.0, uArcY + 0.16 + 0.1 * uArc - radius));
	float arc = smoothstep(radius + 0.09, radius, d) * smoothstep(radius - 0.42, radius, d);
	arc *= (0.72 + 0.28 * noise(vec2(q.x * 3.0 + uTime * 0.12, uTime * 0.2))) * uArc;

	float fog = smoothstep(0.42, 0.92, fbm(q * 1.5 + vec2(uTime * 0.03, -uTime * 0.02))) * uFog * 0.5;
	// uAside keeps the haze to the right, away from text set on the left.
	fog *= mix(1.0, smoothstep(-0.45, 0.45, q.x), uAside);
	if (!uHasAir) { arc = 0.0; fog = 0.0; }

	float value = clamp(lum + arc * 0.92 + fog, 0.0, 1.0);

	vec3 ink = mix(uInk, uInk2, clamp(arc * 0.75 + fog * 1.6, 0.0, 0.85));
	// uTint lets a model keep a trace of its own palette instead of the single ink.
	vec3 own = scene.rgb / max(max(scene.r, max(scene.g, scene.b)), 0.001);
	ink = mix(ink, mix(own * 0.5, mix(own, vec3(1.0), 0.25), uDark), uTint * scene.a);
	gl_FragColor = vec4(ink, value);
}`

// Step 2: the memory of every cell: the tone it settled on, and for how many seconds it has held it.
const stillFragment = /* glsl */ `
precision highp float;
out vec4 outColor;
uniform sampler2D tMean;
uniform sampler2D tStill;
uniform float uDelta;
void main() {
	ivec2 at = ivec2(gl_FragCoord.xy);
	float tone = texelFetch(tMean, at, 0).a;
	vec2 memory = texelFetch(tStill, at, 0).xy;
	memory = abs(tone - memory.x) > 0.03 ? vec2(tone, 0.0) : vec2(memory.x, min(memory.y + uDelta, 60.0));
	outColor = vec4(memory, 0.0, 1.0);
}`

// Step 3, once per level: halve the grid, keeping the mean, the extremes, and whether all is still.
const reduceFragment = /* glsl */ `
precision highp float;
layout(location = 0) out vec4 outMean;
layout(location = 1) out vec4 outFacts;
uniform sampler2D tMean;
uniform sampler2D tFacts;
uniform bool uFirst;
void main() {
	ivec2 at = ivec2(gl_FragCoord.xy) * 2;
	vec4 mean = vec4(0.0);
	vec3 facts = vec3(1.0, 0.0, 1.0);
	for (int i = 0; i < 4; i++) {
		ivec2 p = at + ivec2(i & 1, i >> 1);
		vec4 child = texelFetch(tMean, p, 0);
		vec3 known = texelFetch(tFacts, p, 0).xyz;
		if (uFirst) known = vec3(child.a, child.a, step(${CALM}, known.y));
		mean += child;
		facts = vec3(min(facts.x, known.x), max(facts.y, known.y), min(facts.z, known.z));
	}
	outMean = mean * 0.25;
	outFacts = vec4(facts, 1.0);
}`

// Step 4, once per level: how far each block is into its change (0–1). Level 0 turns a dot into a
// tile, the next ones fuse four tiles. A block only starts once its four quarters are done, and they
// only let go once it has: the levels never overlap.
const fuseFragment = /* glsl */ `
precision highp float;
out vec4 outColor;
uniform sampler2D tFacts;
uniform sampler2D tOwn;
uniform sampler2D tBelow;
uniform sampler2D tAbove;
uniform bool uLowest;
uniform bool uHighest;
uniform bool uAtRest;
uniform float uLevel;
uniform float uDelta;
void main() {
	ivec2 at = ivec2(gl_FragCoord.xy);
	vec3 facts = texelFetch(tFacts, at, 0).xyz;
	if (uLowest) facts = vec3(0.5, 0.5, step(${CALM}, facts.y));
	float below = 1.0;
	if (!uLowest) for (int i = 0; i < 4; i++) below = min(below, texelFetch(tBelow, at * 2 + ivec2(i & 1, i >> 1), 0).x);
	float above = uHighest ? 0.0 : texelFetch(tAbove, at / 2, 0).x;
	bool ready = uAtRest && facts.z > 0.5 && facts.y - facts.x < ${TOLERANCE.toFixed(3)} && facts.x > ${FAINTEST.toFixed(3)} && below >= 1.0;
	// Neighbouring zones do not all go at the same pace, so the change spreads instead of ticking.
	vec2 zone = floor(gl_FragCoord.xy * exp2(uLevel) / ${2 ** (LEVELS - 1)}.0);
	float pace = 5.0 + 4.0 * fract(sin(dot(zone, vec2(127.1, 311.7))) * 43758.5453);
	float fused = texelFetch(tOwn, at, 0).x;
	if (ready) fused += uDelta * pace;
	else if (above <= 0.0) fused -= uDelta * 14.0;
	outColor = vec4(clamp(fused, 0.0, 1.0), 0.0, 0.0, 1.0);
}`

const upTo = write => LEVEL_LIST.toReversed().map(write).join('\n')

// Step 5: draw the tiles, and the dithered wipe between surfaces.
const dotsFragment = /* glsl */ `
precision highp float;
out vec4 outColor;
uniform sampler2D tThreshold;
uniform sampler2D tMean0;
uniform sampler2D tFused0;
${upTo(level => `uniform sampler2D tMean${level};\nuniform sampler2D tFused${level};`)}
uniform vec2 uRes;
uniform float uCell;
uniform float uGap;
uniform vec3 uPaper;
uniform float uWipe;
uniform sampler2D tAir;
uniform bool uBackdrop;

// Premultiplied.
vec4 ink = vec4(0.0);

float thresholdAt(ivec2 cell) {
	return (texelFetch(tThreshold, cell & 7, 0).r * 255.0 + 0.5) / 64.0;
}
/** Colour of a resting tile: it always fills its place, so the shade alone carries the tone. */
vec4 shaded(vec4 mean) {
	return vec4(mean.rgb, pow(max(0.0, (mean.a - 0.05) / 0.95), 0.55));
}
float radiusOf(float side) { return min(side * ${ROUNDING.toFixed(3)}, uCell * ${ROUNDEST.toFixed(3)}); }
/** Adds a rounded square. outward is the corner that keeps radius; the others take inner. */
void tile(vec2 low, float side, float radius, float inner, vec2 outward, vec4 color) {
	if (side <= 0.0) return;
	vec2 away = gl_FragCoord.xy - low - side * 0.5;
	vec2 facing = away * outward;
	float r = facing.x > 0.0 && facing.y > 0.0 ? radius : inner;
	vec2 past = abs(away) - side * 0.5 + r;
	float distance = length(max(past, 0.0)) + min(max(past.x, past.y), 0.0) - r;
	color.a *= clamp(0.5 - distance, 0.0, 1.0);
	ink += vec4(color.rgb * color.a, color.a) * (1.0 - ink.a);
}
/** Draws the block of this level under the fragment if it has begun to fuse. */
bool fusedAt(sampler2D tOwn, sampler2D tQuarters, sampler2D tFused, float level) {
	float size = uCell * exp2(level);
	ivec2 block = ivec2(gl_FragCoord.xy / size);
	float fused = texelFetch(tFused, block, 0).x;
	if (fused <= 0.0) return false;
	vec4 own = shaded(texelFetch(tOwn, block, 0));
	vec2 low = vec2(block) * size;
	float whole = size - uGap;
	if (fused >= 1.0) {
		tile(low, whole, radiusOf(whole), radiusOf(whole), vec2(1.0), own);
		return true;
	}
	float way = fused * fused * (3.0 - 2.0 * fused);
	float pull = 1.0 - ${SQUEEZE.toFixed(3)} * sin(way * 3.14159);
	float part = size * 0.5 - uGap;
	float side = mix(part, whole * 0.5, way) * pull;
	float stride = mix(size * 0.5, whole * 0.5, way) * pull;
	for (int i = 0; i < 4; i++) {
		ivec2 corner = ivec2(i & 1, i >> 1);
		vec4 quarter = shaded(texelFetch(tQuarters, block * 2 + corner, 0));
		tile(
			low + whole * (1.0 - pull) * 0.5 + vec2(corner) * stride,
			side,
			mix(radiusOf(part), radiusOf(whole), way),
			radiusOf(part) * (1.0 - way),
			vec2(corner) * 2.0 - 1.0,
			mix(quarter, own, way)
		);
	}
	return true;
}

void main() {
	ivec2 cell = ivec2(gl_FragCoord.xy / uCell);
	bool fused = false;
${upTo(level => `	if (!fused) fused = fusedAt(tMean${level}, tMean${level - 1}, tFused${level}, ${level}.0);`)}
	if (!fused) {
		vec4 mean = texelFetch(tMean0, cell, 0);
		vec4 rest = shaded(mean);
		float way = smoothstep(0.0, 1.0, texelFetch(tFused0, cell, 0).x);
		// A lit dot only changes shade; an unlit one grows into its place.
		bool lit = mean.a > thresholdAt(cell);
		float whole = uCell - uGap;
		float side = lit ? whole : whole * way;
		vec2 low = vec2(cell) * uCell + (whole - side) * 0.5;
		tile(low, side, radiusOf(side), radiusOf(side), vec2(1.0), vec4(rest.rgb, lit ? mix(1.0, rest.a, way) : rest.a));
	}
	// The backdrop never settles: always plain dither, wherever the model leaves room.
	if (uBackdrop && texelFetch(tMean0, cell, 0).a < 0.05) {
		vec4 air = texelFetch(tAir, cell, 0);
		float side = air.a > thresholdAt(cell) ? uCell - uGap : 0.0;
		tile(vec2(cell) * uCell, side, radiusOf(side), radiusOf(side), vec2(1.0), vec4(air.rgb, 1.0));
	}
	float front = (float(cell.y) + 0.5) * uCell / uRes.y * 0.55 + thresholdAt(cell) * 0.45;
	outColor = mix(ink, vec4(uPaper, 1.0), step(front, uWipe * 1.06 - 0.03));
}`

const passMaterial = (fragmentShader, uniforms, options) =>
	new THREE.ShaderMaterial({
		vertexShader: vertex,
		fragmentShader,
		transparent: true,
		depthTest: false,
		depthWrite: false,
		blending: THREE.NoBlending,
		uniforms,
		...options,
	})

const gridTarget = options =>
	new THREE.WebGLRenderTarget(16, 16, {
		minFilter: THREE.NearestFilter,
		magFilter: THREE.NearestFilter,
		depthBuffer: false,
		...options,
	})
/** Two targets taking turns: one holds the last frame's state while the other receives the new one. */
const memoryTarget = () => {
	const make = () => gridTarget({ type: THREE.HalfFloatType })
	return { now: make(), next: make() }
}
const swap = memory => {
	const { now, next } = memory
	memory.now = next
	memory.next = now
}

function sceneUniforms(sceneTarget) {
	const threshold = new THREE.DataTexture(Uint8Array.from(BAYER_8.flat()), 8, 8, THREE.RedFormat)
	threshold.unpackAlignment = 1
	threshold.needsUpdate = true
	return {
		tScene: { value: sceneTarget.texture },
		tThreshold: { value: threshold },
		uRes: { value: new THREE.Vector2(1, 1) },
		uCell: { value: 4 },
		uGap: { value: 1 },
		uInk: { value: new THREE.Vector3(1, 0.5, 0.75) },
		uInk2: { value: new THREE.Vector3(0.58, 0.77, 0.99) },
		uPaper: { value: new THREE.Vector3(1, 1, 1) },
		uTime: { value: 0 },
		uGain: { value: 1 },
		uArc: { value: 0 },
		uArcY: { value: 0 },
		uFog: { value: 0 },
		uWipe: { value: 0 },
		uFloor: { value: 0 },
		uTint: { value: 0 },
		uDark: { value: 1 },
		uHasAir: { value: true },
		uAside: { value: 0 },
		uBackdrop: { value: false },
		tAir: { value: null },
	}
}

// Enough long rounds to go from nothing to fully fused within a single frame.
const AT_ONCE = Array.from({ length: LEVELS + 3 }, () => 10)

/** Everything the passes own: grids, memories and materials. */
function createPipeline() {
	const sceneTarget = gridTarget({ depthBuffer: true })
	const cells = gridTarget()
	// The living backdrop, when a scene has one: its own small render, then its cells.
	const airTarget = gridTarget()
	const airCells = gridTarget()
	const still = memoryTarget()
	// Index 0 is unused so that a level reads as its own number.
	const halves = [null, ...LEVEL_LIST.map(() => gridTarget({ count: 2 }))]
	const fusions = [0, ...LEVEL_LIST].map(memoryTarget)
	const memories = [still, ...fusions]
	const uniforms = sceneUniforms(sceneTarget)
	uniforms.tMean0 = { value: cells.texture }
	uniforms.tAir.value = airCells.texture
	uniforms.tFused0 = { value: null }
	for (const level of LEVEL_LIST) {
		uniforms[`tMean${level}`] = { value: halves[level].textures[0] }
		uniforms[`tFused${level}`] = { value: null }
	}
	const slots = names => Object.fromEntries(names.map(name => [name, { value: null }]))
	const glsl3 = { glslVersion: THREE.GLSL3 }
	const materials = {
		cells: passMaterial(cellsFragment, uniforms),
		still: passMaterial(stillFragment, slots(['tMean', 'tStill', 'uDelta']), glsl3),
		reduce: passMaterial(reduceFragment, slots(['tMean', 'tFacts', 'uFirst']), glsl3),
		fuse: passMaterial(
			fuseFragment,
			slots(['tFacts', 'tOwn', 'tBelow', 'tAbove', 'uLowest', 'uHighest', 'uAtRest', 'uLevel', 'uDelta']),
			glsl3
		),
		dots: passMaterial(dotsFragment, uniforms, glsl3),
	}
	const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), materials.cells)
	quad.frustumCulled = false
	const scene = new THREE.Scene()
	scene.add(quad)
	const camera = new THREE.Camera()
	const draw = (gl, material, target, values = {}) => {
		for (const [name, value] of Object.entries(values)) material.uniforms[name].value = value
		quad.material = material
		gl.setRenderTarget(target)
		gl.clear()
		gl.render(scene, camera)
	}
	const measure = (gl, delta) => {
		draw(gl, materials.still, still.next, { tMean: cells.texture, tStill: still.now.texture, uDelta: delta })
		swap(still)
		for (const level of LEVEL_LIST) {
			const first = level === 1
			draw(gl, materials.reduce, halves[level], {
				tMean: first ? cells.texture : halves[level - 1].textures[0],
				tFacts: first ? still.now.texture : halves[level - 1].textures[1],
				uFirst: first,
			})
		}
	}
	const fuse = (gl, delta, atRest) => {
		for (let level = 0; level < LEVELS; level++) {
			const [lowest, highest] = [level === 0, level === LEVELS - 1]
			const own = fusions[level].now.texture
			draw(gl, materials.fuse, fusions[level].next, {
				tFacts: lowest ? still.now.texture : halves[level].textures[1],
				tOwn: own,
				tBelow: lowest ? own : fusions[level - 1].now.texture,
				tAbove: highest ? own : fusions[level + 1].now.texture,
				uLowest: lowest,
				uHighest: highest,
				uAtRest: atRest,
				uLevel: level,
				uDelta: delta,
			})
		}
		// Only now: every level must have read its neighbours as they were on the previous frame.
		for (const memory of fusions) swap(memory)
	}
	/** Turns the renders into cells. With a backdrop, the model and what moves behind it stay apart. */
	const sample = gl => {
		const layered = uniforms.uBackdrop.value
		if (layered) draw(gl, materials.cells, airCells, { tScene: airTarget.texture, uHasAir: true })
		draw(gl, materials.cells, cells, { tScene: sceneTarget.texture, uHasAir: !layered })
	}
	let blank = true
	const forgetAll = gl => {
		for (const target of memories.flatMap(({ now, next }) => [now, next])) {
			gl.setRenderTarget(target)
			gl.clear()
		}
		blank = false
	}
	return {
		uniforms,
		sceneTarget,
		airTarget,
		resize(width, height, cell, gap) {
			const top = 2 ** (LEVELS - 1)
			const cols = Math.ceil(width / cell / top) * top
			const rows = Math.ceil(height / cell / top) * top
			for (const target of [sceneTarget, airTarget]) target.setSize(Math.ceil(width / cell), Math.ceil(height / cell))
			for (const target of [cells, airCells]) target.setSize(cols, rows)
			for (const memory of [still, fusions[0]]) {
				memory.now.setSize(cols, rows)
				memory.next.setSize(cols, rows)
			}
			for (const level of LEVEL_LIST) {
				for (const target of [halves[level], fusions[level].now, fusions[level].next]) {
					target.setSize(cols / 2 ** level, rows / 2 ** level)
				}
			}
			uniforms.uRes.value.set(width, height)
			uniforms.uCell.value = cell
			uniforms.uGap.value = gap
			blank = true
		},
		/** Lets `delta` seconds pass and draws. Nothing fuses unless `atRest`: a plain face keeps its tone
		    even while it turns, and must not count as still. A first picture at rest is fused at once. */
		render(gl, delta, atRest) {
			const rounds = blank && atRest ? AT_ONCE : [Math.min(delta, 0.1)]
			if (blank) forgetAll(gl)
			sample(gl)
			for (const seconds of rounds) {
				measure(gl, seconds)
				fuse(gl, seconds, atRest)
			}
			for (const [level, memory] of fusions.entries()) uniforms[`tFused${level}`].value = memory.now.texture
			draw(gl, materials.dots, null)
		},
		dispose() {
			const grids = [
				sceneTarget,
				airTarget,
				cells,
				airCells,
				...halves.slice(1),
				...memories.flatMap(({ now, next }) => [now, next]),
			]
			for (const grid of grids) grid.dispose()
			for (const material of Object.values(materials)) material.dispose()
			uniforms.tThreshold.value.dispose()
			quad.geometry.dispose()
		},
	}
}

/** three.js layer of the objects that belong to the living backdrop. */
export const BACKDROP = 1

/**
 * Call inside an R3F <Canvas>. Takes over rendering: the scene is drawn small into a target, then
 * redrawn as dithered dots in the surface's inks, or as muxels while it rests, which is how it starts.
 * `onFrame(uniforms, { frame, delta, pace, pointer })` runs first each frame; return false to skip
 * drawing. `pace` is 0 at rest and 1 when the page scrolls or the pointer moves where `touches(x, y)`
 * is true: scale all motion by it so the scene really stops. `restless` scenes never settle.
 * With `backdrop`, objects on layer BACKDROP and the atmosphere are drawn behind the rest and stay in
 * plain, moving dither while the rest settles.
 */
export function useDitherPass(onFrame, { reduced = false, restless = false, backdrop = false, touches } = {}) {
	const { gl, size, scene, camera, invalidate } = useThree()
	const pipeline = useMemo(createPipeline, [])
	const tempo = useRef(null)
	const isTouched = useRef(touches)
	isTouched.current = touches
	const { uniforms } = pipeline

	useEffect(() => {
		// Whole screen pixels only, so that every gap has the same width.
		const ratio = gl.getPixelRatio()
		const cell = Math.round((size.width < 640 ? 3 : 4) * ratio)
		pipeline.resize(gl.domElement.width, gl.domElement.height, cell, Math.max(1, Math.round(ratio)))
		invalidate()
	}, [size, gl, pipeline, invalidate])

	useEffect(() => {
		// Inks come from the surface the canvas sits on, so paper sections get their own.
		const read = () => {
			const tokens = readStageTokens(gl.domElement)
			uniforms.uInk.value.fromArray(tokens.ink)
			uniforms.uInk2.value.fromArray(tokens.ink2)
			uniforms.uPaper.value.fromArray(tokens.paper)
			uniforms.uDark.value = tokens.dark ? 1 : 0
			invalidate()
		}
		read()
		const observer = new MutationObserver(read)
		observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
		return () => observer.disconnect()
	}, [gl, uniforms, invalidate])

	useEffect(() => {
		tempo.current = createTempo((x, y) => Boolean(isTouched.current?.(x, y)))
		return () => tempo.current.dispose()
	}, [])
	useEffect(() => () => pipeline.dispose(), [pipeline])

	useFrame((frame, delta) => {
		if (!tempo.current) return
		const moving = restless ? 1 : tempo.current.pace(delta)
		const pace = reduced ? 0 : moving
		if (onFrame?.(uniforms, { frame, delta, pace, pointer: tempo.current.pointer }) === false) return
		uniforms.uBackdrop.value = backdrop
		gl.setClearColor(0x000000, 0)
		const shoot = (target, layer) => {
			camera.layers.set(layer)
			gl.setRenderTarget(target)
			gl.clear()
			gl.render(scene, camera)
		}
		if (backdrop) shoot(pipeline.airTarget, BACKDROP)
		shoot(pipeline.sceneTarget, 0)
		pipeline.render(gl, delta, pace === 0)
	}, 1)
}
