import { sectionMetadata } from '@/i18n/metadata'

/** Metadata only: the experiment itself is left exactly as it is. */
export async function generateMetadata({ params }) {
	return sectionMetadata('/experiment/crow', (await params).locale, 'metadataCrow', 'metadataCrowDescription')
}
export default function CrowLayout({ children }) {
	return <>{children}</>
}
