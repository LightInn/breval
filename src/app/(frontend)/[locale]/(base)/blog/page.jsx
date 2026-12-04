import { unstable_rethrow } from 'next/navigation'
import { Suspense } from 'react'
import LocalizedText from '@/components/Global/localized-text'
import RouteArt from '@/components/Global/route-art'
import { sectionMetadata } from '@/i18n/metadata'
import getAllBlogs, { withoutContent } from '@/services/blog.services'
import BlogClient from './BlogClient'

async function BlogsContent({ params }) {
	try {
		const { locale } = await params
		const allBlogs = await getAllBlogs(locale)
		const blogs = Array.isArray(allBlogs) ? withoutContent(allBlogs) : []
		if (!Array.isArray(allBlogs)) {
			console.warn('getAllBlogs did not return an array as expected. Received:', allBlogs)
		}
		return (
			<Suspense fallback={<BlogSkeleton />}>
				<BlogClient blogs={blogs} />
			</Suspense>
		)
	} catch (error) {
		unstable_rethrow(error)
		console.error('Error fetching blogs in BlogPage:', error)
		return (
			<main className="blog">
				<div className="blog__inner">
					<header className="blog-head">
						<p className="eyebrow">
							<span className="text-primary">●</span> brev.al / blog
						</p>
						<h1 className="display">
							<LocalizedText id="errorArticles" />
						</h1>
						<p className="blog-head__lede" role="alert">
							<LocalizedText id="tryAgain" />
						</p>
					</header>
				</div>
			</main>
		)
	}
}

/** Mirrors the page: a title block, the featured article and a few index rows. */
function BlogSkeleton() {
	return (
		<div aria-busy="true" className="blog blog-skeleton">
			<div className="blog__inner">
				<div className="blog-head">
					<span className="blog-skeleton__bar" style={{ width: 120, height: 12 }} />
					<span
						className="blog-skeleton__bar"
						style={{ width: 'min(100%, 760px)', height: 'clamp(44px, 7vw, 108px)' }}
					/>
					<span className="blog-skeleton__bar" style={{ width: 'min(100%, 420px)', height: 18 }} />
				</div>
				<div className="blog-feature">
					<div className="blog-feature__copy">
						<span className="blog-skeleton__bar" style={{ width: 200, height: 12 }} />
						<span className="blog-skeleton__bar" style={{ width: '90%', height: 56 }} />
						<span className="blog-skeleton__bar" style={{ width: '70%', height: 18 }} />
					</div>
					<div className="blog-feature__stage">
						<div className="blog-feature__media blog-skeleton__bar" />
					</div>
				</div>
			</div>
		</div>
	)
}

export async function generateMetadata({ params }) {
	return sectionMetadata('/blog', (await params).locale, 'blogTitle')
}

export default function BlogPage(props) {
	return (
		<>
			{
				<Suspense fallback={<BlogSkeleton />}>
					<BlogsContent {...props} />
				</Suspense>
			}
			<RouteArt kind="blog" />
		</>
	)
}
