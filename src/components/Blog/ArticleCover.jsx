'use client'

import Image from 'next/image'
import { useEffect, useRef } from 'react'
import { MuxelImage } from '@/components/Dither/muxel-image'
import SharedContent from '@/components/Global/shared-content'
import { readToken, tokenToRgb } from '@/lib/dither'
import { usePrefersReducedMotion } from '@/lib/motion'
import { createField, fitCanvas, runMuxels } from '@/lib/muxel'
import { hashString } from './blog-utils'

const TAU = Math.PI * 2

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

/** The cover at a given time, as one tone and one ink per cell. */
function coverField(box, recipe, colors, time) {
	const field = createField(box)
	const { width, height, cell } = box
	const aspect = width / height
	for (let y = 0; y < field.rows; y++) {
		for (let x = 0; x < field.cols; x++) {
			const [across, down] = [((x + 0.5) * cell) / width, ((y + 0.5) * cell) / height]
			// Keep circles round whatever the box: the short side spans 0–1, the long one is centred.
			const u = aspect >= 1 ? 0.5 + (across - 0.5) * aspect : across
			const v = aspect >= 1 ? down : 0.5 + (down - 0.5) / aspect
			const tones = coverTones(recipe, u, v, time)
			const at = (y * field.cols + x) * 4
			field.data[at] = Math.min(1, Math.max(tones.ink, tones.ring))
			field.data.set(tones.ring > tones.ink ? colors.second : colors.ink, at + 1)
		}
	}
	return field
}

/**
 * A cover drawn for articles that have no picture: an ordered-dither composition derived
 * from the slug, so every article keeps its own, stable image. It rests as muxels and turns back
 * into dither, moving if `animated`, while the pointer is over the closest `host`. Decorative.
 */
export function GeneratedCover({ seed, host, animated = false, cell = 4 }) {
	const ref = useRef(null)
	const reduced = usePrefersReducedMotion()
	useEffect(() => {
		const canvas = ref.current
		if (!canvas) return
		const recipe = coverRecipe(seed)
		const colors = {
			ink: tokenToRgb(readToken('--primary', canvas)),
			second: tokenToRgb(readToken('--ink-2', canvas), [0.58, 0.77, 0.99]),
		}
		const paper = `hsl(${readToken('--background', canvas)})`
		let stop = null
		// The observer reports the first size too, so this is also what draws the cover initially.
		const resize = new ResizeObserver(() => {
			stop?.()
			if (!(canvas.clientWidth && canvas.clientHeight)) return
			const box = fitCanvas(canvas, cell)
			const read = time => coverField(box, recipe, colors, time / 1.6)
			const owner = (host && canvas.closest(host)) || canvas.parentElement
			stop = runMuxels(canvas, { read, paper, host: owner, living: animated, still: reduced })
		})
		resize.observe(canvas)
		return () => {
			resize.disconnect()
			stop?.()
		}
	}, [seed, host, animated, cell, reduced])
	return <canvas aria-hidden="true" className="dither-canvas" ref={ref} tabIndex={-1} />
}

/**
 * Cover of an article, to drop in a positioned box: the real picture when there is one,
 * the generated composition otherwise. Carries the shared element used between list and article.
 */
export default function ArticleCover({ article, sizes, preload = false, animated = false, host }) {
	const hasPicture = Boolean(article.image)
	return (
		<>
			<SharedContent id={article.id} kind="article" part="image">
				{hasPicture ? (
					<Image
						alt={article.title || ''}
						className="object-cover"
						fill
						preload={preload}
						sizes={sizes}
						src={article.image}
					/>
				) : (
					<div className="blog-cover__generated">
						<GeneratedCover animated={animated} host={host} seed={article.url || article.title} />
					</div>
				)}
			</SharedContent>
			{hasPicture ? <MuxelImage host={host} /> : null}
		</>
	)
}
