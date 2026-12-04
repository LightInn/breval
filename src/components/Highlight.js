'use client'

import { useEffect } from 'react'
import 'highlight.js/styles/panda-syntax-dark.min.css'
export default function Highlight() {
	useEffect(() => {
		let cancelled = false
		// The common set (~40 languages) loaded on demand, instead of all 190+ in the article bundle.
		import('highlight.js/lib/common').then(module => {
			if (!cancelled) module.default.highlightAll()
		})
		return () => {
			cancelled = true
		}
	}, [])

	return null
}
