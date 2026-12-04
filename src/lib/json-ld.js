import siteMetadata from '@/utils/siteMetaData'

const OPEN_TAG = /</g

/** JSON-LD as a string that cannot close its own <script> tag. */
export function serializeJsonLd(data) {
	return JSON.stringify(data).replace(OPEN_TAG, '\\u003c')
}

export const absoluteUrl = path => new URL(path, siteMetadata.siteUrl).href

export const PERSON = {
	'@type': 'Person',
	'@id': `${siteMetadata.siteUrl}/#person`,
	name: siteMetadata.author,
	url: siteMetadata.siteUrl,
	jobTitle: 'Creative Developer',
	sameAs: ['https://github.com/LightInn/', 'https://www.linkedin.com/in/breval-lefloch/'],
}

/** [{ name, path }] → BreadcrumbList. */
export function breadcrumbList(items) {
	return {
		'@type': 'BreadcrumbList',
		itemListElement: items.map((item, index) => ({
			'@type': 'ListItem',
			position: index + 1,
			name: item.name,
			item: absoluteUrl(item.path),
		})),
	}
}
