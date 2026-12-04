import { useFormatter, useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { readMinutes } from './blog-utils'

// import ViewCounter from "./ViewCounter";

/** Byline of an article: author, publication date and reading time, as one quiet mono line. */
const BlogDetails = ({ blog }) => {
	const formatter = useFormatter()
	const t = useTranslations('common')
	const published = formatter.dateTime(new Date(blog.publishedAt), { dateStyle: 'long' })
	return (
		<div className="post-meta eyebrow">
			<address className="author">
				{t('by')}{' '}
				<Link href="/" rel="author">
					Bréval LE FLOCH
				</Link>
			</address>
			<time dateTime={blog.publishedAt}>{published}</time>
			<span>{blog.readingTime || t('minRead', { minutes: readMinutes(blog.content) })}</span>
		</div>
	)
}
export default BlogDetails
