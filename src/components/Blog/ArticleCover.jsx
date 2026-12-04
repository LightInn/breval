'use client'

import Image from 'next/image'
import { useEffect, useRef } from 'react'
import { DitherImage, DitherVeil } from '@/components/Dither/dither-canvas'
import SharedContent from '@/components/Global/shared-content'
import { bayer, readToken, tokenToRgb } from '@/lib/dither'
import { usePrefersReducedMotion } from '@/lib/motion'
import { hashString } from './blog-utils'

const TAU = Math.PI * 2
const byte = rgb => rgb.map(value => Math.round(value * 255))

/** Deterministic pseudo-random stream (mulberry32). */
function stream(seed) {
	let state = seed
	return () => {
		state = (state + 0x6d2b79f5) | 0
		let value = Math.imul(state ^ (state >>> 15), 1 | state)
		value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296
	}
}

/** The composition of one cover: a soft sun, a ring in the second ink and a slow interference. */
function coverRecipe(seed) {
	const next = stream(hashString(seed))
	const angle = next() * TAU
	return {
		sun: { x: 0.22 + next() * 0.56, y: 0.24 + next() * 0.5, radius: 0.3 + next() * 0.2 },
		ring: { x: 0.15 + next() * 0.7, y: 0.2 + next() * 0.6, radius: 0.16 + next() * 0.16 },
		slope: { x: Math.cos(angle), y: Math.sin(angle) },
		wave: { x: (1.2 + next() * 2.2) * Math.cos(angle + 0.9), y: (1.2 + next() * 2.2) * Math.sin(angle + 0.9) },
		phase: next() * TAU,
	}
}

/** Tone of the first ink and of the ring at a point (u across, v down, both in aspect-corrected units). */
function coverTones(recipe, u, v, time) {
	const sunDistance = Math.hypot(u - recipe.sun.x, v - recipe.sun.y) / recipe.sun.radius
	const sun = Math.exp(-sunDistance * sunDistance)
	const slope = 0.5 + ((u - 0.5) * recipe.slope.x + (v - 0.5) * recipe.slope.y) * 0.7
	const wave = 0.5 + 0.5 * Math.sin((u * recipe.wave.x + v * recipe.wave.y) * TAU + recipe.phase + sun * 2.4 + time)
	const ringDistance = (Math.hypot(u - recipe.ring.x, v - recipe.ring.y) - recipe.ring.radius) / 0.035
	return {
		ink: sun * 0.72 + wave * wave * (0.04 + 0.22 * Math.min(1, Math.max(0, slope))),
		ring: Math.exp(-ringDistance * ringDistance) * 0.9,
	}
}

function paintCover(canvas, recipe, colors, cell, time) {
	const cols = Math.max(1, Math.ceil(canvas.clientWidth / cell))
	const rows = Math.max(1, Math.ceil(canvas.clientHeight / cell))
	if (canvas.width !== cols) canvas.width = cols
	if (canvas.height !== rows) canvas.height = rows
	const context = canvas.getContext('2d')
	const image = context.createImageData(cols, rows)
	const aspect = cols / rows
	for (let y = 0; y < rows; y++) {
		for (let x = 0; x < cols; x++) {
			// Keep circles round whatever the box: the short side spans 0–1, the long one is centred.
			const u = aspect >= 1 ? 0.5 + (x / cols - 0.5) * aspect : x / cols
			const v = aspect >= 1 ? y / rows : 0.5 + (y / rows - 0.5) / aspect
			const tones = coverTones(recipe, u, v, time)
			const threshold = bayer(x, y)
			const index = (y * cols + x) * 4
			const tint = pickTint(tones, threshold, colors)
			image.data[index] = tint[0]
			image.data[index + 1] = tint[1]
			image.data[index + 2] = tint[2]
			image.data[index + 3] = 255
		}
	}
	context.putImageData(image, 0, 0)
}

function pickTint(tones, threshold, colors) {
	if (tones.ring > threshold) return colors.second
	return tones.ink > threshold ? colors.ink : colors.paper
}

/**
 * A cover drawn for articles that have no picture: an ordered-dither composition derived
 * from the slug, so every article keeps its own, stable image. Decorative.
 */
export function GeneratedCover({ seed, animated = false, cell = 4 }) {
	const ref = useRef(null)
	const reduced = usePrefersReducedMotion()
	useEffect(() => {
		const canvas = ref.current
		if (!canvas) return
		const recipe = coverRecipe(seed)
		const colors = {
			ink: byte(tokenToRgb(readToken('--primary', canvas))),
			second: byte(tokenToRgb(readToken('--ink-2', canvas), [0.58, 0.77, 0.99])),
			paper: byte(tokenToRgb(readToken('--background', canvas), [0.04, 0.04, 0.05])),
		}
		let frame = 0
		let visible = false
		let last = 0
		const draw = time => paintCover(canvas, recipe, colors, cell, time)
		draw(0)
		const resize = new ResizeObserver(() => draw(0))
		resize.observe(canvas)
		if (!animated || reduced) return () => resize.disconnect()
		const step = now => {
			frame = visible ? requestAnimationFrame(step) : 0
			if (now - last < 66) return
			last = now
			draw(now / 2600)
		}
		const watcher = new IntersectionObserver(([entry]) => {
			visible = entry.isIntersecting
			if (visible && !frame) frame = requestAnimationFrame(step)
		})
		watcher.observe(canvas)
		return () => {
			resize.disconnect()
			watcher.disconnect()
			cancelAnimationFrame(frame)
		}
	}, [seed, animated, cell, reduced])
	return <canvas aria-hidden="true" className="dither-canvas" ref={ref} tabIndex={-1} />
}

/** Same-origin, downscaled copy of a picture, so the dither canvas can always read its pixels. */
const ditherSource = src => `/_next/image?url=${encodeURIComponent(src)}&w=640&q=75`

/**
 * Cover of an article, to drop in a positioned box: the real picture when there is one,
 * the generated composition otherwise. Carries the shared element used between list and article.
 */
export default function ArticleCover({ article, sizes, priority = false, animated = false, dither = false, veil }) {
	const hasPicture = Boolean(article.image)
	return (
		<>
			<SharedContent id={article.id} kind="article" part="image">
				{hasPicture ? (
					<Image
						alt={article.title || ''}
						className="object-cover"
						fill
						priority={priority}
						sizes={sizes}
						src={article.image}
					/>
				) : (
					<div className="blog-cover__generated">
						<GeneratedCover animated={animated} seed={article.url || article.title} />
					</div>
				)}
			</SharedContent>
			{hasPicture && dither ? <DitherImage src={ditherSource(article.image)} /> : null}
			{veil ? <DitherVeil /> : null}
		</>
	)
}
