import { findGrowth } from '../../e2e/page-weight'

test('warns relative to the previous page, not to an absolute size', () => {
	expect(findGrowth({ js: 5000 }, { js: 5400 })).toEqual([])
	expect(findGrowth({ js: 100 }, { js: 120 })).toEqual(['total 100 → 120 KB (+20%)', 'js 100 → 120 KB (+20%)'])
})

test('spots one kind growing inside a stable page, and resources that are new', () => {
	expect(findGrowth({ '3d': 3000, js: 100 }, { '3d': 3000, js: 150 })).toEqual(['js 100 → 150 KB (+50%)'])
	expect(findGrowth({ js: 900 }, { js: 900, images: 40 })).toEqual(['images 0 → 40 KB (new)'])
})

test('ignores tiny changes and lighter pages', () => {
	expect(findGrowth({ css: 4, js: 300 }, { css: 7, js: 200 })).toEqual([])
})
