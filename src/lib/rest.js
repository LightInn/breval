/**
 * Who is moving? Everything dithered rests as muxels (tiles of many sizes). The 3D scenes only wake
 * while the page scrolls or the pointer plays with them; pictures wake when someone looks closer.
 */

const now = () => performance.now()

/** Idle time before a scene starts to slow down, in seconds. */
const PATIENCE = 0.2

/**
 * The pace of a living scene: 0 at first and at rest, 1 while the page scrolls or the pointer
 * moves where `touches(x, y)` says it counts. `pointer` is the last such position, from -1 to 1.
 */
export function createTempo(touches = () => false) {
	let last = Number.NEGATIVE_INFINITY
	let speed = 0
	const pointer = [0, 0]
	const onScroll = () => {
		last = now()
	}
	const onPointer = ({ clientX, clientY, pointerType }) => {
		if (pointerType === 'touch' || !touches(clientX, clientY)) return
		pointer[0] = (clientX / window.innerWidth) * 2 - 1
		pointer[1] = (clientY / window.innerHeight) * 2 - 1
		last = now()
	}
	window.addEventListener('scroll', onScroll, { passive: true })
	window.addEventListener('pointermove', onPointer, { passive: true })
	return {
		pointer,
		pace(delta) {
			const step = Math.min(delta, 0.1)
			const active = (now() - last) / 1000 < PATIENCE
			speed = active ? Math.min(1, speed + step * 8) : Math.max(0, speed - step * 2.4)
			return speed * speed * (3 - 2 * speed)
		},
		dispose() {
			window.removeEventListener('scroll', onScroll)
			window.removeEventListener('pointermove', onPointer)
		},
	}
}

/**
 * Tells when someone looks closer at a picture: pointer over `host`, keyboard focus inside it or,
 * on touch screens, the picture reaching the middle of the screen.
 * Calls `onChange(isLooking, point)`, `point` being in client coordinates when there is one.
 */
export function watchAttention(canvas, host, onChange) {
	if (window.matchMedia('(hover: none)').matches) {
		const middle = new IntersectionObserver(([entry]) => onChange(entry.isIntersecting), {
			rootMargin: '-38% 0px -38% 0px',
		})
		middle.observe(canvas)
		return () => middle.disconnect()
	}
	const enter = event => onChange(true, { x: event.clientX, y: event.clientY })
	const leave = event => onChange(false, { x: event.clientX, y: event.clientY })
	const focus = event => event.target.matches(':focus-visible') && onChange(true)
	const blur = () => !host.matches(':hover') && onChange(false)
	host.addEventListener('pointerenter', enter)
	host.addEventListener('pointerleave', leave)
	host.addEventListener('focusin', focus)
	host.addEventListener('focusout', blur)
	if (host.matches(':hover')) onChange(true)
	return () => {
		host.removeEventListener('pointerenter', enter)
		host.removeEventListener('pointerleave', leave)
		host.removeEventListener('focusin', focus)
		host.removeEventListener('focusout', blur)
	}
}
