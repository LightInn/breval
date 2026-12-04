'use client'

import { motion, useScroll } from 'framer-motion'
import { ArrowUpRight, FileDown, Github, Linkedin } from 'lucide-react'
import Image from 'next/image'
import { useRef } from 'react'
import { DitherImage } from '@/components/Dither/dither-canvas'
import { useRange } from '@/lib/motion'

const PORTRAIT = '/home/breval_long_wood.webp'

function useRoles(dict) {
	const roles = dict?.home?.about?.roles || {}
	return [
		{
			name: 'ForVoyez',
			url: 'https://forvoyez.com',
			title: roles.ctoForvoyez || 'CTO of the startup',
			description: roles.forvoyezDesc || 'image meta-description generation platform',
		},
		{
			name: 'My-Makeup',
			url: 'https://my-makeup.fr',
			title: roles.coFounderMakeup || 'Co-founder of',
			description: roles.makeupDesc || 'a platform to list professional makeup artists',
		},
		{
			name: 'ForMenu',
			url: 'https://formenu.fr',
			title: roles.ctoFormenu || 'CTO of the startup',
			description: roles.formenuDesc || 'a digital map website for restaurants',
		},
		{
			name: 'ForHives',
			url: 'https://forhives.fr',
			title: roles.coFounderForHives || 'Co-founder of',
			description: roles.forHivesDesc || 'a networking platform for freelancers and businesses',
		},
	]
}

const reveal = {
	hidden: { opacity: 0, y: 28 },
	show: index => ({ opacity: 1, y: 0, transition: { duration: 0.7, delay: index * 0.07, ease: [0.2, 0.7, 0.2, 1] } }),
}

export default function About({ dict }) {
	const ref = useRef(null)
	const copy = dict?.home?.about || {}
	const roles = useRoles(dict)
	const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
	const portraitY = useRange(scrollYProgress, [0, 1], ['7%', '-7%'])
	const motionProps = { initial: 'hidden', whileInView: 'show', viewport: { once: true, amount: 0.4 } }
	return (
		<section aria-labelledby="about-title" className="about" id="about" ref={ref}>
			<div aria-hidden="true" className="dither-edge dither-edge--down" />
			<div className="about__inner">
				<div className="about__copy">
					<motion.p className="eyebrow" custom={0} variants={reveal} {...motionProps}>
						<span className="text-primary">●</span> {copy.eyebrow || 'About'}
					</motion.p>
					<motion.h2 className="display" custom={1} id="about-title" variants={reveal} {...motionProps}>
						{copy.greeting || 'Hello, my name is'}{' '}
						<span className="font-pixel text-primary">{copy.name || 'Bréval Le Floch'}</span>
					</motion.h2>
					<motion.p className="about__text" custom={2} variants={reveal} {...motionProps}>
						{copy.description1 ||
							'I am a work-study student living in Nantes. From a young age, I have been very fascinated by the infinite possibilities of computers and new technologies.'}
					</motion.p>
					<motion.p className="about__text about__text--muted" custom={3} variants={reveal} {...motionProps}>
						{copy.description2 ||
							'As I continue to learn and explore this ever-evolving universe, I am motivated by my passion for discovering new worlds and their new rules.'}
					</motion.p>

					<ul className="about__roles">
						{roles.map((role, index) => (
							<motion.li custom={index} key={role.name} variants={reveal} {...motionProps}>
								<a href={role.url} rel="noreferrer noopener" target="_blank">
									<span className="eyebrow">{String(index + 1).padStart(2, '0')}</span>
									<span className="about__role-text">
										<span className="about__role-title">{role.title}</span> <strong>{role.name}</strong>
										<span className="about__role-desc">{role.description}</span>
									</span>
									<ArrowUpRight aria-hidden="true" className="h-4 w-4" />
								</a>
							</motion.li>
						))}
					</ul>

					<div className="about__actions">
						<a
							className="a-btn a-btn--ghost"
							href="https://github.com/LightInn/"
							rel="noreferrer noopener"
							target="_blank"
						>
							<Github aria-hidden="true" className="h-4 w-4" />
							{copy.githubButton || 'GitHub'}
						</a>
						<a
							className="a-btn a-btn--ghost"
							href="https://www.linkedin.com/in/breval-lefloch/"
							rel="noreferrer noopener"
							target="_blank"
						>
							<Linkedin aria-hidden="true" className="h-4 w-4" />
							{copy.linkedinButton || 'LinkedIn'}
						</a>
						<a className="a-btn a-btn--solid" download href="/Resume.pdf">
							<FileDown aria-hidden="true" className="h-4 w-4" />
							{copy.downloadResume || 'Resume'}
						</a>
					</div>
				</div>

				<div className="about__visual">
					<motion.figure className="about__portrait" style={{ y: portraitY }}>
						<Image
							alt="Bréval Le Floch"
							className="object-cover"
							fill
							sizes="(max-width: 1024px) 80vw, 420px"
							src={PORTRAIT}
						/>
						<DitherImage src={PORTRAIT} />
						<figcaption>
							<span className="font-pixel">BRÉVAL LE FLOCH</span>
							<span className="eyebrow">{copy.creativeDeveloperImage || 'Creative Developer'}</span>
						</figcaption>
					</motion.figure>
				</div>
			</div>
		</section>
	)
}
