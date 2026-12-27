import { Mail } from 'lucide-react'
import { cacheLife } from 'next/cache'
import Link from 'next/link'
import { Suspense } from 'react'
import { LuGithub, LuLinkedin, LuTwitter } from 'react-icons/lu'
import BrandMark from '@/components/Global/brand-mark'
import LocaleSwitcher from '@/components/Global/locale-switcher'
import { getDictionary } from '@/lib/get-dictionary'

const socials = [
	{ href: 'https://github.com/LightInn/', icon: LuGithub, key: 'srGithub', label: 'GitHub', external: true },
	{
		href: 'https://www.linkedin.com/in/breval-lefloch/',
		icon: LuLinkedin,
		key: 'srLinkedIn',
		label: 'LinkedIn',
		external: true,
	},
	{ href: 'https://twitter.com/Unknow429523025', icon: LuTwitter, key: 'srTwitter', label: 'Twitter', external: true },
	{ href: 'mailto:breval.lefloch@gmail.com', icon: Mail, key: 'srEmail', label: 'Email' },
]

export default async function Footer({ locale }) {
	const dict = await getDictionary(locale)
	const currentYear = await currentYearValue()
	const footerDict = dict?.footer || {}
	return (
		<footer className="site-footer">
			<div className="site-footer__inner">
				<div className="site-footer__top">
					<div>
						<Link className="site-footer__brand" href={`/${locale}`}>
							<BrandMark className="h-8 w-14" />
							<span>Bréval Le Floch</span>
						</Link>
						<p className="site-footer__subtitle">{footerDict.subtitle || 'Creative Developer & Digital Craftsman'}</p>
					</div>
					<div className="site-footer__social">
						{socials.map(({ href, icon: Icon, key, label, external }) => (
							<Link href={href} key={key} {...(external ? { rel: 'noreferrer noopener', target: '_blank' } : {})}>
								<Icon aria-hidden="true" className="h-4 w-4" />
								<span className="sr-only">{footerDict[key] || label}</span>
							</Link>
						))}
					</div>
				</div>
				<p aria-hidden="true" className="site-footer__word font-pixel">
					brev.al
				</p>
				<div className="site-footer__bottom">
					<p>
						{(footerDict.copyright || '© {currentYear} Bréval Le Floch. All rights reserved.').replace(
							'{currentYear}',
							currentYear.toString()
						)}
					</p>
					<Suspense fallback={null}>
						<LocaleSwitcher />
					</Suspense>
					<div className="site-footer__legal">
						<Link href={`/${locale}/privacy`}>{footerDict.privacyPolicy || 'Privacy Policy'}</Link>
						<Link href={`/${locale}/terms`}>{footerDict.termsOfService || 'Terms of Service'}</Link>
					</div>
				</div>
			</div>
		</footer>
	)
}

// biome-ignore lint/suspicious/useAwait: Next.js requires every use-cache function to be async.
async function currentYearValue() {
	'use cache'
	cacheLife('days')
	return new Date().getFullYear()
}
