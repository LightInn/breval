import 'server-only'
import { cacheLife, cacheTag } from 'next/cache'
import { cache } from 'react'
import { getCMS } from '@/lib/cms'
import { getLocale } from '@/lib/get-locale'
import { readMinutes } from '@/lib/reading-time'

async function findBlogsData(locale) {
	'use cache: remote'
	cacheTag('cms:blogs')
	cacheLife({ stale: 30, revalidate: 300, expire: 3600 })
	const cms = await getCMS()
	const { docs } = await cms.find({
		collection: 'blogs',
		locale,
		fallbackLocale: 'en',
		depth: 1,
		pagination: false,
		sort: '-publishedAt',
		overrideAccess: false,
		where: { _status: { equals: 'published' } },
	})
	return docs.map(blog => ({
		id: blog.id,
		url: blog.slug,
		title: blog.title,
		publishedAt: blog.publishedAt || blog.createdAt,
		updatedAt: blog.updatedAt,
		tags: Array.isArray(blog.tags) ? blog.tags : [],
		describe: blog.describe || '',
		image: typeof blog.image === 'object' ? blog.image?.url || '' : '',
		content: blog.content || '',
		minutes: readMinutes(blog.content),
		isPublished: true,
	}))
}
const findBlogs = cache(findBlogsData)

/** List views only need the card fields: the markdown body stays on the server. */
export function withoutContent(blogs) {
	return blogs.map(({ content: _content, ...card }) => card)
}

export default async function getAllBlogs(locale) {
	return await findBlogs(locale || (await getLocale()))
}
