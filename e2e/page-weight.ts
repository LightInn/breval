/** Kilobytes transferred by a page, per kind of resource. */
export type Weight = Record<string, number>

/** Growth, compared with the saved version of the page, from which it is worth asking why. */
export const GROWTH = 0.1
/** Below this many kilobytes a growth is noise, whatever its percentage. */
const NOISE = 5

export const total = (weight: Weight) => Object.values(weight).reduce((sum, value) => sum + value, 0)

/** One sentence per part of the page (or the whole page) that grew past the threshold. */
export function findGrowth(before: Weight, now: Weight): string[] {
	const parts = [...new Set([...Object.keys(before), ...Object.keys(now)])].map(kind => [
		kind,
		before[kind] ?? 0,
		now[kind] ?? 0,
	])
	return [['total', total(before), total(now)], ...parts]
		.filter(([, old, value]: [string, number, number]) => value - old > Math.max(old * GROWTH, NOISE))
		.map(([kind, old, value]: [string, number, number]) => {
			const change = old ? `+${Math.round((value / old - 1) * 100)}%` : 'new'
			return `${kind} ${Math.round(old)} → ${Math.round(value)} KB (${change})`
		})
}
