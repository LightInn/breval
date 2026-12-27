'use client'

import { useEffect, useRef, useState } from 'react'
import { readToken, tokenToRgb } from '@/lib/dither'
import { usePrefersReducedMotion } from '@/lib/motion'
import { createField, fitCanvas, runCover } from '@/lib/muxel'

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

const luminance = ([r, g, b]) => r * 0.299 + g * 0.587 + b * 0.114

/** A picture sampled to one value per cell: how much ink it takes, and which (the theme's, or its own colours). */
function pictureField(picture, box, { ink, lightPaper, color }) {
	const field = createField(box, color)
	const { width, height, cell } = box
	const sample = document.createElement('canvas')
	sample.width = field.cols
	sample.height = field.rows
	const reader = sample.getContext('2d', { willReadFrequently: true })
	reader.imageSmoothingQuality = 'high'
	// Cover fit, like object-fit: cover, measured in cells.
	const scale = Math.max(width / picture.naturalWidth, height / picture.naturalHeight) / cell
	const [w, h] = [picture.naturalWidth * scale, picture.naturalHeight * scale]
	reader.drawImage(picture, (width / cell - w) / 2, (height / cell - h) / 2, w, h)
	const pixels = reader.getImageData(0, 0, field.cols, field.rows).data
	for (let at = 0; at < pixels.length; at += 4) {
		const own = [pixels[at] / 255, pixels[at + 1] / 255, pixels[at + 2] / 255]
		const tone = Math.min(1, Math.max(0, (luminance(own) - 0.5) * 1.25 + 0.56))
		// On light paper the dark areas of the photo carry the ink; on dark paper, the bright ones.
		field.data[at] = lightPaper ? 1 - tone : tone
		field.data.set(color ? own : ink, at + 1)
	}
	return field
}

/** Calls `onReady(image)` whenever the picture inside `box` has loaded, `onError` if it cannot. */
function watchPicture(box, src, { onReady, onError }) {
	if (src) {
		const picture = new window.Image()
		picture.onload = () => onReady(picture)
		picture.onerror = onError
		picture.src = src
		return () => Object.assign(picture, { onload: null, onerror: null })
	}
	const loaded = event => event.target.matches('img') && onReady(event.target)
	const image = box.querySelector('img')
	if (image?.complete && image.naturalWidth > 0) onReady(image)
	// These events do not bubble, but they can be caught on the way down.
	box.addEventListener('load', loaded, true)
	box.addEventListener('error', onError, true)
	return () => {
		box.removeEventListener('load', loaded, true)
		box.removeEventListener('error', onError, true)
	}
}

/**
 * Lies over a picture and shows it as muxels, in its own colours or (with `mono`) in the theme ink.
 * Looking closer opens it: pointer over the closest `host` (the parent by default), keyboard focus,
 * or the middle of the screen on touch devices. Place it after the real, accessible image, in the
 * same positioned box; `src` is only for when there is no such image. Decorative.
 */
export function MuxelImage({ src, host, mono = false, className = '' }) {
	const ref = useRef(null)
	const reduced = usePrefersReducedMotion()
	const tick = useThemeTick()
	const [failed, setFailed] = useState(false)
	useEffect(() => {
		const canvas = ref.current
		if (!canvas) return
		let stop = null
		let picture = null
		let drawn = ''
		const draw = () => {
			const key = `${picture?.currentSrc || picture?.src} ${canvas.clientWidth} ${canvas.clientHeight}`
			if (!(picture && canvas.clientWidth && canvas.clientHeight) || key === drawn) return
			drawn = key
			stop?.()
			// Large pictures take larger cells: same grain to the eye, and far fewer tiles to move.
			const box = fitCanvas(canvas, canvas.clientWidth > 640 ? 6 : 4)
			const paper = tokenToRgb(readToken('--background', canvas), [0, 0, 0])
			const ink = tokenToRgb(readToken('--primary', canvas))
			try {
				const field = pictureField(picture, box, { ink, lightPaper: luminance(paper) > 0.5, color: !mono })
				const owner = (host && canvas.closest(host)) || canvas.parentElement
				stop = runCover(canvas, { field, paper: `rgb(${byte(paper).join()})`, host: owner, still: reduced })
				canvas.dataset.ready = 'true'
			} catch {
				// Pixels of another origin cannot be read: leave the picture bare.
				setFailed(true)
			}
		}
		const forget = watchPicture(canvas.parentElement, src, {
			onReady: image => {
				picture = image
				draw()
			},
			onError: () => setFailed(true),
		})
		const resize = new ResizeObserver(draw)
		resize.observe(canvas)
		return () => {
			forget()
			resize.disconnect()
			stop?.()
		}
	}, [src, host, mono, reduced, tick])
	if (failed) return null
	return <canvas aria-hidden="true" className={`muxel-image ${className}`} ref={ref} tabIndex={-1} />
}
