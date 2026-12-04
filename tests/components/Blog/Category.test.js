import { render, screen } from '@testing-library/react'
import Category from '@/components/Blog/Category' // Assuming Category.js is in ../

jest.mock('next-intl', () => ({
	useTranslations: () => key => require('../../../src/lib/dictionaries/en.json').ui[key],
}))

// Mock next/link
jest.mock('next/link', () => {
	return ({ children, href, ...rest }) => {
		return (
			<a href={href} {...rest}>
				{children}
			</a>
		)
	}
})
describe('Category Component', () => {
	const defaultProps = {
		link: '/test-category-link',
		name: 'TestCategory',
	}
	test('renders an anchor (<a>) tag', () => {
		render(<Category {...defaultProps} />)
		const linkElement = screen.getByRole('link')
		expect(linkElement).toBeInTheDocument()
	})
	test('renders text content as "#<name>"', () => {
		render(<Category {...defaultProps} />)
		const linkElement = screen.getByText(`#${defaultProps.name}`)
		expect(linkElement).toBeInTheDocument()
	})
	test('sets the href attribute correctly from link prop', () => {
		render(<Category {...defaultProps} />)
		const linkElement = screen.getByRole('link')
		expect(linkElement).toHaveAttribute('href', defaultProps.link)
	})
	test('sets the href attribute to "#" if link prop is not provided', () => {
		render(<Category name={defaultProps.name} />)
		const linkElement = screen.getByRole('link')
		expect(linkElement).toHaveAttribute('href', '#')
	})
	test('marks the active category as the current page', () => {
		render(<Category {...defaultProps} active={true} />)
		expect(screen.getByRole('link')).toHaveAttribute('aria-current', 'page')
	})
	test('does not mark an inactive category as current', () => {
		render(<Category {...defaultProps} active={false} />)
		expect(screen.getByRole('link')).not.toHaveAttribute('aria-current')
	})
	test('does not mark a category as current when active is not provided', () => {
		render(<Category {...defaultProps} />)
		expect(screen.getByRole('link')).not.toHaveAttribute('aria-current')
	})
	test('uses the shared pill style and keeps extra classes', () => {
		render(<Category {...defaultProps} className="extra" />)
		expect(screen.getByRole('link')).toHaveClass('blog-pill', 'extra')
	})
})

test('the all category uses a translated label and preserves its route', () => {
	render(<Category name="all" link="/blog/categories/all" />)
	expect(screen.getByRole('link', { name: 'All articles' })).toHaveAttribute('href', '/blog/categories/all')
})
