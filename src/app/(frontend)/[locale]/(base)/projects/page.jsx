import { unstable_rethrow } from 'next/navigation'
import { Suspense } from 'react'
import LocalizedText from '@/components/Global/localized-text'
import RouteArt from '@/components/Global/route-art'
import { sectionMetadata } from '@/i18n/metadata'
import { getDictionary } from '@/lib/get-dictionary'
import { getProjects } from '@/services/projects.services' // Make sure this path is correct
import ProjectClient from './ProjectClient' // The new client component

async function ProjectsContent({ params }) {
	try {
		const { locale } = await params
		const dict = await getDictionary(locale)
		const projectsData = await getProjects(locale)
		// getProjects directly returns the array of projects (data.data)
		const projects = Array.isArray(projectsData) ? projectsData : []
		if (!Array.isArray(projectsData)) {
			console.warn('getProjects did not return an array as expected. Received:', projectsData)
		}
		return (
			<Suspense fallback={<ProjectSkeleton />}>
				<ProjectClient dict={dict} projects={projects} />
			</Suspense>
		)
	} catch (error) {
		unstable_rethrow(error)
		console.error('Error fetching projects in ProjectsPage:', error)
		return (
			<main className="pl">
				<section className="pl__top">
					<div className="pl__inner pl__state">
						<p className="eyebrow">
							<span className="text-primary">●</span> brev.al / projects
						</p>
						<h1 className="display pl__title">
							<LocalizedText id="errorProjects" />
						</h1>
						<p className="pl__lede">
							<LocalizedText id="tryAgain" />
						</p>
					</div>
				</section>
			</main>
		)
	}
}

/** Same silhouette as the loaded page: title block, filter pills, one large frame. */
function ProjectSkeleton() {
	return (
		<main aria-busy="true" className="pl">
			<section className="pl__top">
				<div className="pl__inner pl__skeleton">
					<div className="pl__bone pl__bone--title" />
					<div className="pl__bone pl__bone--text" />
					<div className="pl__bone-row">
						{['a', 'b', 'c', 'd'].map(key => (
							<div className="pl__bone pl__bone--pill" key={key} />
						))}
					</div>
					<div className="pl__bone pl__bone--media" />
				</div>
			</section>
		</main>
	)
}

export async function generateMetadata({ params }) {
	return sectionMetadata('/projects', (await params).locale, 'projectsTitle')
}

export default function ProjectsPage(props) {
	return (
		<>
			{
				<Suspense fallback={<ProjectSkeleton />}>
					<ProjectsContent {...props} />
				</Suspense>
			}
			<RouteArt kind="projects" />
		</>
	)
}
