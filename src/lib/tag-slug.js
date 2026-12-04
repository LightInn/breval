const SPACES = /\s+/g
const UNSAFE = /[^\w-]+/g
const REPEATED = /--+/g
const LEADING = /^-+/
const TRAILING = /-+$/

/** "Creative Coding" → "creative-coding": the slug of a blog tag in category URLs. */
export function tagSlug(text) {
	return String(text)
		.toLowerCase()
		.replace(SPACES, '-')
		.replace(UNSAFE, '')
		.replace(REPEATED, '-')
		.replace(LEADING, '')
		.replace(TRAILING, '')
}
