import { slug } from 'github-slugger'

const WORDS = /\s+/
const FENCE = /^(```|~~~)/
const HEADING = /^(#{2,3})\s+(.+?)\s*#*$/
const INLINE_MARKS = /[*_`~]/g
const INLINE_LINK = /\[([^\]]+)\]\([^)]*\)/g

/** Reading time in whole minutes (200 words per minute, never below one). */
export function readMinutes(content) {
	const words = String(content || '')
		.trim()
		.split(WORDS)
		.filter(Boolean).length
	return Math.max(1, Math.ceil(words / 200))
}

/** "2026-10-07T02:12:22Z" → "2026.10.07": locale-free, identical on server and client. */
export function stampDate(value) {
	return typeof value === 'string' && value.length >= 10 ? value.slice(0, 10).replaceAll('-', '.') : ''
}

export function articleTags(tags) {
	if (Array.isArray(tags)) return tags.filter(Boolean)
	if (typeof tags !== 'string') return []
	return tags
		.split(',')
		.map(tag => tag.trim())
		.filter(Boolean)
}

export const tagHref = tag => `/blog/categories/${slug(tag)}`

export const headingId = text => slug(String(text || ''))

/** Second and third level headings of a markdown document, in order, skipping fenced code. */
export function tableOfContents(markdown) {
	const entries = []
	let fenced = false
	for (const line of String(markdown || '').split('\n')) {
		if (FENCE.test(line.trim())) {
			fenced = !fenced
			continue
		}
		const match = fenced ? null : HEADING.exec(line)
		if (match) {
			const text = match[2].replace(INLINE_LINK, '$1').replace(INLINE_MARKS, '').trim()
			entries.push({ id: headingId(text), text, level: match[1].length })
		}
	}
	return entries
}

/** Small deterministic hash (FNV-1a) used to derive a cover from a slug. */
export function hashString(value) {
	let hash = 2166136261
	for (const char of String(value || 'brev.al')) {
		hash ^= char.codePointAt(0)
		hash = Math.imul(hash, 16777619)
	}
	return hash >>> 0
}
