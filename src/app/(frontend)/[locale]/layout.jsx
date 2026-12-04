import { notFound } from 'next/navigation'
import { hasLocale } from 'next-intl'
import { getMessages, getTranslations } from 'next-intl/server'
import { openGraphBase, SITE_NAME, shareImage, TITLE_TEMPLATE } from '@/i18n/metadata'
import WebsiteIntl from '@/i18n/provider'
import { routing } from '@/i18n/routing'
export function generateStaticParams() {
	return [{ locale: 'en' }, { locale: 'fr' }]
}

import { GeistMono } from 'geist/font/mono'
import { GeistSans } from 'geist/font/sans'
import localFont from 'next/font/local'
import Script from 'next/script'
import siteMetaData from '@/utils/siteMetaData'
import '@/styles/globals.css'
import '@/styles/atelier.css'
import '@/styles/blog.css'
import '@/styles/gallery.css'
import '@/styles/living.css'
import '@/styles/projects.css'

/** Only the Square cut is used; `geist/font/pixel` would declare and preload all five. */
const geistPixelSquare = localFont({
	src: '../../../fonts/GeistPixel-Square.woff2',
	variable: '--font-geist-pixel-square',
	weight: '500',
	fallback: ['Geist Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
	adjustFontFallback: false,
})
/** Defaults only: each page declares its own canonical, hreflang and share card. */
export async function generateMetadata({ params }) {
	const { locale } = await params
	const t = await getTranslations({ locale, namespace: 'common' })
	const title = `${t('metadataHome')} | ${SITE_NAME}`
	return {
		metadataBase: new URL(siteMetaData.siteUrl),
		title: { default: title, template: TITLE_TEMPLATE },
		description: t('metadataDescription'),
		icons: { icon: [{ url: '/favicon.ico' }, { url: '/favicon.png', type: 'image/png' }] },
		openGraph: { ...openGraphBase(locale), title, type: 'website', images: [shareImage(locale, title)] },
		twitter: { card: 'summary_large_image' },
	}
}
export default async function RootLayout({ children, params }) {
	const { locale } = await params
	if (!hasLocale(routing.locales, locale)) notFound()
	const messages = await getMessages({ locale })
	return (
		<html className="light" data-scroll-behavior="smooth" lang={locale} suppressHydrationWarning>
			<Script
				async
				data-domains={'brev.al'}
				data-website-id="c9b88026-3f0e-49e7-a564-38547c9d60a5"
				src="https://umami.wadefade.fr/script.js"
				strategy="afterInteractive"
			></Script>
			{/*Google tag (gtag.js)*/}
			<Script src="https://www.googletagmanager.com/gtag/js?id=G-455V2M6DD1" strategy="afterInteractive" />
			<Script
				dangerouslySetInnerHTML={{
					__html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
                   
              gtag('config', 'G-455V2M6DD1');
              `,
				}}
				id="google-analytics"
				strategy="afterInteractive"
			/>
			<body
				className={`${GeistSans.variable} ${GeistMono.variable} ${geistPixelSquare.variable} font-sans antialiased`}
			>
				<WebsiteIntl
					locale={locale}
					messages={{
						common: messages.common,
						navigation: messages.navigation,
						ui: messages.ui,
						notFound: messages.notFound,
					}}
				>
					{children}
				</WebsiteIntl>
				{/* Without JavaScript nothing would ever reveal the scroll-animated blocks. */}
				<noscript>
					<style>{'[style*="opacity:0"]{opacity:1!important;transform:none!important}'}</style>
				</noscript>
			</body>
		</html>
	)
}
