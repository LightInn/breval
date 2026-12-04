import RouteArt from '@/components/Global/route-art'
export const instant = false

import { ArrowLeft } from 'lucide-react'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { pageMetadata } from '@/i18n/metadata'
import { tagSlug } from '@/lib/tag-slug'

const HYPHENS = /-/g

import ArticleIndex from '@/components/Blog/ArticleIndex'
import Categories from '@/components/Blog/Categories'
import LocalizedText from '@/components/Global/localized-text'
import { Link } from '@/i18n/navigation'
import getAllBlogs, { withoutContent } from '@/services/blog.services'

/** Tag slugs that have at least one published article, in this locale. */
function categorySlugs(blogs) {
	return new Set(blogs.flatMap(blog => blog.tags.map(tagSlug)))
}

export async function generateMetadata(props) {
	const { slug, locale } = await props.params
	const t = await getTranslations({ locale, namespace: 'ui' })
	const common = await getTranslations({ locale, namespace: 'common' })
	const everything = slug === 'all'
	if (!(everything || categorySlugs(await getAllBlogs(locale)).has(slug))) notFound()
	const category = slug.replace(HYPHENS, ' ')
	// "All articles" is the blog index under another address: point crawlers at the original.
	return pageMetadata({
		pathname: everything ? '/blog' : `/blog/categories/${slug}`,
		locale,
		title: everything ? common('allArticles') : `#${slug}`,
		description: everything ? common('metadataBlogDescription') : t('categoryDescription', { category }),
	})
}

function CategoryTitle({ slug }) {
	if (slug === 'all') return <LocalizedText id="allArticles" />
	return (
		<>
			<span className="font-pixel text-primary">#</span>
			{slug}
		</>
	)
}

async function CategoryArticles({ blogs, label, locale }) {
	const t = await getTranslations({ locale, namespace: 'common' })
	if (blogs.length === 0) {
		return (
			<div className="blog__inner">
				<div className="blog-empty">
					<h2 className="blog-empty__title">{t('noArticles')}</h2>
					<p>{t('emptyCategory', { category: label })}</p>
					<Link className="a-btn a-btn--ghost" href="/blog">
						{t('backToBlog')}
					</Link>
				</div>
			</div>
		)
	}
	return (
		<div className="blog-sheet surface-invert">
			<div aria-hidden="true" className="dither-edge" />
			<div className="blog-sheet__inner">
				<p className="eyebrow blog-sheet__label">
					<span className="text-primary">●</span> {t('categoryCount', { category: label, count: blogs.length })}
				</p>
				<ArticleIndex articles={blogs} />
			</div>
			<div aria-hidden="true" className="dither-edge dither-edge--up" />
		</div>
	)
}

const CategoryPage = async props => {
	const params = await props.params
	const allBlogs = await getAllBlogs(params.locale)
	const t = await getTranslations({ locale: params.locale, namespace: 'common' })
	const known = categorySlugs(allBlogs)
	if (!(params.slug === 'all' || known.has(params.slug))) notFound()
	const sortedCategories = ['all', ...known].sort()
	const blogs = withoutContent(
		allBlogs.filter(blog => params.slug === 'all' || blog.tags.some(tag => tagSlug(tag) === params.slug))
	)
	const label = params.slug === 'all' ? t('allArticles') : params.slug
	return (
		<>
			{
				<main className="blog blog--category">
					<div className="blog__inner">
						<header className="blog-head">
							<nav aria-label={t('backToBlog')} className="post-crumbs eyebrow">
								<Link href="/blog">
									<ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
									{t('backToBlog')}
								</Link>
							</nav>
							<h1 className="display">
								<CategoryTitle slug={params.slug} />
							</h1>
							<p className="blog-head__lede">
								<LocalizedText id="discoverCategories" />
							</p>
							<Categories categories={sortedCategories} currentSlug={params.slug} />
						</header>
					</div>
					<CategoryArticles blogs={blogs} label={label} locale={params.locale} />
				</main>
			}
			<RouteArt kind="blog" />
		</>
	)
}
export default CategoryPage
