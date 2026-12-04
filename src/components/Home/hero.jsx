'use client'

import { motion, useScroll, useTransform } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import BrandMark from '@/components/Global/brand-mark'
import { Link } from '@/i18n/navigation'
import { usePrefersReducedMotion, useRange } from '@/lib/motion'

const HERO_FALLBACK = {
	hello: 'Hello, I am',
	title: 'Creative Developer & Digital Artisan',
	description:
		'CTO of ForMenu, co-founder of several startups, and passionate about exploring the infinite possibilities of technology and creative development.',
	ctaWork: 'My Work',
	ctaContact: 'Contact Me',
}
const STATEMENT_FALLBACK = {
	text: 'I am a *creative developer* & digital artisan, crafting interfaces _by hand_ and the ~infrastructure~ that keeps them alive.',
}

const MARKED = /(\*[^*]+\*|_[^_]+_|~[^~]+~)/
const SPACES = /\s+/

/** "plain *pixel* _marked_ ~mono~" → [{ text, kind }] with one entry per word. */
function parseStatement(source) {
	const kinds = { '*': 'pixel', _: 'mark', '~': 'mono' }
	return source
		.split(MARKED)
		.filter(Boolean)
		.flatMap(part => {
			const kind = kinds[part[0]]
			if (kind && part.at(-1) === part[0]) return [{ text: part.slice(1, -1), kind }]
			return part
				.trim()
				.split(SPACES)
				.filter(Boolean)
				.map(text => ({ text, kind: 'plain' }))
		})
}

function canRenderWebGL() {
	try {
		const canvas = document.createElement('canvas')
		return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
	} catch {
		return false
	}
}

/** Loads the WebGL stage after hydration; falls back to the flat mark without WebGL. */
function Stage({ reduced }) {
	const [state, setState] = useState({ Component: null, flat: false })
	useEffect(() => {
		let alive = true
		if (!canRenderWebGL()) {
			setState({ Component: null, flat: true })
			return
		}
		import('@/components/Dither/dither-stage')
			.then(module => alive && setState({ Component: module.default, flat: false }))
			.catch(() => alive && setState({ Component: null, flat: true }))
		return () => {
			alive = false
		}
	}, [])
	if (state.flat) return <BrandMark className="intro__flat-mark" />
	return state.Component ? <state.Component reduced={reduced} /> : null
}

function Word({ word, progress, range }) {
	const opacity = useRange(progress, range, [0.2, 1])
	const fill = useRange(progress, range, ['0%', '100%'])
	return (
		<>
			<motion.span className={`statement__word statement__word--${word.kind}`} style={{ opacity, '--fill': fill }}>
				{word.text}
			</motion.span>{' '}
		</>
	)
}

function HeroPanel({ dict, progress }) {
	const opacity = useRange(progress, [0, 0.09, 0.17], [1, 1, 0])
	const scale = useRange(progress, [0, 0.17], [1, 1.06])
	const y = useRange(progress, [0, 0.17], ['0vh', '-8vh'])
	const pointerEvents = useTransform(progress, value => (value < 0.12 ? 'auto' : 'none'))
	const hero = { ...HERO_FALLBACK, ...dict?.home?.hero }
	return (
		<motion.div className="intro__hero" style={{ opacity, scale, y, pointerEvents }}>
			<div className="intro__headline">
				<p className="intro__hello">
					<span aria-hidden="true">👋</span> {hero.hello}
				</p>
				<h1 className="intro__title" id="hero-title">
					<span>Bréval</span> <span className="intro__title-accent">Le Floch</span>
				</h1>
			</div>
			<div className="intro__lede">
				<p className="intro__role">
					<span aria-hidden="true" className="intro__role-dot" />
					{hero.title}
				</p>
				<p className="intro__description">{hero.description}</p>
				<div className="intro__actions">
					<Link className="a-btn a-btn--solid" href="/projects">
						{hero.ctaWork}
						<ArrowUpRight aria-hidden="true" className="h-4 w-4" />
					</Link>
					<a className="a-btn a-btn--ghost" href="#contact">
						{hero.ctaContact}
					</a>
				</div>
			</div>
		</motion.div>
	)
}

function Statement({ dict, progress }) {
	const opacity = useRange(progress, [0.17, 0.23, 0.72, 0.79], [0, 1, 1, 0])
	const y = useRange(progress, [0.17, 0.79], ['6vh', '-6vh'])
	const copy = { ...STATEMENT_FALLBACK, ...dict?.home?.statement }
	const words = parseStatement(copy.text)
	const start = 0.23
	const step = (0.66 - start) / words.length
	return (
		<motion.div className="statement" style={{ opacity, y }}>
			<p className="statement__text">
				{words.map((word, index) => (
					<Word
						key={`${word.text}-${index}`}
						progress={progress}
						range={[start + index * step, start + (index + 1.6) * step]}
						word={word}
					/>
				))}
			</p>
		</motion.div>
	)
}

/** The pinned opening: hero, then a statement revealed word by word, then the dithered wipe (drawn by the stage). */
export default function Hero({ dict }) {
	const ref = useRef(null)
	const reduced = usePrefersReducedMotion()
	const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
	return (
		<section aria-labelledby="hero-title" className="intro" id="intro" ref={ref}>
			<Stage reduced={reduced} />
			<div className="intro__pin">
				<HeroPanel dict={dict} progress={scrollYProgress} />
				<Statement dict={dict} progress={scrollYProgress} />
			</div>
		</section>
	)
}
