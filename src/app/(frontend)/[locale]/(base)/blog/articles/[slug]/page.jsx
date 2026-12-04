import RouteArt from '@/components/Global/route-art'
export const instant = false

import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { pageMetadata } from '@/i18n/metadata'
import { absoluteUrl, breadcrumbList, PERSON } from '@/lib/json-ld'
import getAllBlogs, { withoutContent } from '@/services/blog.services'
import siteMetadata from '@/utils/siteMetaData'
import BlogPageClient from './BlogPageClient'

function articleImage(blog) {
	return new URL(blog.image || siteMetadata.socialBanner || '/logo.png', siteMetadata.siteUrl).href
}

export default async function BlogPage({ params }) {
	const { slug, locale } = await params
	const allBlogs = await getAllBlogs(locale)
	const blog = allBlogs.find(article => article.url === slug)
	if (!blog) notFound()
	const similarArticles = withoutContent(
		allBlogs.filter(article => article.url !== blog.url && article.tags.some(tag => blog.tags.includes(tag)))
	)
	const t = await getTranslations({ locale, namespace: 'common' })
	const url = absoluteUrl(`/${locale}/blog/articles/${blog.url}`)
	const jsonLd = {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'BlogPosting',
				'@id': `${url}#article`,
				headline: blog.title,
				description: blog.describe,
				image: [articleImage(blog)],
				datePublished: blog.publishedAt,
				dateModified: blog.updatedAt || blog.publishedAt,
				inLanguage: locale,
				url,
				mainEntityOfPage: url,
				author: { '@id': PERSON['@id'] },
				publisher: { '@id': PERSON['@id'] },
			},
			PERSON,
			breadcrumbList([
				{ name: t('blogTitle'), path: `/${locale}/blog` },
				{ name: blog.title, path: `/${locale}/blog/articles/${blog.url}` },
			]),
		],
	}
	return (
		<>
			{<BlogPageClient blog={blog} jsonLd={jsonLd} similarArticles={similarArticles} />}
			<RouteArt kind="article" />
		</>
	)
}

export async function generateMetadata({ params }) {
	const { slug, locale } = await params
	const blogs = await getAllBlogs(locale)
	const blog = blogs.find(article => article.url === slug)
	if (!blog) notFound()
	const [english, french] = await Promise.all([getAllBlogs('en'), getAllBlogs('fr')])
	const paths = {
		en: `/blog/articles/${english.find(article => article.id === blog.id)?.url || blog.url}`,
		fr: `/blog/articles/${french.find(article => article.id === blog.id)?.url || blog.url}`,
	}
	return pageMetadata({
		pathname: `/blog/articles/${blog.url}`,
		locale,
		paths,
		title: blog.title,
		description: blog.describe,
		type: 'article',
		images: [{ url: articleImage(blog), alt: blog.title }],
		article: {
			authors: [siteMetadata.author],
			publishedTime: blog.publishedAt,
			modifiedTime: blog.updatedAt || blog.publishedAt,
		},
	})
}
