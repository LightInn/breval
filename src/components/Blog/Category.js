import LocalizedText from '@/components/Global/localized-text'
import { Link } from '@/i18n/navigation'
import { cx } from '@/utils'

/** A mono pill linking to a category; the current one is filled. */
const Category = ({ link = '#', active, name, ...props }) => {
	return (
		<Link aria-current={active ? 'page' : undefined} className={cx('blog-pill', props.className)} href={link}>
			{name === 'all' ? <LocalizedText id="allArticles" /> : `#${name}`}
		</Link>
	)
}
export default Category
