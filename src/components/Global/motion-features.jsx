'use client'

import { domAnimation, LazyMotion } from 'motion/react'

/** Feeds the light `m.*` components: everything but the layout and drag engines, which the site does not use. */
export default function MotionFeatures({ children }) {
	return <LazyMotion features={domAnimation}>{children}</LazyMotion>
}
