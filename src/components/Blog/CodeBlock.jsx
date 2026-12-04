'use client'

import { Check, Copy } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'

const LANGUAGE = /language-([\w+#-]+)/

function CopyButton({ source }) {
	const t = useTranslations('ui')
	const [copied, setCopied] = useState(false)
	useEffect(() => {
		if (!copied) return
		const timer = setTimeout(() => setCopied(false), 1800)
		return () => clearTimeout(timer)
	}, [copied])
	const copy = async () => {
		try {
			await navigator.clipboard.writeText(source.current?.textContent || '')
			setCopied(true)
		} catch {
			setCopied(false)
		}
	}
	const Icon = copied ? Check : Copy
	return (
		<button className="post-code__copy" onClick={copy} type="button">
			<Icon aria-hidden="true" className="h-3.5 w-3.5" />
			<span aria-live="polite">{copied ? t('blogCodeCopied') : t('blogCopyCode')}</span>
		</button>
	)
}

/** Fenced code: a dark slab with its language and a copy button; long lines scroll inside it. */
export default function CodeBlock({ children }) {
	const ref = useRef(null)
	const language = LANGUAGE.exec(children?.props?.className || '')?.[1]
	return (
		<figure className="post-code">
			<figcaption>
				<span className="eyebrow">{language || 'code'}</span>
				<CopyButton source={ref} />
			</figcaption>
			<pre ref={ref}>{children}</pre>
		</figure>
	)
}
