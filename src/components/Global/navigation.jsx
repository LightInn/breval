'use client'
import { useEffect, useState } from 'react'
import BrandMark from '@/components/Global/brand-mark'
import { Link, usePathname } from '@/i18n/navigation'

/** One bar at every width: the mark, and the four destinations always in reach (no drawer). */
export default function Navigation({ dict }) {
	const [scrolled, setScrolled] = useState(false)
	const pathname = usePathname()
	useEffect(() => {
		const onScroll = () => setScrolled(window.scrollY > 24)
		onScroll()
		window.addEventListener('scroll', onScroll, { passive: true })
		return () => window.removeEventListener('scroll', onScroll)
	}, [])
	const items = [
		{ href: '/', name: dict.navigation.home },
		{ href: '/projects', name: dict.navigation.projects },
		{ href: '/blog', name: dict.navigation.blog },
		{ href: '/artist', name: dict.navigation.art },
	]
	const active = href => (href === '/' ? pathname === '/' : pathname.startsWith(href))
	return (
		<header className="site-header" data-scrolled={scrolled}>
			<div className="site-header__surface">
				<nav aria-label={dict.navigation.primaryNavigation} className="site-header__bar">
					<Link aria-label="brev.al" className="site-header__brand" href="/">
						<BrandMark className="h-8 w-12" />
					</Link>
					<div className="site-header__links">
						{items.map(item => (
							<Link aria-current={active(item.href) ? 'page' : undefined} href={item.href} key={item.href}>
								{item.name}
							</Link>
						))}
					</div>
				</nav>
			</div>
		</header>
	)
}
