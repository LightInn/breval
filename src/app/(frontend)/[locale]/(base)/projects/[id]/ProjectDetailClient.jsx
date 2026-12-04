'use client'

import { motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, ArrowUpRight, Github } from 'lucide-react'
import Image from 'next/image'
import { useFormatter, useTranslations } from 'next-intl'
import { useRef } from 'react'
import Markdown from 'react-markdown'
import { DitherImage } from '@/components/Dither/dither-canvas'
import ImageWithFallback from '@/components/Global/ImageWithFallback'
import SharedContent from '@/components/Global/shared-content'
import ProjectMedia, { useLoadedImageSource } from '@/components/projects/project-media'
import { Link } from '@/i18n/navigation'

const HERO_ENTER = ['start 0.8', 'start 0.12']
const FALLBACK_IMAGE = '/projets.png'
/** The page already has its <h1>: a top-level markdown heading becomes a section heading. */
const PROSE = { h1: 'h2' }

const pad = value => String(value).padStart(2, '0')

const reveal = {
	hidden: { opacity: 0, y: 28 },
	show: index => ({ opacity: 1, y: 0, transition: { duration: 0.7, delay: index * 0.07, ease: [0.2, 0.7, 0.2, 1] } }),
}
const inView = { initial: 'hidden', whileInView: 'show', viewport: { once: true, amount: 0.25 } }

/** Main media first, then the rest of the gallery without repeating it. */
function projectImages(project) {
	const main = project?.main_media
	const media = Array.isArray(project?.media) ? project.media.filter(image => image?.url) : []
	return main?.url ? [main, ...media.filter(image => image.id !== main.id)] : media
}

/** The image's own proportions, kept within what a wide frame can show comfortably. */
function frameRatio(image, min, max) {
	const ratio = image?.width && image?.height ? image.width / image.height : 1.6
	return Math.min(max, Math.max(min, ratio))
}

function Breadcrumb({ title }) {
	const t = useTranslations('common')
	const ui = useTranslations('ui')
	return (
		<nav aria-label={ui('breadcrumb')} className="pd__crumbs">
			<ol>
				<li>
					<Link className="pd__back" href="/projects">
						<ArrowLeft aria-hidden="true" className="h-4 w-4" />
						{t('projectsTitle')}
					</Link>
				</li>
				<li aria-current="page">{title}</li>
			</ol>
		</nav>
	)
}

function ActionLink({ event, href, solid = false, children }) {
	return (
		<a
			className={solid ? 'a-btn a-btn--solid' : 'a-btn a-btn--ghost'}
			data-umami-event={event}
			data-umami-event-url={href}
			href={href}
			rel="noopener noreferrer"
			target="_blank"
		>
			{children}
		</a>
	)
}

/** Live site first; the repository beside it, or on its own as "visit project". */
function ProjectActions({ project }) {
	const t = useTranslations('common')
	const live = project.live_url
	const source = project.url && project.url !== live ? project.url : null
	if (live) {
		return (
			<div className="pd__actions">
				<ActionLink event="project live link" href={live} solid>
					{t('liveSite')}
					<ArrowUpRight aria-hidden="true" className="h-4 w-4" />
				</ActionLink>
				{source ? (
					<ActionLink event="project source link" href={source}>
						<Github aria-hidden="true" className="h-4 w-4" />
						{t('sourceCode')}
					</ActionLink>
				) : null}
			</div>
		)
	}
	if (!source) return null
	return (
		<div className="pd__actions">
			<ActionLink event="project link" href={source} solid>
				{t('visitProject')}
				<ArrowUpRight aria-hidden="true" className="h-4 w-4" />
			</ActionLink>
		</div>
	)
}

function DetailHero({ project, position, image }) {
	return (
		<section className="pd__top">
			<div className="pd__inner">
				<Breadcrumb title={project.title} />
				<header className="pd__header">
					<p className="eyebrow pd__kicker">
						{position ? (
							<span>
								<span className="font-pixel text-primary">{pad(position.index)}</span> / {pad(position.total)}
							</span>
						) : null}
						{project.category ? <span>{project.category}</span> : null}
					</p>
					<SharedContent id={project.id} kind="project" part="title">
						<h1 className="display pd__title">{project.title}</h1>
					</SharedContent>
					<div className="pd__intro">
						{project.short_description ? (
							<SharedContent id={project.id} kind="project" part="summary">
								<p className="pd__lede">{project.short_description}</p>
							</SharedContent>
						) : null}
						<ProjectActions project={project} />
					</div>
				</header>
				{image ? (
					<ProjectMedia
						className="pd__hero-media"
						from={0.92}
						interactive={false}
						lean={11}
						offset={HERO_ENTER}
						style={{ aspectRatio: frameRatio(image, 1.3, 2.1) }}
					>
						<SharedContent id={project.id} kind="project" part="image">
							<ImageWithFallback
								alt={image.alt || image.name || project.title}
								className="object-cover"
								fallbackSrc={FALLBACK_IMAGE}
								fill
								priority
								sizes="(max-width: 1320px) 100vw, 1320px"
								src={image.url}
							/>
						</SharedContent>
					</ProjectMedia>
				) : null}
			</div>
		</section>
	)
}

function MetaRow({ label, index, children }) {
	return (
		<motion.div className="pd__meta-row" custom={index} variants={reveal} {...inView}>
			<dt className="eyebrow">{label}</dt>
			<dd>{children}</dd>
		</motion.div>
	)
}

