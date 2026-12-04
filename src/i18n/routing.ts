import { defineRouting } from 'next-intl/routing'
import { defaultLocale, locales } from './locales'

export const routing = defineRouting({
	locales,
	defaultLocale,
	localePrefix: 'always',
	// hreflang is declared once, in each page's metadata (see i18n/metadata.ts).
	alternateLinks: false,
	localeCookie: { name: 'NEXT_LOCALE', maxAge: 31536000, sameSite: 'lax' },
})
