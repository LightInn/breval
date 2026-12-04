import Link from 'next/link'
import { legalCopy } from '@/lib/legal-copy'
export default function LegalPage({ locale, kind }: { locale: string; kind: 'privacy' | 'terms' }) {
	const fr = locale === 'fr'
	const copy = legalCopy[fr ? 'fr' : 'en'][kind]
	return (
		<main className="legal">
			<Link className="a-link" href={`/${locale}`}>
				{fr ? 'Retour à l’accueil' : 'Back to home'}
			</Link>
			<header className="legal__header">
				<p className="eyebrow">
					<span className="text-primary">●</span> brev.al / {kind}
				</p>
				<h1 className="display">{copy.title}</h1>
				<p className="legal__intro">{copy.intro}</p>
			</header>
			<div className="legal__sections">
				{copy.sections.map(([title, body], index) => (
					<section key={title}>
						<p className="eyebrow font-pixel text-primary">{String(index + 1).padStart(2, '0')}</p>
						<h2>{title}</h2>
						<p>{body}</p>
					</section>
				))}
			</div>
			<a className="a-btn a-btn--ghost" href="mailto:breval.lefloch@gmail.com">
				breval.lefloch@gmail.com
			</a>
		</main>
	)
}
