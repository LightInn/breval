import JsonLd from '@/components/Global/json-ld'
import RouteArt from '@/components/Global/route-art'
import HomeContent from '@/components/Home/home-content'
import { SITE_NAME, sectionMetadata } from '@/i18n/metadata'
import { absoluteUrl, PERSON } from '@/lib/json-ld'

export default async function Home(props) {
	const { locale } = await props.params
	const site = {
		'@type': 'WebSite',
		'@id': `${absoluteUrl('/')}#website`,
		name: SITE_NAME,
		url: absoluteUrl(`/${locale}`),
		inLanguage: locale,
		publisher: { '@id': PERSON['@id'] },
	}
	return (
		<>
			<JsonLd graph={[site, PERSON]} />
			<HomeContent {...props} />
			<RouteArt kind="terrain" />
		</>
	)
}
export async function generateMetadata({ params }) {
	return sectionMetadata('/', (await params).locale)
}
