'use client'

import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { useScroll } from 'motion/react'
import * as m from 'motion/react-m'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { startTransition, useMemo, useRef, useState, ViewTransition } from 'react'
import { LuGithub } from 'react-icons/lu'
import SharedContent from '@/components/Global/shared-content'
import ProjectMedia from '@/components/projects/project-media'
import { Link } from '@/i18n/navigation'
import { useRange } from '@/lib/motion'

const ALL = 'All Projects'
const MAX_CATEGORIES = 6
/** The gallery repeats a four-slot rhythm: wide, narrow (dropped), narrow, wide (dropped). */
const SLOTS = ['a', 'b', 'c', 'd']

const pad = value => String(value).padStart(2, '0')

function normalizeProject(project, t, ui) {
	const skills = Array.isArray(project.skills) ? project.skills.filter(Boolean) : []
	return {
		id: project.id,
		slug: project.slug || '#',
		title: project.title || ui('untitledProject'),
		image: project.main_media?.url || project.media?.[0]?.url || '/placeholder.svg',
		summary: project.short_description || project.description || t('descriptionUnavailable'),
		category: project.category || ui('other'),
		rawCategory: project.category || null,
		year: project.date ? String(project.date).slice(0, 4) : '',
		tags: skills.slice(0, 4),
		liveUrl: project.live_url || null,
		codeUrl: project.url && project.url !== project.live_url ? project.url : null,
	}
}

function useCategories(projects) {
	return useMemo(() => {
		const counts = new Map()
		for (const { rawCategory } of projects) {
			if (rawCategory) counts.set(rawCategory, (counts.get(rawCategory) || 0) + 1)
		}
		const named = [...counts].slice(0, MAX_CATEGORIES - 1).map(([name, count]) => ({ name, count }))
		return [{ name: ALL, count: projects.length }, ...named]
	}, [projects])
}

function ListHero({ dict, count }) {
	const ref = useRef(null)
	const ui = useTranslations('ui')
	const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
	const drift = useRange(scrollYProgress, [0, 1], [0, 90])
	return (
		<header className="pl__hero" ref={ref}>
			<div className="pl__hero-copy">
				<p className="eyebrow">
					<span className="text-primary">●</span> brev.al / projects
				</p>
				<h1 className="display pl__title">
					{dict?.projects?.title || 'Gallery of'}{' '}
					<span className="font-pixel text-primary">{dict?.projects?.name || 'Projects'}</span>
				</h1>
				<p className="pl__lede">{dict?.projects?.description || 'A showcase of my creative work'}</p>
			</div>
			<m.p aria-hidden="true" className="pl__count font-pixel" style={{ y: drift }}>
				{pad(count)}
			</m.p>
			<p className="sr-only" role="status">
				{ui('projectCount', { count })}
			</p>
		</header>
	)
}

function Filters({ categories, selected, onSelect, count }) {
	const ui = useTranslations('ui')
	return (
		<div className="pl__filters">
			<fieldset className="pl__pills">
				<legend className="sr-only">{ui('projectCategory')}</legend>
				{categories.map(category => (
					<button
						aria-pressed={selected === category.name}
						className="pl__pill"
						key={category.name}
						onClick={() => onSelect(category.name)}
						type="button"
					>
						{category.name === ALL ? ui('allProjects') : category.name}
						<span aria-hidden="true" className="pl__pill-count">
							{pad(category.count)}
						</span>
					</button>
				))}
			</fieldset>
			<p aria-hidden="true" className="eyebrow pl__total">
				{ui('projectCount', { count })}
			</p>
		</div>
	)
}

function ProjectFrame({ project, featured = false }) {
	return (
		<ProjectMedia className={featured ? 'pl__media pl__media--featured' : 'pl__media'}>
			<Link aria-label={project.title} className="pl__media-link" href={`/projects/${project.slug}`} prefetch>
				<SharedContent id={project.id} kind="project" part="image">
					<Image
						alt={project.title}
						className="object-cover"
						fill
						preload={featured}
						sizes={featured ? '(max-width: 1320px) 100vw, 1320px' : '(max-width: 900px) 100vw, 760px'}
						src={project.image}
					/>
				</SharedContent>
			</Link>
		</ProjectMedia>
	)
}

function ProjectIndex({ project, index, featured = false }) {
	const t = useTranslations('common')
	return (
		<p className="eyebrow pl__index">
			<span className="font-pixel text-primary">{pad(index + 1)}</span>
			<span>{project.category}</span>
			{project.year ? <span>{project.year}</span> : null}
			{featured ? <span className="pl__badge">{t('featured')}</span> : null}
		</p>
	)
}

