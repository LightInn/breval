import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import siteMetadata from '@/utils/siteMetaData'
import { type Locale, locales } from './locales'
import { getPathname } from './navigation'

export const SITE_NAME = 'Bréval Le Floch'
/** Root layout title template: pages give their own title, the suffix is added once. */
export const TITLE_TEMPLATE = `%s | ${SITE_NAME}`

type OgImage = { url: string; width?: number; height?: number; alt?: string }
type MetaKey =
	| 'metadataHome'
	| 'metadataDescription'
	| 'blogTitle'
	| 'metadataBlogDescription'
	| 'projectsTitle'
	| 'metadataProjectsDescription'
	| 'metadataArtist'
	| 'metadataArtistDescription'
	| 'metadataCrow'
	| 'metadataCrowDescription'

export function localizedAlternates(pathname: string, locale: Locale, paths?: Partial<Record<Locale, string>>) {
	const absolute = (language: Locale) =>
		new URL(getPathname({ locale: language, href: paths?.[language] || pathname }), siteMetadata.siteUrl).href
	return {
		canonical: absolute(locale),
		languages: {
			...Object.fromEntries(locales.map(language => [language, absolute(language)])),
			'x-default': absolute('en'),
		},
	}
}

const ogLocale = (locale: Locale) => (locale === 'fr' ? 'fr_FR' : 'en_US')

/** The generated share card of a locale (see [locale]/share-card/route.jsx). */
export function shareImage(locale: Locale, alt: string): OgImage {
	return { url: new URL(`/${locale}/share-card`, siteMetadata.siteUrl).href, width: 1200, height: 630, alt }
}

/** Open Graph defaults shared by every page of a locale. */
export function openGraphBase(locale: Locale) {
	return {
		siteName: SITE_NAME,
		locale: ogLocale(locale),
		alternateLocale: locales.filter(language => language !== locale).map(ogLocale),
	}
}

/**
 * Complete metadata for one page: title, description, canonical + hreflang, and a full
 * Open Graph / Twitter card. A child `openGraph` replaces its parent's, so every page gets it all.
 */
export function pageMetadata({
	pathname,
	locale,
	title,
	description,
	paths,
	images,
	type = 'website',
	absoluteTitle = false,
	article,
}: {
	pathname: string
	locale: Locale
	title: string
	description: string
	paths?: Partial<Record<Locale, string>>
	images?: OgImage[]
	type?: 'website' | 'article'
	absoluteTitle?: boolean
	article?: { publishedTime?: string; modifiedTime?: string; authors?: string[] }
}): Metadata {
	const alternates = localizedAlternates(pathname, locale, paths)
	const fullTitle = absoluteTitle ? title : `${title} | ${SITE_NAME}`
	const cards = images?.length ? images : [shareImage(locale, fullTitle)]
	return {
		title: absoluteTitle ? { absolute: title } : title,
		description,
		alternates,
		openGraph: {
			...openGraphBase(locale),
			title: fullTitle,
			description,
			url: alternates.canonical,
			type,
			images: cards,
			...(type === 'article' ? article : {}),
		},
		twitter: { card: 'summary_large_image', title: fullTitle, description, images: cards.map(image => image.url) },
	}
}

export async function sectionMetadata(
	pathname: string,
	locale: Locale = 'en',
	titleKey: MetaKey = 'metadataHome',
	descriptionKey: MetaKey = 'metadataDescription'
) {
	const t = await getTranslations({ locale, namespace: 'common' })
	const home = titleKey === 'metadataHome'
	return pageMetadata({
		pathname,
		locale,
		title: home ? `${t(titleKey)} | ${SITE_NAME}` : t(titleKey),
		description: t(descriptionKey),
		absoluteTitle: home,
	})
}
