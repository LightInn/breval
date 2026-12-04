'use client'

import { motion, useMotionValue, useScroll, useSpring, useTransform } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { DitherImage, DitherVeil } from '@/components/Dither/dither-canvas'
import { useRange } from '@/lib/motion'

const SPRING = { stiffness: 140, damping: 18 }
const ENTER = ['start end', 'start 0.35']

/**
 * The URL the browser actually loaded for the first <img> inside `ref` (the optimised,
 * same-origin one), once it has loaded. Canvas effects read pixels from it without tainting.
 */
export function useLoadedImageSource(ref) {
	const [source, setSource] = useState(null)
	useEffect(() => {
		const image = ref.current?.querySelector('img')
		if (!image) return
		const read = () => setSource(image.currentSrc || null)
		if (image.complete && image.naturalWidth > 0) read()
		image.addEventListener('load', read)
		return () => image.removeEventListener('load', read)
	}, [ref])
	return source
}

/** Pointer-driven 3D tilt, in degrees, sprung back to rest when the pointer leaves. */
function usePointerTilt(strength) {
	const tiltX = useSpring(useMotionValue(0), SPRING)
	const tiltY = useSpring(useMotionValue(0), SPRING)
	const onPointerMove = event => {
		if (event.pointerType === 'touch') return
		const rect = event.currentTarget.getBoundingClientRect()
		tiltY.set(((event.clientX - rect.left) / rect.width - 0.5) * strength)
		tiltX.set(((event.clientY - rect.top) / rect.height - 0.5) * -strength)
	}
	const onPointerLeave = () => {
		tiltX.set(0)
		tiltY.set(0)
	}
	return { tiltX, tiltY, onPointerMove, onPointerLeave }
}

/**
 * The frame every project image sits in: it lies back in 3D and stands up as it scrolls in,
 * follows the pointer, and (with `twin`) dissolves into its one-bit dithered twin on hover.
 * The twin is only computed on first hover, from the already-loaded, same-origin image.
 */
export default function ProjectMedia({
	children,
	className = '',
	interactive = true,
	lean = 12,
	from = 0.9,
	offset = ENTER,
	style,
}) {
	const stage = useRef(null)
	const frame = useRef(null)
	const [twin, setTwin] = useState(null)
	const { scrollYProgress } = useScroll({ target: stage, offset })
	const scale = useRange(scrollYProgress, [0, 1], [from, 1])
	const lift = useRange(scrollYProgress, [0, 1], [lean, 0])
	const { tiltX, tiltY, onPointerMove, onPointerLeave } = usePointerTilt(interactive ? 6 : 0)
	const rotateX = useTransform([lift, tiltX], ([a, b]) => a + b)
	const arm = () => {
		if (twin) return
		const source = frame.current?.querySelector('img')?.currentSrc
		if (source) setTwin(source)
	}
	const handlers = interactive ? { onPointerEnter: arm, onPointerLeave, onPointerMove } : {}
	return (
		<div className="pm-stage" ref={stage}>
			<motion.div
				className={`pm-frame ${className}`}
				ref={frame}
				style={{ ...style, scale, rotateX, rotateY: tiltY }}
				{...handlers}
			>
				{children}
				{twin ? <DitherImage className="pm-twin" src={twin} /> : null}
				<DitherVeil />
			</motion.div>
		</div>
	)
}