function ProjectTitle({ project, featured = false }) {
	return (
		<h2 className={featured ? 'pl__name pl__name--featured' : 'pl__name'}>
			<Link href={`/projects/${project.slug}`} prefetch>
				<SharedContent id={project.id} kind="project" part="title">
					<span>{project.title}</span>
				</SharedContent>
			</Link>
		</h2>
	)
}

function ProjectLinks({ project }) {
	const t = useTranslations('common')
	const ui = useTranslations('ui')
	return (
		<div className="pl__links">
			<Link className="a-link pl__open" href={`/projects/${project.slug}`}>
				{t('viewProject')}
				<ArrowRight aria-hidden="true" className="h-4 w-4" />
			</Link>
			{project.liveUrl ? (
				<a className="a-link" href={project.liveUrl} rel="noopener noreferrer" target="_blank">
					{ui('live')}
					<ArrowUpRight aria-hidden="true" className="h-4 w-4" />
				</a>
			) : null}
			{project.codeUrl ? (
				<a className="a-link" href={project.codeUrl} rel="noopener noreferrer" target="_blank">
					<LuGithub aria-hidden="true" className="h-4 w-4" />
					{ui('code')}
				</a>
			) : null}
		</div>
	)
}

function ProjectCopy({ project }) {
	return (
		<>
			<SharedContent id={project.id} kind="project" part="summary">
				<p className="pl__summary">{project.summary}</p>
			</SharedContent>
			{project.tags.length > 0 ? <p className="pl__stack">{project.tags.join(' · ')}</p> : null}
			<ProjectLinks project={project} />
		</>
	)
}

function Featured({ project }) {
	return (
		<ViewTransition default="none" enter="pl-in" exit="pl-out">
			<article className="pl__featured">
				<ProjectFrame featured project={project} />
				<div className="pl__featured-body">
					<div className="pl__featured-head">
						<ProjectIndex featured index={0} project={project} />
						<ProjectTitle featured project={project} />
					</div>
					<div className="pl__featured-copy">
						<ProjectCopy project={project} />
					</div>
				</div>
			</article>
		</ViewTransition>
	)
}

function GalleryItem({ project, index }) {
	const ref = useRef(null)
	const slot = SLOTS[(index - 1) % SLOTS.length]
	const dropped = slot === 'b' || slot === 'd'
	const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
	const drift = useRange(scrollYProgress, [0, 1], dropped ? [44, -44] : [0, 0])
	return (
		<ViewTransition default="none" enter="pl-in" exit="pl-out" update="pl-move">
			<m.li className="pl__item" data-slot={slot} ref={ref} style={{ y: drift }}>
				<ProjectFrame project={project} />
				<div className="pl__item-body">
					<ProjectIndex index={index} project={project} />
					<ProjectTitle project={project} />
					<ProjectCopy project={project} />
				</div>
			</m.li>
		</ViewTransition>
	)
}

function Gallery({ projects }) {
	if (projects.length === 0) return null
	return (
		<section className="pl__gallery surface-invert">
			<div aria-hidden="true" className="dither-edge dither-edge--up dither-edge--outside" />
			<ol className="pl__grid">
				{projects.map((project, index) => (
					<GalleryItem index={index + 1} key={project.id ?? project.slug} project={project} />
				))}
			</ol>
			<div aria-hidden="true" className="dither-edge dither-edge--up" />
		</section>
	)
}

export default function ProjectClient({ projects = [], dict }) {
	const t = useTranslations('common')
	const ui = useTranslations('ui')
	const [selected, setSelected] = useState(ALL)
	const all = useMemo(
		() => (Array.isArray(projects) ? projects.map(project => normalizeProject(project, t, ui)) : []),
		[projects, t, ui]
	)
	const categories = useCategories(all)
	const visible = selected === ALL ? all : all.filter(project => project.rawCategory === selected)
	const [featured, ...rest] = visible
	const onSelect = category => startTransition(() => setSelected(category))
	return (
		<main className="pl">
			<section className="pl__top">
				<div className="pl__inner">
					<ListHero count={visible.length} dict={dict} />
					<Filters categories={categories} count={visible.length} onSelect={onSelect} selected={selected} />
					{featured ? (
						<Featured key={featured.id ?? featured.slug} project={featured} />
					) : (
						<p className="pl__empty">{ui('emptyProjects')}</p>
					)}
				</div>
			</section>
			<Gallery projects={rest} />
		</main>
	)
}
