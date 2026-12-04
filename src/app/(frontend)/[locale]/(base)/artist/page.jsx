import RouteArt from '@/components/Global/route-art'
import Gallery from './Gallery'

export default function ArtistPage() {
	return (
		<>
			<Gallery />
			<RouteArt kind="artist" />
		</>
	)
}
