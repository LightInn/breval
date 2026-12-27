'use client'

import { ArrowUpRight } from 'lucide-react'
import { useScroll } from 'motion/react'
import * as m from 'motion/react-m'
import Image from 'next/image'
import { useRef } from 'react'
import { MuxelImage } from '@/components/Dither/muxel-image'
import SakuraDiorama from '@/components/Dither/sakura-diorama'
import { Link } from '@/i18n/navigation'
import { useRange } from '@/lib/motion'

const experiments = [
	{ id: 'avatar', image: '/experiments/about/thumb.webp', href: '/experiment/about', tags: ['SVG', 'Pointer'] },
	{ id: 'slime', image: '/experiments/slime/thumb.webp', href: '/experiment/slime', tags: ['Canvas', 'Procedural'] },
	{ id: 'crow', image: '/experiments/crow/crow.png', href: '/experiment/crow', tags: ['Three.js', 'Scroll'] },
]
const fallback = {
	avatarTitle: 'My avatar',
	avatarDescription: 'A vector avatar that reacts to mouse movements.',
	slimeTitle: 'Slime simulation',
	slimeDescription: 'Procedural art with a generative slime simulation.',
	crowTitle: 'Crow companion',
	crowDescription: 'A handcrafted 3D bird that responds to scrolling.',
}

export default function Playground({ dict }) {
	const ref = useRef(null)
	const ui = { ...fallback, ...dict?.ui }
	const copy = dict?.home?.play || {}
	const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
	const drift = [
		useRange(scrollYProgress, [0, 1], ['10%', '-10%']),
		useRange(scrollYProgress, [0, 1], ['26%', '-26%']),
		useRange(scrollYProgress, [0, 1], ['2%', '-16%']),
	]
	const tilt = [
		useRange(scrollYProgress, [0, 1], [-5, 2]),
		useRange(scrollYProgress, [0, 1], [3, -3]),
		useRange(scrollYProgress, [0, 1], [6, -1]),
	]
	return (
		<section aria-labelledby="play-title" className="play surface-invert" data-stage-cover id="art" ref={ref}>
			<div aria-hidden="true" className="dither-edge dither-edge--up dither-edge--outside" />
			<div className="play__inner">
				<div className="play__top">
					<header className="play__header">
						<p className="eyebrow">
							<span className="text-primary">●</span> {copy.eyebrow || 'Playground'}
						</p>
						<h2 className="display" id="play-title">
							{ui.artTitle || 'Art experiments'}
						</h2>
						<p className="play__lede">
							{ui.artDescription ||
								'Creative coding, generative art and interactive experiences. Explore each universe.'}
						</p>
						<Link className="a-btn a-btn--ghost" href="/artist">
							{copy.cta || 'Enter the gallery'}
							<ArrowUpRight aria-hidden="true" className="h-4 w-4" />
						</Link>
					</header>
					<SakuraDiorama className="play__tree" view="crow" />
				</div>
				<ul className="play__wall">
					{experiments.map((experiment, index) => (
						<m.li className="play__card" key={experiment.id} style={{ y: drift[index], rotate: tilt[index] }}>
							<Link href={experiment.href}>
								<div className="play__media">
									<Image
										alt=""
										className="object-cover"
										fill
										sizes="(max-width: 768px) 80vw, 360px"
										src={experiment.image}
									/>
									<MuxelImage host=".play__card" />
								</div>
								<div className="play__caption">
									<p className="eyebrow">
										<span className="font-pixel text-primary">{String(index + 1).padStart(2, '0')}</span>
										{experiment.tags.join(' · ')}
									</p>
									<h3>{ui[`${experiment.id}Title`]}</h3>
									<p>{ui[`${experiment.id}Description`]}</p>
								</div>
							</Link>
						</m.li>
					))}
				</ul>
			</div>
		</section>
	)
}
