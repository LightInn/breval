'use client'

import { useEffect, useState } from 'react'

/** Follows the heading currently being read (the last one above the upper third of the screen). */
function useActiveHeading(entries) {
	const [active, setActive] = useState(entries[0]?.id)
	useEffect(() => {
		const headings = entries.map(entry => document.getElementById(entry.id)).filter(Boolean)
		if (headings.length === 0) return
		const update = () => {
			const line = window.innerHeight * 0.4
			let current = headings[0].id
			for (const heading of headings) {
				if (heading.getBoundingClientRect().top <= line) current = heading.id
			}
			setActive(current)
		}
		update()
		window.addEventListener('scroll', update, { passive: true })
		window.addEventListener('resize', update)
		return () => {
			window.removeEventListener('scroll', update)
			window.removeEventListener('resize', update)
		}
	}, [entries])
	return active
}

/** Table of contents built from the article's second and third level headings. */
export default function ArticleToc({ entries, label }) {
	const active = useActiveHeading(entries)
	if (entries.length < 2) return null
	return (
		<nav aria-label={label} className="post-toc">
			<p className="eyebrow">{label}</p>
			<ol>
				{entries.map(entry => (
					<li data-level={entry.level} key={entry.id}>
						<a aria-current={active === entry.id ? 'location' : undefined} href={`#${entry.id}`}>
							{entry.text}
						</a>
					</li>
				))}
			</ol>
		</nav>
	)
}
