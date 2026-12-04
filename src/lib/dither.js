/** Ordered-dither helpers shared by the WebGL stage and the 2D canvas components. */

export const BAYER_8 = [
	[0, 32, 8, 40, 2, 34, 10, 42],
	[48, 16, 56, 24, 50, 18, 58, 26],
	[12, 44, 4, 36, 14, 46, 6, 38],
	[60, 28, 52, 20, 62, 30, 54, 22],
	[3, 35, 11, 43, 1, 33, 9, 41],
	[51, 19, 59, 27, 49, 17, 57, 25],
	[15, 47, 7, 39, 13, 45, 5, 37],
	[63, 31, 55, 23, 61, 29, 53, 21],
]

/** Threshold in ]0, 1[ for a cell. */
export const bayer = (x, y) => (BAYER_8[y & 7][x & 7] + 0.5) / 64

const SEPARATORS = /[,/%]/g
const SPACES = /\s+/

/** "330 100% 75%" (a shadcn HSL token) → [r, g, b] in 0–1 sRGB. */
export function tokenToRgb(token, fallback = [1, 0.5, 0.75]) {
	const parts = String(token || '')
		.replace(SEPARATORS, ' ')
		.trim()
		.split(SPACES)
		.map(Number)
	if (parts.length < 3 || parts.some(Number.isNaN)) return fallback
	const [h, s, l] = [parts[0] / 360, parts[1] / 100, parts[2] / 100]
	if (s === 0) return [l, l, l]
	const q = l < 0.5 ? l * (1 + s) : l + s - l * s
	const p = 2 * l - q
	const channel = t => {
		const k = ((t % 1) + 1) % 1
		if (k < 1 / 6) return p + (q - p) * 6 * k
		if (k < 1 / 2) return q
		if (k < 2 / 3) return p + (q - p) * (2 / 3 - k) * 6
		return p
	}
	return [channel(h + 1 / 3), channel(h), channel(h - 1 / 3)]
}

/** Reads a token on an element (defaults to the document root), so inverted surfaces resolve correctly. */
export function readToken(name, element) {
	if (typeof window === 'undefined') return ''
	return getComputedStyle(element || document.documentElement).getPropertyValue(name)
}

export function readStageTokens(element) {
	const [r, g, b] = tokenToRgb(readToken('--background', element), [0, 0, 0])
	return {
		ink: tokenToRgb(readToken('--primary', element)),
		ink2: tokenToRgb(readToken('--ink-2', element), [0.58, 0.77, 0.99]),
		paper: tokenToRgb(readToken('--paper', element), [0.98, 0.98, 0.99]),
		dark: r * 0.299 + g * 0.587 + b * 0.114 < 0.5,
	}
}
