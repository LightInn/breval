import { serializeJsonLd } from '@/lib/json-ld'

/** One schema.org graph for the page, server-rendered. */
export default function JsonLd({ graph }) {
	const data = { '@context': 'https://schema.org', '@graph': graph }
	// biome-ignore lint/security/noDangerouslySetInnerHtml: serialised JSON, with "<" escaped.
	return <script dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} type="application/ld+json" />
}
