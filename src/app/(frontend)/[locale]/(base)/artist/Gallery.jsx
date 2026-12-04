'use client'

import { motion, useMotionValue, useScroll, useSpring } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { useRef } from 'react'
import { DitherVeil } from '@/components/Dither/dither-canvas'
import SakuraDiorama from '@/components/Dither/sakura-diorama'
import { Link } from '@/i18n/navigation'
import { useRange } from '@/lib/motion'

// The pieces themselves are historical and live untouched under /experiment/*.
const exhibits = [
	{
		id: 'avatar',
		image: '/experiments/about/thumb.webp',
		href: '/experiment/about',
		medium: ['SVG', 'Pointer', 'Animation'],
	},
	{
		id: 'slime',
		image: '/experiments/slime/thumb.webp',
		href: '/experiment/slime',
		medium: ['Canvas', 'Procedural', 'Simulation'],
	},
	{ id: 'crow', image: '/experiments/crow/crow.png', href: '/experiment/crow', medium: ['Three.js', '3D', 'Scroll'] },
]
const TITLE = /^(.*?)\s+(\S+)$/
const pad = value => String(value).padStart(2, '0')

function Frame({ exhibit, title }) {
	const tiltX = useSpring(useMotionValue(0), { stiffness: 140, damping: 18 })
	const tiltY = useSpring(useMotionValue(0), { stiffness: 140, damping: 18 })
	const onMove = event => {
		const rect = event.currentTarget.getBoundingClientRect()
		tiltY.set(((event.clientX - rect.left) / rect.width - 0.5) * 9)
		tiltX.set(((event.clientY - rect.top) / rect.height - 0.5) * -9)
	}
	const onLeave = () => {
		tiltX.set(0)
		tiltY.set(0)
	}
	return (
		<div className="gallery__hang">
			<motion.div
				className="gallery__frame"
				onPointerLeave={onLeave}
				onPointerMove={onMove}
				style={{ rotateX: tiltX, rotateY: tiltY }}
			>
				<Link aria-label={title} className="gallery__canvas" href={exhibit.href}>
					<Image alt="" className="object-cover" fill sizes="(max-width: 900px) 90vw, 46vw" src={exhibit.image} />
					<DitherVeil cell={5} duration={1400} />
				</Link>
			</motion.div>
		</div>
	)
}

function Exhibit({ exhibit, index, t }) {
	const ref = useRef(null)
	const title = t(`${exhibit.id}Title`)
	const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'start 0.35'] })
	const scale = useRange(scrollYProgress, [0, 1], [0.88, 1])
	const y = useRange(scrollYProgress, [0, 1], ['8%', '0%'])
	return (
		<li className="gallery__bay" ref={ref}>
			<motion.div style={{ scale, y }}>
				<Frame exhibit={exhibit} title={title} />
			</motion.div>
			<div className="gallery__label">
				<p className="eyebrow">
					<span className="font-pixel text-primary">{pad(index + 1)}</span> {exhibit.medium.join(' · ')}
				</p>
				<h2>{title}</h2>
				<p className="gallery__text">{t(`${exhibit.id}Description`)}</p>
				<p className="gallery__hint">{t(`${exhibit.id}Interaction`)}</p>
				<Link className="a-btn a-btn--solid" href={exhibit.href}>
					{t('launch')}
					<ArrowUpRight aria-hidden="true" className="h-4 w-4" />
				</Link>
			</div>
		</li>
	)
}

/** The gallery: the sakura tree as an opening piece, then one framed work per row on a paper wall. */
export default function Gallery() {
	const t = useTranslations('ui')
	const [, head, accent] = t('artTitle').match(TITLE) || [null, t('artTitle'), '']
	return (
		<main className="gallery">
			<header className="gallery__intro">
				<div className="gallery__heading">
					<p className="eyebrow">
						<span className="text-primary">●</span> brev.al / art
					</p>
					<h1 className="display">
						{head}
						{accent ? ' ' : null}
						{accent ? <span className="font-pixel text-primary">{accent}</span> : null}
					</h1>
					<p className="gallery__lede">{t('artDescription')}</p>
				</div>
				<SakuraDiorama className="gallery__tree" view="tree" />
			</header>

			<section aria-label={t('artTitle')} className="gallery__wall surface-invert">
				<div aria-hidden="true" className="dither-edge dither-edge--up dither-edge--outside" />
				<ol>
					{exhibits.map((exhibit, index) => (
						<Exhibit exhibit={exhibit} index={index} key={exhibit.id} t={t} />
					))}
				</ol>
			</section>
			<div aria-hidden="true" className="dither-edge dither-edge--down" />
		</main>
	)
}
