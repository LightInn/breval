'use client'

import { useScroll, useSpring } from 'motion/react'
import * as m from 'motion/react-m'
import { useRef, useState } from 'react'

const chapters = [
	{ id: 'beginnings', nodes: ['gaming', 'blender'] },
	{ id: 'exploration', nodes: ['opensource', 'security', 'robot', 'ai', 'social'] },
	{ id: 'building', nodes: ['school', 'startups'] },
	{ id: 'today', nodes: ['current'] },
]

export default function MyJourneySection({ dict }) {
	const ref = useRef(null)
	const [active, setActive] = useState(0)
	const journey = dict.home.journey
	const editorial = journey.editorial
	const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.6', 'end 0.7'] })
	const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24 })
	return (
		<section aria-labelledby="journey-title" className="journey" id="journey">
			<div className="journey__layout">
				<header className="journey__intro">
					<p className="eyebrow">
						<span className="text-primary">●</span> {editorial.eyebrow}
					</p>
					<h2 className="display" id="journey-title">
						{journey.title}
					</h2>
					<p className="journey__description">{editorial.description}</p>
					<div aria-hidden="true" className="journey__counter">
						<span className="font-pixel">{String(active + 1).padStart(2, '0')}</span>
						<span className="eyebrow">/ {String(chapters.length).padStart(2, '0')}</span>
					</div>
				</header>
				<ol className="journey__timeline" ref={ref}>
					<m.span aria-hidden="true" className="journey__progress" style={{ scaleY: progress }} />
					{chapters.map((chapter, index) => {
						const copy = editorial.chapters[chapter.id]
						return (
							<m.li
								className="journey__chapter"
								data-active={active === index}
								key={chapter.id}
								onViewportEnter={() => setActive(index)}
								viewport={{ margin: '-45% 0px -45% 0px' }}
							>
								<m.div
									initial={{ opacity: 0, y: 32 }}
									transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
									viewport={{ once: true, amount: 0.2 }}
									whileInView={{ opacity: 1, y: 0 }}
								>
									<div className="journey__meta eyebrow">
										<span className="font-pixel text-primary">{String(index + 1).padStart(2, '0')}</span>
										<span>{copy.period}</span>
									</div>
									<h3>{copy.title}</h3>
									<p className="journey__summary">{copy.description}</p>
									<details className="journey__details">
										<summary>
											<span className="journey__closed">{editorial.readMore}</span>
											<span className="journey__opened">{editorial.readLess}</span>
											<span aria-hidden="true" className="journey__plus" />
										</summary>
										<div className="journey__stories">
											{chapter.nodes.map(id => {
												const node = journey.nodes[id]
												return (
													<article key={id}>
														<h4>{node.title}</h4>
														<p>{node.detailedDescription}</p>
														<p className="journey__technologies">{Object.values(node.technologies).join(' · ')}</p>
													</article>
												)
											})}
										</div>
									</details>
								</m.div>
							</m.li>
						)
					})}
				</ol>
			</div>
		</section>
	)
}
