import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { expect, type Page, test } from '@playwright/test'
import { findGrowth, total, type Weight } from './page-weight'

// Compares each page with its saved version and only ever warns: a heavier page can be legitimate.
// /experiment/about is left out: it picks random pictures.
const PAGES = [
	'/en',
	'/en/projects',
	'/en/projects/weight-project',
	'/en/blog',
	'/en/blog/articles/weight-article',
	'/en/artist',
	'/en/experiment/crow',
	'/en/experiment/slime',
]
const FILE = path.resolve('e2e/page-weight.json')
const KINDS = { script: 'js', stylesheet: 'css', font: 'fonts', image: 'images', document: 'html' }

const credentials = { email: 'e2e@example.invalid', password: 'Local-E2E-Password-123!' }

/** Its own content, so that the figures do not depend on what the other tests leave behind. */
test.beforeAll(async ({ playwright }) => {
	const api = await playwright.request.newContext({ baseURL: 'http://127.0.0.1:3100' })
	const registered = await api.post('/api/users/first-register', { data: credentials })
	const session = registered.ok() ? registered : await api.post('/api/users/login', { data: credentials })
	const headers = { Authorization: `JWT ${(await session.json()).token}` }
	const file = { name: 'weight-cover.png', mimeType: 'image/png', buffer: readFileSync('public/logo.png') }
	const cover = (await (await api.post('/api/media', { headers, multipart: { file } })).json()).doc.id
	const project = {
		title: 'Weighed project',
		slug: 'weight-project',
		main_media: cover,
		description: 'Reference',
		skills: ['Next.js'],
	}
	const article = {
		title: 'Weighed article',
		slug: 'weight-article',
		content: '# Reference\n\n```js\nconst a = 1\n```',
	}
	for (const [collection, data] of [
		['projects', project],
		['blogs', article],
	] as const)
		expect(
			(await api.post(`/api/${collection}`, { headers, data: { ...data, _status: 'published' } })).ok()
		).toBeTruthy()
	await api.dispose()
})

async function measure(page: Page, url: string) {
	const pending: Promise<void>[] = []
	// By URL, each counted once: intercepting requests turns the browser cache off, so a preloaded
	// file may be fetched twice, and an aborted or empty answer may come first.
	const byUrl = new Map<string, { kind: string; name: string; size: number }>()
	page.on('requestfinished', request => {
		const { pathname, hostname } = new URL(request.url())
		const kind = /\.(glb|gltf|hdr|exr)$/.test(pathname) ? '3d' : KINDS[request.resourceType()]
		if (!kind || hostname !== '127.0.0.1') return
		pending.push(
			request.sizes().then(({ responseBodySize }) => {
				const size = Math.max(responseBodySize / 1024, byUrl.get(request.url())?.size ?? 0)
				byUrl.set(request.url(), { kind, name: pathname, size })
			})
		)
	})
	// Analytics and other hosts are not ours to optimise, and would make the figures move.
	await page.route(
		requested => requested.hostname !== '127.0.0.1',
		route => route.abort()
	)
	expect((await page.goto(url)).status(), url).toBe(200)
	// Down to the end, to count what loads lazily.
	await page.evaluate(async () => {
		for (let y = 0; y < document.documentElement.scrollHeight; y += 500) {
			window.scrollTo({ top: y, behavior: 'instant' })
			await new Promise(resolve => setTimeout(resolve, 80))
		}
	})
	// Quiet for 1.5 s: "networkidle" would wait forever on pages that keep a request open.
	for (let seen = -1, tries = 0; seen !== pending.length && tries < 8; tries++) {
		seen = pending.length
		await page.waitForTimeout(1500)
	}
	await Promise.all(pending)
	const files = [...byUrl.values()]
	const weight: Weight = {}
	for (const { kind, size } of files) weight[kind] = (weight[kind] ?? 0) + size
	for (const kind of Object.keys(weight).sort()) {
		const value = Math.round(weight[kind] * 10) / 10
		delete weight[kind]
		weight[kind] = value
	}
	const heaviest = files
		.sort((a, b) => b.size - a.size)
		.slice(0, 4)
		.map(({ name, size }) => `${name.split('/').pop()} ${Math.round(size)} KB`)
	return { weight, heaviest }
}

test('page weight: warn when a page grew a lot since its saved version', async ({ browser }) => {
	test.setTimeout(120000)
	const saved: Record<string, Weight> = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {}
	const current: Record<string, Weight> = {}
	for (const url of PAGES) {
		const page = await browser.newPage()
		const { weight, heaviest } = await measure(page, url)
		await page.close()
		current[url] = weight
		console.log(`\n${url}: ${Math.round(total(weight))} KB ${JSON.stringify(weight)}`)
		const growth = saved[url] ? findGrowth(saved[url], weight) : []
		if (!growth.length || process.env.SAVE_PAGE_WEIGHT) continue
		// The "::warning" prefix makes GitHub show the message on the pull request.
		console.log(
			`\n::warning title=Heavier page ${url}::${growth.join(', ')}. Heaviest files: ${heaviest.join(', ')}. ` +
				'Not an error, but look for a way to optimise: new dependency, code that could load on demand, unoptimised picture or model? ' +
				'If the growth is legitimate, accept it with "pnpm weight:save" and say why in the pull request.'
		)
	}
	if (process.env.SAVE_PAGE_WEIGHT) writeFileSync(FILE, `${JSON.stringify(current, null, '\t')}\n`)
})
