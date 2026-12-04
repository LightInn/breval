'use client'

import { motion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'

const reveal = {
	hidden: { opacity: 0, y: 36 },
	show: index => ({ opacity: 1, y: 0, transition: { duration: 0.8, delay: index * 0.08, ease: [0.2, 0.7, 0.2, 1] } }),
}

export default function Contact({ dict }) {
	const copy = dict?.home?.contact || {}
	const popup = dict?.home?.hero?.contactPopup || {}
	const motionProps = { initial: 'hidden', whileInView: 'show', viewport: { once: true, amount: 0.5 } }
	const channels = [
		{
			href: 'mailto:breval.lefloch@gmail.com',
			label: popup.electronicMail || 'Electronic Mail',
			note: popup.classicApproach || 'The classic approach - 99.9% delivery rate*',
			value: 'breval.lefloch@gmail.com',
		},
		{
			href: 'https://www.linkedin.com/in/breval-lefloch/',
			label: popup.linkedInPortal || 'LinkedIn Portal',
			note: popup.businessCardsEvolve || 'Where business cards go to evolve',
			value: 'in/breval-lefloch',
			external: true,
		},
	]
	return (
		<section aria-labelledby="contact-title" className="contact" id="contact">
			<div aria-hidden="true" className="dither-edge dither-edge--down" />
			<div className="contact__inner">
				<motion.p className="eyebrow" custom={0} variants={reveal} {...motionProps}>
					<span className="text-primary">●</span> {copy.eyebrow || 'Contact'}
				</motion.p>
				<motion.h2 className="contact__title" custom={1} id="contact-title" variants={reveal} {...motionProps}>
					{copy.title || 'Let’s make something'}{' '}
					<span className="font-pixel text-primary">{copy.accent || 'together.'}</span>
				</motion.h2>
				<motion.p className="contact__boot" custom={2} variants={reveal} {...motionProps}>
					<span className="text-primary">&gt;</span>{' '}
					{popup.beepBoop || '*Beep boop* Initializing human communication channels...'}
					<i aria-hidden="true" className="cursor-block" />
				</motion.p>
				<ul className="contact__channels">
					{channels.map((channel, index) => (
						<motion.li custom={index + 3} key={channel.href} variants={reveal} {...motionProps}>
							<a href={channel.href} {...(channel.external ? { rel: 'noreferrer noopener', target: '_blank' } : {})}>
								<span className="eyebrow">{channel.label}</span>
								<span className="contact__value">{channel.value}</span>
								<span className="contact__note">{channel.note}</span>
								<ArrowUpRight aria-hidden="true" className="contact__arrow" />
							</a>
						</motion.li>
					))}
				</ul>
			</div>
		</section>
	)
}
