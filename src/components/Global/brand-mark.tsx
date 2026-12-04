import { BRAND_PATH } from './brand-path'

type Props = { className?: string; label?: string }
export default function BrandMark({ className, label }: Props) {
	return (
		<svg
			className={className}
			viewBox="34 112 148 84"
			fill="currentColor"
			role={label ? 'img' : undefined}
			aria-label={label}
			aria-hidden={label ? undefined : true}
			focusable="false"
		>
			<path d={BRAND_PATH} />
		</svg>
	)
}
