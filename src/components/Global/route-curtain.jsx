'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { usePathname } from '@/i18n/navigation'
import { bayer, readToken, tokenToRgb } from '@/lib/dither'
import { drawFusion, fillTile, fitCanvas, ROUNDING, smooth } from '@/lib/muxel'

const COVER_MS = 620
const REVEAL_MS = 760
const FILE = /\.[a-z0-9]{2,5}$/i
const OUTSIDE = /^\/(admin|api)(\/|$)/

/** The in-app destination of a plain click on a link to another page, or null. */
function destination(event) {
	if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
		return null
	const link = event.target.closest?.('a[href]')
	if (!link || link.target === '_blank' || link.hasAttribute('download')) return null
	const url = new URL(link.href, window.location.href)
	if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return null
	// Files and the CMS are full page loads: the browser handles those itself.
	if (FILE.test(url.pathname) || OUTSIDE.test(url.pathname)) return null
	return `${url.pathname}${url.search}${url.hash}`
}

/** Side of the smallest tile of the curtain, in CSS pixels; the biggest ones are four times that. */
const TILE = 24
/** Share of the time the wave takes to climb the screen; the rest is for each block to form. */
const CLIMB = 0.5

const css = rgb => `rgb(${rgb.map(value => Math.round(value * 255)).join(' ')})`

/** Cuts a square of 4 small tiles a side into blocks, at random. Calls `add(x, y, depth)` for each. */
function cutSquare(x, y, add) {
	if (Math.random() < 0.4) {
		add(x, y, 2)
		return
	}
	for (let part = 0; part < 4; part++) {
		const [left, top] = [x + (part & 1) * 2, y + (part >> 1) * 2]
		if (Math.random() < 0.7) add(left, top, 1)
		else for (let small = 0; small < 4; small++) add(left + (small & 1), top + (small >> 1), 0)
	}
}

/** The tiles of the curtain: blocks of 1, 2 or 4 small tiles a side, each with its own shade. */
function layCurtain(canvas) {
	const box = fitCanvas(canvas, TILE)
	const ink = tokenToRgb(readToken('--primary'))
	const paper = tokenToRgb(readToken('--background'), [0, 0, 0])
	const blocks = []
	const add = (x, y, depth) => {
		const fade = Math.random() * 0.24
		const color = css(ink.map((value, index) => value + (paper[index] - value) * fade))
		blocks.push({ x, y, depth, color, delay: (1 - Math.min(1, (y * box.cell) / box.height)) * CLIMB })
	}
	for (let y = 0; y * box.cell < box.height; y += 4) {
		for (let x = 0; x * box.cell < box.width; x += 4) cutSquare(x, y, add)
	}
	return { ...box, blocks }
}

/** One block, `age` going from 0 (nothing) through dithered specks and small tiles to 1 (one muxel). */
function drawBlock(context, { cell, gap }, block, age) {
	const { x, y, depth, color } = block
	const count = 2 ** depth
	const styleOf = () => color
	context.fillStyle = color
	if (age < 0.5 || depth === 0) {
		for (let index = 0; index < count * count; index++) {
			const [left, top] = [x + (index % count), y + Math.floor(index / count)]
			const side = (cell - gap) * smooth((age - bayer(left, top) * 0.3) / 0.2)
			const inset = (cell - gap - side) / 2
			fillTile(context, left * cell + inset, top * cell + inset, side, side * ROUNDING)
		}
		return
	}
	const fuse = (level, way) => {
		const span = 2 ** level
		for (let index = 0; index < (count / span) ** 2; index++) {
			const left = (x + (index % (count / span)) * span) * cell
			const top = (y + Math.floor(index / (count / span)) * span) * cell
			drawFusion(context, { x: left, y: top, size: span * cell, gap, cell: cell / 3, way: smooth(way), styleOf })
		}
	}
	if (depth === 1 || age < 0.75) fuse(1, (age - 0.5) * 4)
	else fuse(2, (age - 0.75) * 4)
}

/** `time` goes from 0 to 1. Both ways the wave climbs: tiles gather behind it, or scatter. */
function drawCurtain(canvas, curtain, time, leaving) {
	const context = canvas.getContext('2d')
	context.clearRect(0, 0, canvas.width, canvas.height)
	for (const block of curtain.blocks) {
		const age = Math.min(1, Math.max(0, (time - block.delay) / (1 - CLIMB)))
		const formed = leaving ? age : 1 - age
		if (formed > 0) drawBlock(context, curtain, block, formed)
	}
}

/** Runs `draw(progress)` from 0 to 1 over `duration` ms. Returns what cancels it. */
function animate(duration, draw, onDone) {
	const start = performance.now()
	let frame = 0
	const step = now => {
		const progress = Math.min(1, Math.max(0, (now - start) / duration))
		draw(progress)
		if (progress < 1) frame = requestAnimationFrame(step)
		else onDone()
	}
	frame = requestAnimationFrame(step)
	return () => cancelAnimationFrame(frame)
}

/**
 * Page changes pass through a curtain of muxels, in two movements. Out: the click is held back while
 * the page lets go (see `html[data-route]` in living.css) and specks climb over it, fusing into bigger
 * and bigger tiles. In: once the next route has rendered, the tiles split and scatter the same way.
 */
export default function RouteCurtain() {
	const ref = useRef(null)
	const router = useRouter()
	const pathname = usePathname()
	const state = useRef({ leaving: false, first: true, timer: 0, settle: 0, stop: null, curtain: null })

	useEffect(() => {
		const canvas = ref.current
		if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
		const root = document.documentElement
		const s = state.current
		const clear = () => {
			canvas.hidden = true
			s.curtain = null
		}
		const reveal = () => {
			clearTimeout(s.timer)
			clearTimeout(s.settle)
			s.stop?.()
			s.leaving = false
			root.dataset.route = 'entering'
			if (s.curtain) s.stop = animate(REVEAL_MS, time => drawCurtain(canvas, s.curtain, time, false), clear)
			s.settle = setTimeout(() => delete root.dataset.route, REVEAL_MS + 200)
		}
		const onClick = event => {
			const href = destination(event)
			if (!href) return
			// From here the navigation is ours: it starts once the page is covered.
			event.preventDefault()
			if (s.leaving) return
			s.leaving = true
			clearTimeout(s.settle)
			s.stop?.()
			router.prefetch(href)
			root.dataset.route = 'leaving'
			canvas.hidden = false
			s.curtain = layCurtain(canvas)
			s.stop = animate(
				COVER_MS,
				time => drawCurtain(canvas, s.curtain, time, true),
				() => router.push(href)
			)
			// Never leave the page hidden if the navigation is cancelled or fails.
			s.timer = setTimeout(reveal, 6000)
		}
		s.reveal = reveal
		// Capture phase: this must run before the link's own navigation.
		document.addEventListener('click', onClick, true)
		return () => {
			clearTimeout(s.timer)
			clearTimeout(s.settle)
			s.stop?.()
			delete root.dataset.route
			document.removeEventListener('click', onClick, true)
		}
	}, [router])

	// biome-ignore lint/correctness/useExhaustiveDependencies: the pathname is the trigger, not an input.
	useEffect(() => {
		if (state.current.first) {
			state.current.first = false
			return
		}
		state.current.reveal?.()
	}, [pathname])

	return <canvas aria-hidden="true" className="route-curtain" hidden ref={ref} tabIndex={-1} />
}
