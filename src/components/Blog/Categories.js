import { tagSlug as slugify } from '@/lib/tag-slug'
import Category from './Category'

const Categories = ({ currentSlug, categories }) => {
	return (
		<ul className="blog-filters">
			{categories.map(cat => (
				<li key={slugify(cat)}>
					<Category
						active={currentSlug === slugify(cat)}
						link={`/blog/categories/${slugify(cat)}`}
						name={slugify(cat)}
					/>
				</li>
			))}
		</ul>
	)
}
export default Categories
