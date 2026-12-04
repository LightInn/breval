const WORDS = /\s+/

/** Reading time in whole minutes (200 words per minute, never below one). */
export function readMinutes(content) {
	const words = String(content || '')
		.trim()
		.split(WORDS)
		.filter(Boolean).length
	return Math.max(1, Math.ceil(words / 200))
}
