'use client'

import { ArrowUpRight } from 'lucide-react'
import { useMotionValue, useScroll, useSpring, useTransform } from 'motion/react'
import * as m from 'motion/react-m'
import Image from 'next/image'
import { useMemo, useRef } from 'react'
import { LuGithub } from 'react-icons/lu'
import { MuxelImage } from '@/components/Dither/muxel-image'
import SharedContent from '@/components/Global/shared-content'
import { Link } from '@/i18n/navigation'
import { useRange } from '@/lib/motion'

const isLink = value => Boolean(value) && value !== '#'

function ProjectMedia({ project }) {
	const ref = useRef(null)
	const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'start 0.3'] })
	const scale = useRange(scrollYProgress, [0, 1], [0.86, 1])
	const lift = useRange(scrollYProgress, [0, 1], [14, 0])
	const tiltX = useSpring(useMotionValue(0), { stiffness: 140, damping: 18 })
	const tiltY = useSpring(useMotionValue(0), { stiffness: 140, damping: 18 })
	const rotateX = useTransform([lift, tiltX], ([a, b]) => a + b)
	const onMove = event => {
		const rect = event.currentTarget.getBoundingClientRect()
		tiltY.set(((event.clientX - rect.left) / rect.width - 0.5) * 7)
		tiltX.set(((event.clientY - rect.top) / rect.height - 0.5) * -7)
	}
	const onLeave = () => {
		tiltX.set(0)
		tiltY.set(0)
	}
	return (
		<div className="work__stage" ref={ref}>
			<m.div
				className="work__media"
				onPointerLeave={onLeave}
				onPointerMove={onMove}
				style={{ scale, rotateX, rotateY: tiltY }}
			>
				<Link aria-label={project.title} className="absolute inset-0" href={`/projects/${project.slug}`} prefetch>
					<SharedContent id={project.id} kind="project" part="image">
						<Image
							alt={project.title}
							className="object-cover"
							fill
							sizes="(max-width: 1024px) 100vw, 760px"
							src={project.image || '/placeholder.svg'}
						/>
					</SharedContent>
				</Link>
				<MuxelImage />
			</m.div>
		</div>
	)
}

function ProjectRow({ project, index, dict }) {
	const copy = dict?.home?.projects || {}
	return (
		<li className="work__row">
			<ProjectMedia project={project} />
			<div className="work__meta">
				<p className="eyebrow work__index">
					<span className="font-pixel text-primary">{String(index + 1).padStart(2, '0')}</span>
					<span>{project.category}</span>
					{project.featured && <span className="work__badge">{copy.featuredBadge || 'Featured'}</span>}
				</p>
				<Link href={`/projects/${project.slug}`} prefetch>
					<SharedContent id={project.id} kind="project" part="title">
						<h3 className="work__title">{project.title}</h3>
					</SharedContent>
				</Link>
				<SharedContent id={project.id} kind="project" part="summary">
					<p className="work__summary">{project.description}</p>
				</SharedContent>
				<ul className="work__tags">
					{project.tags.map(tag => (
						<li key={tag}>{tag}</li>
					))}
				</ul>
				<div className="work__links">
					{isLink(project.demo) && (
						<a className="a-link" href={project.demo} rel="noreferrer noopener" target="_blank">
							{copy.viewDemo || 'View Demo'}
							<ArrowUpRight aria-hidden="true" className="h-4 w-4" />
						</a>
					)}
					{isLink(project.github) && (
						<a className="a-link" href={project.github} rel="noreferrer noopener" target="_blank">
							<LuGithub aria-hidden="true" className="h-4 w-4" />
							{copy.viewCode || 'View Code'}
						</a>
					)}
				</div>
			</div>
		</li>
	)
}

export default function Projects({ dict, projects: sourceProjects = [] }) {
	const ref = useRef(null)
	const copy = dict?.home?.projects || {}
	const projects = useMemo(
		() => sourceProjects.map((project, index) => normalizeProject(project, index, dict)),
		[sourceProjects, dict]
	)
	const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.5', 'end 0.8'] })
	const rail = useSpring(scrollYProgress, { stiffness: 120, damping: 24 })
	return (
		<section aria-labelledby="projects-title" className="work surface-invert" data-stage-cover id="projects" ref={ref}>
			<div className="work__inner">
				<header className="work__header">
					<p className="eyebrow">
						<span className="text-primary">●</span> {copy.eyebrow || 'Selected work'}
					</p>
					<h2 className="display" id="projects-title">
						{copy.title || 'My Best'} <span className="font-pixel text-primary">{copy.name || 'Projects'}</span>
					</h2>
					<p className="work__lede">
						{copy.description ||
							'A showcase of my creative work and technical projects. Each project represents a unique challenge and a learning experience.'}
					</p>
				</header>

				<div className="work__body">
					<div aria-hidden="true" className="work__rail">
						<m.span style={{ scaleY: rail }} />
					</div>
					{projects.length > 0 ? (
						<ol className="work__list">
							{projects.map((project, index) => (
								<ProjectRow dict={dict} index={index} key={project.id ?? project.slug} project={project} />
							))}
						</ol>
					) : (
						<p className="work__empty">{copy.noProjectsAvailable || 'No projects available at the moment.'}</p>
					)}
				</div>

				<div className="work__more">
					<p className="display">{copy.more || 'There is more on the shelf.'}</p>
					<Link className="a-btn a-btn--solid" href="/projects">
						{copy.seeMore || 'See More'}
						<ArrowUpRight aria-hidden="true" className="h-4 w-4" />
					</Link>
				</div>
			</div>
		</section>
	)
}

function normalizeProject(project, index, dict) {
	const copy = dict?.home?.projects || {}
	const fallbackTag = copy.defaultTagWebDev || 'Web Development'
	return {
		id: project.id,
		slug: project.slug,
		image: project.main_media?.url || project.media?.[0]?.url || '/placeholder.svg',
		description:
			project.short_description || project.description || copy.descriptionNotAvailable || 'Description not available.',
		category: project.category || fallbackTag,
		title: project.title || copy.untitledProject || 'Untitled project',
		demo: project.live_url || '#',
		github: project.url || '#',
		// The first project (highest automatic priority) is featured.
		featured: index === 0,
		tags: projectTags(project.skills, fallbackTag),
	}
}

function projectTags(skills, fallback) {
	if (Array.isArray(skills)) return skills.slice(0, 4)
	if (typeof skills !== 'string' || !skills) return [fallback]
	try {
		const parsed = JSON.parse(skills)
		return Array.isArray(parsed) ? parsed.slice(0, 4) : [fallback]
	} catch {
		return skills
			.split(',')
			.map(value => value.trim())
			.filter(Boolean)
			.slice(0, 4)
	}
}