function Team({ creators }) {
	return (
		<ul className="pd__team">
			{creators.map(creator => (
				<li key={`${creator.creator}-${creator.site}`}>
					<a
						data-umami-event="creator link"
						data-umami-event-site={creator.site}
						href={`https://${creator.site}`}
						rel="noopener noreferrer"
						target="_blank"
					>
						<strong>{creator.creator}</strong>
						<span>
							{creator.site}
							<ArrowUpRight aria-hidden="true" className="h-3 w-3" />
						</span>
					</a>
				</li>
			))}
		</ul>
	)
}

function ProjectMeta({ project }) {
	const t = useTranslations('common')
	const ui = useTranslations('ui')
	const formatter = useFormatter()
	const skills = Array.isArray(project.skills) ? project.skills.filter(Boolean) : []
	const creators = Array.isArray(project.creators) ? project.creators.filter(creator => creator?.site) : []
	return (
		<dl className="pd__meta">
			{project.date ? (
				<MetaRow index={0} label={ui('projectDate')}>
					<time dateTime={String(project.date).slice(0, 10)}>
						{formatter.dateTime(new Date(project.date), { dateStyle: 'long' })}
					</time>
				</MetaRow>
			) : null}
			{project.category ? (
				<MetaRow index={1} label={ui('projectCategory')}>
					{project.category}
				</MetaRow>
			) : null}
			{skills.length > 0 ? (
				<MetaRow index={2} label={t('technologies')}>
					<ul className="pd__skills">
						{skills.map(skill => (
							<li key={skill}>{skill}</li>
						))}
					</ul>
				</MetaRow>
			) : null}
			{creators.length > 0 ? (
				<MetaRow index={3} label={t('team')}>
					<Team creators={creators} />
				</MetaRow>
			) : null}
		</dl>
	)
}

function ProjectStory({ project }) {
	const ui = useTranslations('ui')
	return (
		<section className="pd__story surface-invert">
			<div aria-hidden="true" className="dither-edge dither-edge--up dither-edge--outside" />
			<div className="pd__inner pd__story-grid">
				<aside className="pd__aside">
					<ProjectMeta project={project} />
				</aside>
				<motion.div className="pd__body" custom={1} variants={reveal} {...inView}>
					<h2 className="eyebrow pd__label">
						<span className="text-primary">●</span> {ui('description')}
					</h2>
					<div className="pd__prose">
						{project.description ? <Markdown components={PROSE}>{String(project.description)}</Markdown> : null}
					</div>
				</motion.div>
			</div>
		</section>
	)
}

function Shots({ images, title }) {
	const ui = useTranslations('ui')
	if (images.length === 0) return null
	const last = images.length - 1
	return (
		<section className="pd__gallery">
			<div className="pd__inner">
				<h2 className="eyebrow pd__label">
					<span className="text-primary">●</span> {ui('images')}
					<span className="font-pixel text-primary">{pad(images.length)}</span>
				</h2>
				<ul className="pd__shots">
					{images.map((image, index) => (
						<li data-wide={index % 3 === 0 || (index === last && index % 3 === 1)} key={image.id ?? image.url}>
							<ProjectMedia
								className="pd__shot"
								from={0.94}
								interactive={false}
								lean={8}
								style={{ aspectRatio: frameRatio(image, 0.7, 2.4) }}
							>
								<ImageWithFallback
									alt={image.alt || image.name || `${title} — ${index + 2}`}
									className="object-cover"
									fallbackSrc={FALLBACK_IMAGE}
									fill
									sizes="(max-width: 900px) 100vw, 1320px"
									src={image.url}
								/>
							</ProjectMedia>
						</li>
					))}
				</ul>
			</div>
		</section>
	)
}

function NextThumb({ next }) {
	const ref = useRef(null)
	const source = useLoadedImageSource(ref)
	return (
		<div aria-hidden="true" className="pd__next-thumb" ref={ref}>
			<SharedContent id={next.id} kind="project" part="image">
				<Image alt="" className="object-cover" fill sizes="(max-width: 900px) 80vw, 520px" src={next.image} />
			</SharedContent>
			{source ? <DitherImage src={source} /> : null}
		</div>
	)
}

function NextProject({ next }) {
	const ui = useTranslations('ui')
	if (!next) return null
	return (
		<section aria-labelledby="next-project-title" className="pd__next">
			<div className="pd__inner pd__next-grid">
				<div className="pd__next-copy">
					<p className="eyebrow pd__kicker">
						<span>
							<span className="text-primary">●</span> {ui('projectNext')}
						</span>
						<span className="font-pixel text-primary">{pad(next.index)}</span>
						{next.category ? <span>{next.category}</span> : null}
					</p>
					<h2 className="pd__next-title" id="next-project-title">
						<Link className="pd__next-link" href={`/projects/${next.slug}`} prefetch>
							<SharedContent id={next.id} kind="project" part="title">
								<span>{next.title}</span>
							</SharedContent>
						</Link>
					</h2>
					<span aria-hidden="true" className="pd__next-arrow">
						<ArrowRight className="h-6 w-6" />
					</span>
				</div>
				{next.image ? <NextThumb next={next} /> : null}
			</div>
		</section>
	)
}

export default function ProjectDetailClient({ project, position = null, next = null }) {
	const [hero, ...shots] = projectImages(project)
	return (
		<main className="pd">
			<DetailHero image={hero} position={position} project={project} />
			<ProjectStory project={project} />
			<div className="pd__after">
				<div aria-hidden="true" className="dither-edge dither-edge--down" />
				<Shots images={shots} title={project.title} />
				<NextProject next={next} />
			</div>
		</main>
	)
}
