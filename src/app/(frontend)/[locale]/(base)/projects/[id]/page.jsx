import RouteArt from '@/components/Global/route-art'
export const instant = false

import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import JsonLd from '@/components/Global/json-ld'
import { pageMetadata } from '@/i18n/metadata'
import { absoluteUrl, breadcrumbList, PERSON } from '@/lib/json-ld'
import { getProject, getProjects } from '@/services/projects.services'
import ProjectDetailClient from './ProjectDetailClient'
export async function generateMetadata({ params }) {
	const { id, locale } = await params
	const project = await getProject(id, locale)
	if (!project) notFound()
	const image = project.main_media?.url || project.media?.[0]?.url
	return pageMetadata({
		pathname: `/projects/${project.slug}`,
		locale,
		title: project.title,
		description: summary(project),
		images: image ? [{ url: absoluteUrl(image), alt: project.title }] : undefined,
	})
}

const summary = project => (project.short_description || project.description || '').slice(0, 160)

function projectGraph(project, locale, listName) {
	const url = absoluteUrl(`/${locale}/projects/${project.slug}`)
	const image = project.main_media?.url || project.media?.[0]?.url
	return [
		{
			'@type': 'CreativeWork',
			'@id': `${url}#work`,
			name: project.title,
			description: summary(project),
			url,
			inLanguage: locale,
			creator: { '@id': PERSON['@id'] },
			...(image ? { image: absoluteUrl(image) } : {}),
		},
		PERSON,
		breadcrumbList([
			{ name: listName, path: `/${locale}/projects` },
			{ name: project.title, path: `/${locale}/projects/${project.slug}` },
		]),
	]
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
	const t = await getTranslations({ locale, namespace: 'common' })
	return (
		<>
			<JsonLd graph={projectGraph(project, locale, t('projectsTitle'))} />
			<ProjectDetailClient next={next} position={position} project={project} />
			<RouteArt kind="project" />
		</>
	)
}
