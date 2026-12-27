'use client'

import { motion, useMotionValue, useScroll, useSpring, useTransform } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useMemo, useRef, useState, ViewTransition } from 'react'
import ArticleCover from '@/components/Blog/ArticleCover'
import ArticleIndex from '@/components/Blog/ArticleIndex'
import { articleTags, readMinutes, stampDate } from '@/components/Blog/blog-utils'
import SharedContent from '@/components/Global/shared-content'
import { Link } from '@/i18n/navigation'
import { useRange } from '@/lib/motion'

const ALL = 'all'
const ease = [0.2, 0.7, 0.2, 1]
const rise = {
	hidden: { opacity: 0, y: 28 },
	show: index => ({ opacity: 1, y: 0, transition: { duration: 0.7, delay: index * 0.08, ease } }),
}
const time = article => new Date(article.publishedAt || article.createdAt || 0).getTime()

/** Newest first, with the tags normalised once. */
function useArticles(blogs) {
	return useMemo(() => {
		const list = Array.isArray(blogs) ? blogs : []
		return list.map(article => ({ ...article, tags: articleTags(article.tags) })).sort((a, b) => time(b) - time(a))
	}, [blogs])
}

function useCategories(articles) {
	return useMemo(() => {
		const counts = new Map()
		for (const article of articles) {
			for (const tag of article.tags) counts.set(tag, (counts.get(tag) || 0) + 1)
		}
		return [{ id: ALL, count: articles.length }, ...[...counts].map(([id, count]) => ({ id, count }))]
	}, [articles])
}

function BlogHeader({ categories, selected, onSelect }) {
	const t = useTranslations('common')
	const words = t('blogTitle').split(' ')
	const accent = words.pop()
	return (
		<header className="blog-head">
			<motion.p animate="show" className="eyebrow" custom={0} initial="hidden" variants={rise}>
				<span className="text-primary">●</span> brev.al / blog
			</motion.p>
			<motion.h1 animate="show" className="display" custom={1} initial="hidden" variants={rise}>
				{words.join(' ')} <span className="font-pixel text-primary">{accent}</span>
			</motion.h1>
			<motion.p animate="show" className="blog-head__lede" custom={2} initial="hidden" variants={rise}>
				{t('blogDescription')}
			</motion.p>
			{categories.length > 1 && (
				<motion.ul animate="show" className="blog-filters" custom={3} initial="hidden" variants={rise}>
					{categories.map(category => (
						<li key={category.id}>
							<button
								aria-pressed={selected === category.id}
								className="blog-pill"
								onClick={() => onSelect(category.id)}
								type="button"
							>
								{category.id === ALL ? t('allArticles') : category.id}
								<span className="blog-pill__count">{category.count}</span>
							</button>
						</li>
					))}
				</motion.ul>
			)}
		</header>
	)
}

/** Pointer tilt for the featured block: the cover follows the cursor anywhere over the block. */
function useTilt() {
	const tiltX = useSpring(useMotionValue(0), { stiffness: 140, damping: 18 })
	const tiltY = useSpring(useMotionValue(0), { stiffness: 140, damping: 18 })
	const onPointerMove = event => {
		const rect = event.currentTarget.getBoundingClientRect()
		tiltY.set(((event.clientX - rect.left) / rect.width - 0.5) * 9)
		tiltX.set(((event.clientY - rect.top) / rect.height - 0.5) * -9)
	}
	const onPointerLeave = () => {
		tiltX.set(0)
		tiltY.set(0)
	}
	return { tiltX, tiltY, handlers: { onPointerMove, onPointerLeave } }
}

