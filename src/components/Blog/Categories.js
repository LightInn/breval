const pattern1 = /\s+/g
const pattern2 = /[^\w-]+/g
const pattern3 = /--+/g
const pattern4 = /^-+/
const pattern5 = /-+$/

import Category from './Category'

const slugify = text => {
	return text
		.toString()
		.toLowerCase()
		.replace(pattern1, '-') // Replace spaces with hyphens
		.replace(pattern2, '') // Remove non-alphanumeric characters
		.replace(pattern3, '-') // Replace multiple hyphens with a single hyphen
		.replace(pattern4, '') // Remove hyphens from the beginning of the string
		.replace(pattern5, '') // Remove hyphens from the end of the string
}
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
