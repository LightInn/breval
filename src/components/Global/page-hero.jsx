/** Shared editorial header for inner pages: mono eyebrow, display title with a pixel accent, dithered horizon. */
export default function PageHero({ eyebrow, title, accent, description, children }) {
	return (
		<header className="page-hero">
			<p className="eyebrow">
				<span className="text-primary">●</span> {eyebrow}
			</p>
			<h1 className="display">
				{title}
				{title && accent ? ' ' : null}
				{accent ? <span className="font-pixel text-primary">{accent}</span> : null}
			</h1>
			{description ? <p className="page-hero__lede">{description}</p> : null}
			{children}
			<div aria-hidden="true" className="dither-edge dither-edge--up page-hero__horizon" />
		</header>
	)
}
