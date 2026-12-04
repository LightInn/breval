import { Suspense } from 'react'
import About from '@/components/Home/about'
import Contact from '@/components/Home/contact'
import Hero from '@/components/Home/hero'
import MyJourneySection from '@/components/Home/journey'
import Playground from '@/components/Home/playground'
import Projects from '@/components/Home/projects'
import LoadingScreen from '@/components/loading-screen'
import { getDictionary } from '@/lib/get-dictionary'
import { getFeaturedProjects } from '@/services/projects.services'
export default async function HomeContent({ params }) {
	const { locale } = await params
	const [dict, projects] = await Promise.all([getDictionary(locale), getFeaturedProjects(locale)])
	return (
		<main className="home relative min-h-screen bg-background text-foreground">
			<Suspense fallback={<LoadingScreen dict={dict} />}>
				<Hero dict={dict} />
				<Projects dict={dict} projects={projects} />
				<About dict={dict} />
				<MyJourneySection dict={dict} />
				<Playground dict={dict} />
				<Contact dict={dict} />
			</Suspense>
		</main>
	)
}
