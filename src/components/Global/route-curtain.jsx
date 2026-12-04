'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { usePathname } from '@/i18n/navigation'

const EASE = 'cubic-bezier(0.65, 0, 0.2, 1)'
const BELOW = 'translateY(calc(100vh + 96px))'
const COVER = 'translateY(0)'
const ABOVE = 'translateY(calc(-100vh - 192px))'
const COVER_MS = 460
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

/**
 * Page changes pass through a dithered curtain, in two movements. Out: the click is held back
 * while the page lets go (see `html[data-route]` in living.css) and the curtain rises over it.
 * In: once the next route has rendered, the curtain keeps rising and the new page settles in.
 */
export default function RouteCurtain() {
	const ref = useRef(null)
	const router = useRouter()
	const pathname = usePathname()
	const state = useRef({ leaving: false, first: true, timer: 0, settle: 0 })

	useEffect(() => {
		const node = ref.current
		if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
		const root = document.documentElement
		const s = state.current
		const reveal = () => {
			clearTimeout(s.timer)
			clearTimeout(s.settle)
			s.leaving = false
			root.dataset.route = 'entering'
			node.animate([{ transform: COVER }, { transform: ABOVE }], { duration: REVEAL_MS, easing: EASE, fill: 'both' })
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
			router.prefetch(href)
			root.dataset.route = 'leaving'
			const cover = node.animate([{ transform: BELOW }, { transform: COVER }], {
				duration: COVER_MS,
				easing: EASE,
				fill: 'both',
			})
			cover.onfinish = () => router.push(href)
			// Never leave the page hidden if the navigation is cancelled or fails.
			s.timer = setTimeout(reveal, 6000)
		}
		s.reveal = reveal
		// Capture phase: this must run before the link's own navigation.
		document.addEventListener('click', onClick, true)
		return () => {
			clearTimeout(s.timer)
			clearTimeout(s.settle)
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

	return (
		<div aria-hidden="true" className="route-curtain" ref={ref}>
			<i className="dither-edge dither-edge--up" />
			<b />
			<i className="dither-edge dither-edge--down" />
		</div>
	)
}
