import { ImageResponse } from 'next/og'
import { hasLocale } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import { routing } from '@/i18n/routing'

const size = { width: 1200, height: 630 }

/** The share card (Open Graph / Twitter image) of a locale, at a stable URL: /en/share-card. */
export async function GET(_request, { params }) {
	const { locale } = await params
	if (!hasLocale(routing.locales, locale)) return new Response('Not found', { status: 404 })
	const common = await getTranslations({ locale, namespace: 'common' })
	const t = await getTranslations({ locale, namespace: 'ui' })
	return new ImageResponse(
		<div
			style={{
				background: 'linear-gradient(to bottom, #0f172a, #1e293b)',
				justifyContent: 'center',
				flexDirection: 'column',
				alignItems: 'center',
				display: 'flex',
				height: '100%',
				color: 'white',
				width: '100%',
				fontSize: 48,
				padding: 32,
			}}
		>
			<div
				style={{
					alignItems: 'center',
					marginBottom: 24,
					display: 'flex',
				}}
			>
				<svg fill="none" height="64" viewBox="0 0 32 32" width="64" xmlns="http://www.w3.org/2000/svg">
					<rect height="24" rx="2" stroke="#FF69B4" strokeWidth="2" width="24" x="4" y="4" />
					<path d="M16 8L24 16L16 24L8 16L16 8Z" fill="#FF69B4" />
				</svg>
				<div
					style={{
						fontWeight: 'bold',
						marginLeft: 16,
					}}
				>
					Bréval Le Floch
				</div>
			</div>
			<div
				style={{
					marginBottom: 32,
					fontSize: 24,
					opacity: 0.8,
				}}
			>
				{common('metadataHome')}
			</div>
			<div
				style={{
					display: 'flex',
					marginTop: 16,
					gap: 16,
				}}
			>
				<div
					style={{
						border: '1px solid rgba(255, 105, 180, 0.3)',
						background: 'rgba(255, 105, 180, 0.2)',
						padding: '8px 16px',
						borderRadius: 8,
					}}
				>
					{t('projects')}
				</div>
				<div
					style={{
						border: '1px solid rgba(255, 105, 180, 0.3)',
						background: 'rgba(255, 105, 180, 0.2)',
						padding: '8px 16px',
						borderRadius: 8,
					}}
				>
					{t('journey')}
				</div>
				<div
					style={{
						border: '1px solid rgba(255, 105, 180, 0.3)',
						background: 'rgba(255, 105, 180, 0.2)',
						padding: '8px 16px',
						borderRadius: 8,
					}}
				>
					{t('about')}
				</div>
			</div>
		</div>,
		{
			...size,
		}
	)
}
