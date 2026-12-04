import RouteArt from '@/components/Global/route-art'
export const instant = false

import { ArrowLeft } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { localizedAlternates } from '@/i18n/metadata'

const pattern1 = /\s+/g
const pattern2 = /[^\w-]+/g
const pattern3 = /--+/g
const pattern4 = /^-+/
const pattern5 = /-+$/
const pattern6 = /-/g

import ArticleIndex from '@/components/Blog/ArticleIndex'
import Categories from '@/components/Blog/Categories'
import LocalizedText from '@/components/Global/localized-text'
import { Link } from '@/i18n/navigation'
import getAllBlogs, { withoutContent } from '@/services/blog.services'

const slugify = text => {
	return text
		.toString()
		.toLowerCase()
		.replace(pattern1, '-') // Remplace les espaces par des tirets
		.replace(pattern2, '') // Retire les caractères non-alphanumériques
		.replace(pattern3, '-') // Remplace plusieurs tirets par un seul tiret
		.replace(pattern4, '') // Retire les tirets en début de chaîne
		.replace(pattern5, '') // Retire les tirets en fin de chaîne
}
export async function generateMetadata(props) {
	const params = await props.params
	const t = await getTranslations({ locale: params.locale, namespace: 'ui' })
	const category = params.slug === 'all' ? 'web development' : params.slug.replace(pattern6, ' ')
	return {
		description: t('categoryDescription', { category }),
		title: `${category.charAt(0).toUpperCase() + category.slice(1)} ${params.locale === 'fr' ? '— Catégorie' : 'Category'}`,
		alternates: localizedAlternates(`/blog/categories/${params.slug}`, params.locale),
	}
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
	const allCategories = new Set(['all'])
	for (const blog of allBlogs) {
		for (const tag of blog.tags) {
			allCategories.add(slugify(tag))
		}
	}
	const sortedCategories = Array.from(allCategories).sort()
	const blogs = withoutContent(
		allBlogs.filter(blog => params.slug === 'all' || blog.tags.some(tag => slugify(tag) === params.slug))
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
