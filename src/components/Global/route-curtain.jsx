'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from '@/i18n/navigation'

const EASE = 'cubic-bezier(0.65, 0, 0.2, 1)'
const BELOW = 'translateY(calc(100vh + 96px))'
const COVER = 'translateY(0)'
const ABOVE = 'translateY(calc(-100vh - 192px))'

/** A same-origin link to another page, clicked plainly (no new tab, no download, no modifier). */
function leavingLink(event) {
	if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
		return null
	const link = event.target.closest?.('a[href]')
	if (!link || link.target === '_blank' || link.hasAttribute('download')) return null
	const url = new URL(link.href, window.location.href)
	const samePage = url.pathname === window.location.pathname
	return url.origin === window.location.origin && !samePage ? link : null
}

/**
 * Page changes pass through a dithered curtain: it rises to cover the page when an internal
 * link is clicked, and keeps rising to uncover the next one once the route has changed.
 */
export default function RouteCurtain() {
	const ref = useRef(null)
	const pathname = usePathname()
	const state = useRef({ covered: false, first: true, timer: 0 })

	useEffect(() => {
		const node = ref.current
		if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
		const reveal = () => {
			clearTimeout(state.current.timer)
			state.current.covered = false
			node.animate([{ transform: COVER }, { transform: ABOVE }], { duration: 720, easing: EASE, fill: 'both' })
		}
		const onClick = event => {
			if (state.current.covered || !leavingLink(event)) return
			state.current.covered = true
			node.animate([{ transform: BELOW }, { transform: COVER }], { duration: 420, easing: EASE, fill: 'both' })
			// Never leave the page hidden if the navigation is cancelled or fails.
			state.current.timer = setTimeout(reveal, 5000)
		}
		state.current.reveal = reveal
		document.addEventListener('click', onClick)
		return () => {
			clearTimeout(state.current.timer)
			document.removeEventListener('click', onClick)
		}
	}, [])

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
