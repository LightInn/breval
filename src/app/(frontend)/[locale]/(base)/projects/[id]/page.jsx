import RouteArt from '@/components/Global/route-art'
export const instant = false

import { notFound } from 'next/navigation'
import { localizedAlternates } from '@/i18n/metadata'
import { getProject, getProjects } from '@/services/projects.services'
import ProjectDetailClient from './ProjectDetailClient'
export async function generateMetadata({ params }) {
	const { id, locale } = await params
	const project = await getProject(id, locale)
	if (!project) notFound()
	const alternates = localizedAlternates(`/projects/${project.slug}`, locale)
	const image = project.main_media?.url || project.media?.[0]?.url || '/logo.png'
	return {
		title: `${project.title} | Bréval Le Floch`,
		description: (project.short_description || project.description || '').slice(0, 160),
		alternates,
		openGraph: {
			title: project.title,
			url: alternates.canonical,
			locale: locale === 'fr' ? 'fr_FR' : 'en_US',
			images: [{ url: image }],
			type: 'article',
		},
	}
}

/** Where this project sits in the list, and the one that follows it (wrapping around). */
function neighbours(projects, slug) {
	const index = projects.findIndex(project => project.slug === slug)
	if (index < 0) return { position: null, next: null }
	const position = { index: index + 1, total: projects.length }
	if (projects.length < 2) return { position, next: null }
	const nextIndex = (index + 1) % projects.length
	const next = projects[nextIndex]
	return {
		position,
		next: {
			id: next.id,
			slug: next.slug,
			title: next.title,
			category: next.category || null,
			image: next.main_media?.url || next.media?.[0]?.url || null,
			index: nextIndex + 1,
		},
	}
}

export default async function ProjectDetail(props) {
	const params = await props.params
	const { id, locale } = params
	const project = await getProject(id, locale)

	// Add proper error handling
	if (!project) {
		notFound()
	}
	const { position, next } = neighbours(await getProjects(locale), project.slug)
	return (
		<>
			<ProjectDetailClient next={next} position={position} project={project} />
			<RouteArt kind="project" />
		</>
	)
}
