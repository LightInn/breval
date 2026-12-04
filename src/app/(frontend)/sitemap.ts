import type { MetadataRoute } from 'next'
import { connection } from 'next/server'
import { type Locale, locales } from '@/i18n/locales'
import { getPathname } from '@/i18n/navigation'
import { getCMS } from '@/lib/cms'
import { tagSlug } from '@/lib/tag-slug'
import siteMetadata from '@/utils/siteMetaData'

const absolute = (path: string, locale: Locale) =>
	new URL(getPathname({ locale, href: path }), siteMetadata.siteUrl).href

/** One entry per locale, each listing every language version plus x-default. */
function pushLocalized(entries: MetadataRoute.Sitemap, route: string) {
	const urls = Object.fromEntries(locales.map(locale => [locale, absolute(route, locale)]))
	const languages = { ...urls, 'x-default': urls.en }
	for (const locale of locales) entries.push({ url: urls[locale], alternates: { languages } })
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
	await connection()
	const cms = await getCMS()
	const entries: MetadataRoute.Sitemap = []
	for (const route of [
		'/',
		'/projects',
		'/blog',
		'/artist',
		'/privacy',
		'/terms',
		'/experiment/about',
		'/experiment/crow',
		'/experiment/slime',
	]) {
		pushLocalized(entries, route)
	}
	const documents = new Map<string, { languages: Record<string, string>; updatedAt: string }>()
	const results = await Promise.all(
		locales.flatMap(locale =>
			(['blogs', 'projects'] as const).map(async collection => {
				const result = await cms.find({
					collection,
					locale,
					fallbackLocale: 'en',
					pagination: false,
					depth: 0,
					overrideAccess: false,
					where: { _status: { equals: 'published' } },
				})
				return result.docs.map(doc => ({
					key: `${collection}:${doc.id}`,
					locale,
					url: absolute(
						`${collection === 'blogs' ? '/blog/articles/' : '/projects/'}${encodeURIComponent(doc.slug)}`,
						locale
					),
					updatedAt: doc.updatedAt,
					tags: 'tags' in doc && Array.isArray(doc.tags) ? (doc.tags as string[]) : [],
				}))
			})
		)
	)
	for (const doc of results.flat()) {
		const entry = documents.get(doc.key) || { languages: {}, updatedAt: doc.updatedAt }
		entry.languages[doc.locale] = doc.url
		documents.set(doc.key, entry)
	}
	for (const entry of documents.values()) {
		const languages = { ...entry.languages, 'x-default': entry.languages.en || Object.values(entry.languages)[0] }
		for (const url of Object.values(entry.languages))
			entries.push({ url, lastModified: entry.updatedAt, alternates: { languages } })
	}
	// Blog categories: one page per tag that has a published article.
	const tags = new Set(results.flat().flatMap(doc => doc.tags.map(tagSlug)))
	for (const tag of [...tags].filter(Boolean).sort()) pushLocalized(entries, `/blog/categories/${tag}`)
	return entries
}
