import { Suspense } from 'react'
import Footer from '@/components/Global/footer'
import MotionFeatures from '@/components/Global/motion-features'
import Navigation from '@/components/Global/navigation'
import Pointer from '@/components/Global/pointer'
import RouteCurtain from '@/components/Global/route-curtain'
import ScrollFx from '@/components/Global/scroll-fx'
import { ThemeProvider } from '@/components/Global/theme-provider'
import Wanderers from '@/components/Global/wanderers'
import { getDictionary } from '@/lib/get-dictionary'
export default async function RootLayout({ children, params }) {
	const { locale } = await params
	const dict = await getDictionary(locale)
	return (
		<ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} forcedTheme="dark">
			<Pointer />
			<RouteCurtain />
			<ScrollFx />
			<Wanderers />
			<Suspense fallback={null}>
				<Navigation dict={dict} />
			</Suspense>
			<MotionFeatures>{children}</MotionFeatures>
			<Footer locale={locale} />
		</ThemeProvider>
	)
}
