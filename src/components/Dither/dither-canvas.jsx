'use client'

import { useEffect, useRef, useState } from 'react'
import { bayer, readToken, tokenToRgb } from '@/lib/dither'
import { usePrefersReducedMotion } from '@/lib/motion'

/** Re-renders when the theme class on <html> changes, so canvases can pick up new tokens. */
function useThemeTick() {
	const [tick, setTick] = useState(0)
	useEffect(() => {
		const observer = new MutationObserver(() => setTick(value => value + 1))
		observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
		return () => observer.disconnect()
	}, [])
	return tick
}

const byte = rgb => rgb.map(value => Math.round(value * 255))

/**
 * A surface-coloured veil that dissolves, dot by dot, the first time it scrolls into view.
 * Place it over media inside a `relative` box.
 */
export function DitherVeil({ cell = 6, duration = 1100, className = '' }) {
	const ref = useRef(null)
	const reduced = usePrefersReducedMotion()
	const [done, setDone] = useState(false)
	useEffect(() => {
		const canvas = ref.current
		if (!canvas || reduced) return
		const cols = Math.max(1, Math.ceil(canvas.clientWidth / cell))
		const rows = Math.max(1, Math.ceil(canvas.clientHeight / cell))
		canvas.width = cols
		canvas.height = rows
		const context = canvas.getContext('2d')
		const [r, g, b] = byte(tokenToRgb(readToken('--background', canvas), [0, 0, 0]))
		const image = context.createImageData(cols, rows)
		const draw = progress => {
			for (let y = 0; y < rows; y++) {
				for (let x = 0; x < cols; x++) {
					const index = (y * cols + x) * 4
					const front = bayer(x, y) * 0.6 + (1 - y / rows) * 0.4
					image.data[index] = r
					image.data[index + 1] = g
					image.data[index + 2] = b
					image.data[index + 3] = front > progress * 1.04 ? 255 : 0
				}
			}
			context.putImageData(image, 0, 0)
		}
		draw(0)
		let frame = 0
		const observer = new IntersectionObserver(
			([entry]) => {
				if (!entry.isIntersecting) return
				observer.disconnect()
				const start = performance.now()
				const step = now => {
					const progress = Math.min(1, (now - start) / duration)
					draw(1 - (1 - progress) ** 2)
					if (progress < 1) frame = requestAnimationFrame(step)
					else setDone(true)
				}
				frame = requestAnimationFrame(step)
			},
			{ threshold: 0.3 }
		)
		observer.observe(canvas)
		return () => {
			observer.disconnect()
			cancelAnimationFrame(frame)
		}
	}, [cell, duration, reduced])
	if (reduced || done) return null
	return (
		<canvas
			aria-hidden="true"
			tabIndex={-1}
			className={`dither-canvas pointer-events-none absolute inset-0 ${className}`}
			ref={ref}
		/>
	)
}

/** Rewrites RGBA pixels in place as two tones: ink where the ordered threshold says so, paper elsewhere. */
function ditherPixels(pixels, ink, paper) {
	const { data, width, height } = pixels
	// On light paper the dark areas of the photo carry the ink; on dark paper, the bright ones.
	const lightPaper = paper[0] * 0.299 + paper[1] * 0.587 + paper[2] * 0.114 > 0.5
	const blank = byte(paper)
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const index = (y * width + x) * 4
			const luminance = (data[index] * 0.299 + data[index + 1] * 0.587 + data[index + 2] * 0.114) / 255
			const tone = Math.min(1, Math.max(0, (luminance - 0.5) * 1.25 + 0.56))
			const tint = (lightPaper ? 1 - tone : tone) > bayer(x, y) ? ink : blank
			data[index] = tint[0]
			data[index + 1] = tint[1]
			data[index + 2] = tint[2]
			data[index + 3] = 255
		}
	}
}

/**
 * Draws an image as one-bit ordered dither in the theme ink. Purely decorative:
 * render the real, accessible image underneath and let this fade on hover.
 */
export function DitherImage({ src, cell = 4, className = '' }) {
	const ref = useRef(null)
	const tick = useThemeTick()
	useEffect(() => {
		const canvas = ref.current
		if (!canvas) return
		let cancelled = false
		const picture = new window.Image()
		picture.decoding = 'async'
		picture.onload = () => {
			if (cancelled) return
			const cols = Math.max(1, Math.ceil(canvas.clientWidth / cell))
			const rows = Math.max(1, Math.ceil(canvas.clientHeight / cell))
			canvas.width = cols
			canvas.height = rows
			const context = canvas.getContext('2d', { willReadFrequently: true })
			// Cover fit, like object-fit: cover.
			const scale = Math.max(cols / picture.width, rows / picture.height)
			const width = picture.width * scale
			const height = picture.height * scale
			context.drawImage(picture, (cols - width) / 2, (rows - height) / 2, width, height)
			const pixels = context.getImageData(0, 0, cols, rows)
			const paper = tokenToRgb(readToken('--background', canvas), [0, 0, 0])
			const ink = tokenToRgb(readToken('--primary', canvas))
			ditherPixels(pixels, byte(ink), paper)
			context.putImageData(pixels, 0, 0)
			canvas.dataset.ready = 'true'
		}
		picture.src = src
		return () => {
			cancelled = true
		}
	}, [src, cell, tick])
	return <canvas aria-hidden="true" tabIndex={-1} className={`dither-canvas dither-image ${className}`} ref={ref} />
}
