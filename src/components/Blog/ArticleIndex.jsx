'use client'

import { motion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { useTranslations } from 'next-intl'
import SharedContent from '@/components/Global/shared-content'
import { Link } from '@/i18n/navigation'
import ArticleCover from './ArticleCover'
import { articleTags, readMinutes, stampDate } from './blog-utils'

const reveal = {
	hidden: { opacity: 0, y: 28 },
	show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.2, 0.7, 0.2, 1] } },
}

function IndexRow({ article, index, heading: Heading }) {
	const t = useTranslations('common')
	const tags = articleTags(article.tags)
	return (
		<motion.li
			className="blog-row"
			initial="hidden"
			variants={reveal}
			viewport={{ once: true, amount: 0.25 }}
			whileInView="show"
		>
			<span aria-hidden="true" className="blog-row__number font-pixel">
				{String(index + 1).padStart(2, '0')}
			</span>
			<time className="eyebrow blog-row__date" dateTime={article.publishedAt}>
				{stampDate(article.publishedAt)}
			</time>
			<div className="blog-row__main">
				<SharedContent id={article.id} kind="article" part="title">
					<Heading className="blog-row__title">
						<Link className="blog-row__link" href={`/blog/articles/${article.url}`} prefetch>
							{article.title || t('titleUnavailable')}
						</Link>
					</Heading>
				</SharedContent>
				<SharedContent id={article.id} kind="article" part="summary">
					<p className="blog-row__summary">{article.describe || t('descriptionUnavailable')}</p>
				</SharedContent>
				<p className="eyebrow blog-row__meta">
					{tags.map(tag => (
						<span key={tag}>#{tag}</span>
					))}
					<span>{t('minRead', { minutes: article.minutes ?? readMinutes(article.content) })}</span>
				</p>
			</div>
			<div className="blog-row__thumb">
				<ArticleCover article={article} host=".blog-row" sizes="(max-width: 760px) 96px, 240px" />
			</div>
			<ArrowUpRight aria-hidden="true" className="blog-row__arrow" />
		</motion.li>
	)
}

/** Editorial index: one large row per article, shared by the blog, category and article pages. */
export default function ArticleIndex({ articles, heading = 'h2', start = 0 }) {
	return (
		<ol className="blog-index">
			{articles.map((article, index) => (
				<IndexRow article={article} heading={heading} index={start + index} key={article.id ?? article.url} />
			))}
		</ol>
	)
}
