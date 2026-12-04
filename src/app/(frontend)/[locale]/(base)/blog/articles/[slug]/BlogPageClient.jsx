'use client'

import { motion, useScroll } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useMemo, useRef, ViewTransition } from 'react'
import ArticleCover from '@/components/Blog/ArticleCover'
import ArticleIndex from '@/components/Blog/ArticleIndex'
import ArticleToc from '@/components/Blog/ArticleToc'
import BlogDetails from '@/components/Blog/BlogDetails'
import { articleTags, tableOfContents, tagHref } from '@/components/Blog/blog-utils'
import { ProgressBar, ProgressCounter, useReadingProgress } from '@/components/Blog/ReadingProgress'
import RenderMdx from '@/components/Blog/RenderMdx'
import SharedContent from '@/components/Global/shared-content'
import Highlight from '@/components/Highlight'
import { Link } from '@/i18n/navigation'
import { serializeJsonLd } from '@/lib/json-ld'
import { useRange } from '@/lib/motion'

const ease = [0.2, 0.7, 0.2, 1]
const rise = {
	hidden: { opacity: 0, y: 24 },
	show: index => ({ opacity: 1, y: 0, transition: { duration: 0.7, delay: index * 0.08, ease } }),
}

function Breadcrumb({ title }) {
	const ui = useTranslations('ui')
	return (
		<nav aria-label={ui('breadcrumb')} className="post-crumbs eyebrow">
			<ol>
				<li>
					<Link href="/blog">
						<ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
						blog
					</Link>
				</li>
				<li aria-current="page">{title}</li>
			</ol>
		</nav>
	)
}

function PostHeader({ blog, tags }) {
	return (
		<header className="post-head">
			<Breadcrumb title={blog.title} />
			{tags.length > 0 && (
				<motion.ul animate="show" className="post-tags" custom={0} initial="hidden" variants={rise}>
					{tags.map(tag => (
						<li key={tag}>
							<Link className="blog-pill" href={tagHref(tag)}>
								#{tag}
							</Link>
						</li>
					))}
				</motion.ul>
			)}
			<SharedContent id={blog.id} kind="article" part="title">
				<h1 className="post-title">{blog.title}</h1>
			</SharedContent>
			{blog.describe ? (
				<SharedContent id={blog.id} kind="article" part="summary">
					<p className="post-lede">{blog.describe}</p>
				</SharedContent>
			) : null}
			<motion.div animate="show" className="post-head__meta" custom={1} initial="hidden" variants={rise}>
				<BlogDetails blog={blog} />
			</motion.div>
		</header>
	)
}

/** The cover opens up as the page scrolls: it starts slightly small and tilted, then lies flat. */
function PostCover({ blog }) {
	const ref = useRef(null)
	const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'start 0.25'] })
	const scale = useRange(scrollYProgress, [0, 1], [0.9, 1])
	const rotateX = useRange(scrollYProgress, [0, 1], [12, 0])
	return (
		<div className="post-cover" ref={ref}>
			<motion.div className="post-cover__media" style={{ scale, rotateX }}>
				<ArticleCover animated article={blog} preload sizes="(max-width: 1320px) 100vw, 1208px" />
			</motion.div>
		</div>
	)
}

function PostSheet({ blog, toc, progress, bodyRef }) {
	const t = useTranslations('common')
	const ui = useTranslations('ui')
	return (
		<div className="post-sheet surface-invert">
			<div aria-hidden="true" className="dither-edge" />
			<div className="post-layout" ref={bodyRef}>
				<aside className="post-aside">
					<ProgressCounter progress={progress} />
					<ArticleToc entries={toc} label={ui('blogContents')} />
				</aside>
				<RenderMdx blog={blog} />
			</div>
			<footer className="post-end">
				<Link className="a-btn a-btn--ghost" href="/blog">
					<ArrowLeft aria-hidden="true" className="h-4 w-4" />
					{t('backToBlog')}
				</Link>
			</footer>
			<div aria-hidden="true" className="dither-edge dither-edge--up" />
		</div>
	)
}

function Related({ articles }) {
	const t = useTranslations('common')
	const ui = useTranslations('ui')
	return (
		<section aria-labelledby="related-title" className="post-related">
			<p className="eyebrow">
				<span className="text-primary">●</span> brev.al / blog
			</p>
			<h2 className="display" id="related-title">
				{t('relatedArticles')}
			</h2>
			{articles.length > 0 ? (
				<ArticleIndex articles={articles.slice(0, 4)} heading="h3" />
			) : (
				<p className="post-related__empty">{ui('noRelated')}</p>
			)}
		</section>
	)
}

export default function BlogPageClient({ similarArticles, jsonLd, blog }) {
	const tags = useMemo(() => articleTags(blog.tags), [blog.tags])
	const toc = useMemo(() => tableOfContents(blog.content), [blog.content])
	const body = useRef(null)
	const progress = useReadingProgress(body)
	return (
		<main className="blog post">
			<ProgressBar progress={progress} />
			<script
				dangerouslySetInnerHTML={{
					__html: serializeJsonLd(jsonLd),
				}}
				type="application/ld+json"
			/>
			<article>
				<div className="blog__inner">
					<PostHeader blog={blog} tags={tags} />
					<PostCover blog={blog} />
				</div>
				<ViewTransition default="none" enter="blog-rise">
					<PostSheet blog={blog} bodyRef={body} progress={progress} toc={toc} />
				</ViewTransition>
				<Highlight />
			</article>
			<div className="blog__inner">
				<Related articles={similarArticles} />
			</div>
		</main>
	)
}