/** The cover leans back and settles as it leaves the screen, and follows the pointer in 3D. */
function FeaturedCover({ article, tiltX, tiltY }) {
	const ref = useRef(null)
	const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.2', 'end start'] })
	const scale = useRange(scrollYProgress, [0, 1], [1, 0.9])
	const lean = useRange(scrollYProgress, [0, 1], [0, 16])
	const rotateX = useTransform([lean, tiltX], ([a, b]) => a + b)
	return (
		<div className="blog-feature__stage" ref={ref}>
			<motion.div className="blog-feature__media" style={{ scale, rotateX, rotateY: tiltY }}>
				<ArticleCover animated article={article} host=".blog-feature" preload sizes="(max-width: 960px) 100vw, 760px" />
			</motion.div>
		</div>
	)
}

function Featured({ article }) {
	const t = useTranslations('common')
	const { tiltX, tiltY, handlers } = useTilt()
	return (
		<motion.article animate="show" className="blog-feature" custom={3} initial="hidden" variants={rise} {...handlers}>
			<div className="blog-feature__copy">
				<p className="eyebrow blog-feature__meta">
					<span className="blog-badge">{t('featured')}</span>
					<time dateTime={article.publishedAt}>{stampDate(article.publishedAt)}</time>
					<span>{t('minRead', { minutes: article.minutes ?? readMinutes(article.content) })}</span>
				</p>
				<SharedContent id={article.id} kind="article" part="title">
					<h2 className="blog-feature__title">
						<Link className="blog-feature__link" href={`/blog/articles/${article.url}`} prefetch>
							{article.title || t('titleUnavailable')}
						</Link>
					</h2>
				</SharedContent>
				<SharedContent id={article.id} kind="article" part="summary">
					<p className="blog-feature__summary">{article.describe || t('descriptionUnavailable')}</p>
				</SharedContent>
				{article.tags.length > 0 && (
					<ul className="blog-tags">
						{article.tags.map(tag => (
							<li key={tag}>#{tag}</li>
						))}
					</ul>
				)}
				<Link className="a-btn a-btn--solid blog-feature__cta" href={`/blog/articles/${article.url}`}>
					{t('readArticle')}
					<ArrowUpRight aria-hidden="true" className="h-4 w-4" />
				</Link>
			</div>
			<FeaturedCover article={article} tiltX={tiltX} tiltY={tiltY} />
		</motion.article>
	)
}

function EmptyState({ label, onReset }) {
	const t = useTranslations('common')
	return (
		<div className="blog-empty">
			<h2 className="blog-empty__title">{t('noArticles')}</h2>
			<p>{t('emptyCategory', { category: label })}</p>
			{onReset && (
				<button className="a-btn a-btn--ghost" onClick={onReset} type="button">
					{t('allArticles')}
				</button>
			)}
		</div>
	)
}

function IndexSheet({ articles, label, start }) {
	const t = useTranslations('common')
	return (
		<div className="blog-sheet surface-invert">
			<div aria-hidden="true" className="dither-edge" />
			<div className="blog-sheet__inner">
				<p className="eyebrow blog-sheet__label">
					<span className="text-primary">●</span>{' '}
					{t('categoryCount', { category: label, count: articles.length + start })}
				</p>
				<ViewTransition default="none" enter="blog-rise">
					<ArticleIndex articles={articles} start={start} />
				</ViewTransition>
			</div>
			<div aria-hidden="true" className="dither-edge dither-edge--up" />
		</div>
	)
}

export default function BlogClient({ blogs = [] }) {
	const t = useTranslations('common')
	const [selected, setSelected] = useState(ALL)
	const articles = useArticles(blogs)
	const categories = useCategories(articles)
	const visible = selected === ALL ? articles : articles.filter(article => article.tags.includes(selected))
	const [featured, ...rest] = visible
	const label = selected === ALL ? t('allArticles') : selected
	return (
		<main className="blog">
			<div className="blog__inner">
				<BlogHeader categories={categories} onSelect={setSelected} selected={selected} />
				{featured ? (
					<Featured article={featured} key={featured.id ?? featured.url} />
				) : (
					<EmptyState label={label} onReset={selected === ALL ? null : () => setSelected(ALL)} />
				)}
			</div>
			{rest.length > 0 && <IndexSheet articles={rest} key={selected} label={label} start={1} />}
		</main>
	)
}
