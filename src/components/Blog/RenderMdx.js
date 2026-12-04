'use client'

import { memo } from 'react'
// SEO Reminder: Authors should ensure that blog post content (Markdown) uses headings semantically.
// Only one H1 should exist per page (typically the main article title rendered by the template).
// Within the Markdown body, use H2-H6 for subheadings.
import Markdown from 'react-markdown'
import rehypeRaw from 'rehype-raw'
import remarkMdx from 'remark-mdx'
import { headingId } from './blog-utils'
import CodeBlock from './CodeBlock'

const textOf = node => {
	if (typeof node === 'string' || typeof node === 'number') return String(node)
	if (Array.isArray(node)) return node.map(textOf).join('')
	return node?.props?.children ? textOf(node.props.children) : ''
}

/** Headings get the same ids as the table of contents (see `tableOfContents`). */
const anchored = Tag =>
	function Heading({ children }) {
		return <Tag id={headingId(textOf(children))}>{children}</Tag>
	}

const HTML_TAG = /^[a-z][a-z0-9]*$/
const BLOCKED_TAGS = new Set(['script', 'style'])
const CLASS_NAMES = new Set(['class', 'className'])

/** Plain string (or bare) attributes of an inline HTML element, as hast properties. */
function htmlProperties(attributes = []) {
	const properties = {}
	for (const attribute of attributes) {
		const plain =
			attribute.type === 'mdxJsxAttribute' && (attribute.value === null || typeof attribute.value === 'string')
		if (!plain || attribute.name.startsWith('on')) continue
		const key = CLASS_NAMES.has(attribute.name) ? 'className' : attribute.name
		properties[key] = attribute.value ?? true
	}
	return properties
}

function markHtml(node) {
	const isElement = node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement'
	if (isElement && HTML_TAG.test(node.name || '') && !BLOCKED_TAGS.has(node.name)) {
		node.data = { ...node.data, hName: node.name, hProperties: htmlProperties(node.attributes) }
	}
	for (const child of node.children || []) markHtml(child)
}

/**
 * remark-mdx parses inline HTML (tables, figures, iframes…) as JSX nodes, which would otherwise
 * be flattened to anonymous blocks: map lower-case tags back to the elements they name.
 */
const remarkInlineHtml = () => markHtml

const components = {
	// The page title is the only first-level heading: one written in the body is demoted.
	h1: anchored('h2'),
	h2: anchored('h2'),
	h3: anchored('h3'),
	pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
	table: ({ children }) => (
		<div className="post-table">
			<table>{children}</table>
		</div>
	),
}

const remarkPlugins = [remarkMdx, remarkInlineHtml]
const rehypePlugins = [rehypeRaw]

// Memoised: highlight.js rewrites the code nodes after mount, so the tree must not re-render.
const RenderMdx = memo(function RenderMdx({ blog }) {
	return (
		<div className="post-body" id="mdx-content">
			<Markdown components={components} rehypePlugins={rehypePlugins} remarkPlugins={remarkPlugins}>
				{blog.content}
			</Markdown>
		</div>
	)
})
export default RenderMdx
