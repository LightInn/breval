'use client'

import { Canvas, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js'
import { BRAND_PATH, BRAND_VIEWBOX } from '@/components/Global/brand-path'
import { BACKDROP, useDitherPass } from './dither-pass'

const PETALS = 60
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a, b, t) => a + (b - a) * t
const smooth = (a, b, v) => {
	const t = clamp((v - a) / (b - a))
	return t * t * (3 - 2 * t)
}

function buildMark() {
	const svg = `<svg xmlns="http://www.w3.org/2000/svg"><path d="${BRAND_PATH}"/></svg>`
	const shapes = new SVGLoader().parse(svg).paths.flatMap(path => SVGLoader.createShapes(path))
	const geometry = new THREE.ExtrudeGeometry(shapes, {
		depth: 12,
		bevelEnabled: true,
		bevelThickness: 1.4,
		bevelSize: 0.7,
		bevelSegments: 1,
		curveSegments: 3,
	})
	const { x, y, width, height } = BRAND_VIEWBOX
	geometry.translate(-(x + width / 2), -(y + height / 2), -6)
	geometry.rotateX(Math.PI)
	geometry.scale(4.6 / width, 4.6 / width, 4.6 / width)
	geometry.computeVertexNormals()
	return geometry
}

/** Where the page is: scroll position and progress (0–1) through the pinned intro. */
function readScroll(reduced) {
	const vh = window.innerHeight
	const scroll = reduced ? 0 : window.scrollY
	const intro = document.getElementById('intro')
	const span = intro ? Math.max(1, intro.offsetHeight - vh) : vh * 4
	return { vh, scroll, span, progress: clamp(scroll / span), inIntro: scroll < span }
}

/** An opaque section fills the viewport, so nothing drawn here would be visible. */
function isCovered(vh) {
	for (const node of document.querySelectorAll('[data-stage-cover]')) {
		const rect = node.getBoundingClientRect()
		if (rect.top <= 0 && rect.bottom >= vh) return true
	}
	return false
}

function clearCanvas(gl) {
	gl.setRenderTarget(null)
	gl.setClearColor(0x000000, 0)
	gl.clear()
}

/** Hero: the mark floats beside the title. Statement: it settles in the centre, larger and dimmer. */
function poseMark(mesh, { wide, settle, t, time, pointer }) {
	const base = wide ? 1 : 0.5
	mesh.position.set(lerp(wide ? 2.5 : 0, 0, settle), lerp(wide ? 0.25 : 1.35, 0, settle), 0)
	mesh.scale.setScalar(lerp(base, base * (wide ? 2.5 : 3.6), settle))
	mesh.rotation.y = Math.sin(time * 0.4) * 0.38 + pointer[0] * 0.3 + t * Math.PI * 1.5
	mesh.rotation.x = Math.sin(time * 0.31) * 0.12 + pointer[1] * 0.2 + settle * 0.35
	mesh.rotation.z = Math.sin(time * 0.23) * 0.05
}

function driftPetals(mesh, seeds, dummy, time, scroll) {
	for (let i = 0; i < seeds.length; i++) {
		const p = seeds[i]
		const fall = (((p.y - time * p.speed + scroll * 0.0016 * p.size + 5) % 10) + 10) % 10
		dummy.position.set(p.x + Math.sin(time * 0.5 + p.sway) * 0.5, 5 - fall, p.z)
		dummy.rotation.set(time * p.spin, p.sway + time * p.spin * 0.6, time * 0.4 + p.sway)
		dummy.scale.setScalar(p.size)
		dummy.updateMatrix()
		mesh.setMatrixAt(i, dummy.matrix)
	}
	mesh.instanceMatrix.needsUpdate = true
}

/** Gain, fog, horizon and wipe for the current scroll position. */
function setAtmosphere(u, view, { wide, settle, t, air }) {
	const contact = document.getElementById('contact')
	// The horizon is anchored to the bottom edge of the contact section and scrolls with it.
	const edge = contact ? contact.getBoundingClientRect().bottom / view.vh : 9
	const closing = 1 - smooth(1, 1.45, edge)
	// After the intro, the paper stays until the next (opaque) section has covered the viewport.
	const held = view.scroll < view.span + view.vh + 2 ? 1 : 0
	u.uTime.value = air * 1.8
	u.uArcY.value = clamp(1 - edge, -0.6, 1.2)
	u.uArc.value = view.inIntro ? 0 : closing
	u.uGain.value = view.inIntro ? lerp(1, 0.09, settle) : 0.4
	u.uFog.value = view.inIntro ? lerp(0.42, 0.08, settle) : 0.22 - closing * 0.1
	u.uAside.value = view.inIntro && wide ? 1 - settle : 0
	u.uWipe.value = view.inIntro ? smooth(0.82, 0.995, t) : held
}

function Composition({ reduced }) {
	const { gl, size } = useThree()
	const mark = useRef(null)
	const petals = useRef(null)
	const state = useRef({ t: 0, time: 0, air: 0, lean: [0, 0], cleared: false })
	const geometry = useMemo(buildMark, [])
	const seeds = useMemo(
		() =>
			Array.from({ length: PETALS }, () => ({
				x: (Math.random() - 0.5) * 16,
				y: (Math.random() - 0.5) * 10,
				z: -4 + Math.random() * 6,
				speed: 0.18 + Math.random() * 0.4,
				sway: Math.random() * Math.PI * 2,
				spin: (Math.random() - 0.5) * 2.4,
				size: 0.6 + Math.random() * 0.9,
			})),
		[]
	)
	const dummy = useMemo(() => new THREE.Object3D(), [])

	useEffect(() => () => geometry.dispose(), [geometry])

	useDitherPass(
		(uniforms, { delta, pace, pointer }) => {
			const s = state.current
			// The mark follows the visitor's pace: when they stop, it glides to a halt and settles as muxels.
			// The petals and the haze behind it have their own time, so the page always stays alive.
			s.time += Math.min(delta, 0.1) * pace
			if (!reduced) s.air += Math.min(delta, 0.1)
			const time = s.time
			const follow = (1 - Math.exp(-delta * 6)) * pace
			s.lean = s.lean.map((value, axis) => lerp(value, pointer[axis], follow))
			const view = readScroll(reduced)
			s.t = reduced ? 0 : lerp(s.t, view.progress, 1 - Math.exp(-delta * 7))
			if (!reduced && isCovered(view.vh)) {
				if (!s.cleared) clearCanvas(gl)
				s.cleared = true
				return false
			}
			s.cleared = false

			const settle = smooth(0.06, 0.34, s.t)
			const wide = size.width / size.height > 1.05
			if (mark.current) {
				mark.current.visible = view.inIntro || reduced
				poseMark(mark.current, { wide, settle, t: s.t, time, pointer: s.lean })
			}
			if (petals.current) driftPetals(petals.current, seeds, dummy, s.air, view.scroll)
			setAtmosphere(uniforms, view, { wide, settle, t: s.t, air: s.air })
			return true
		},
		{
			reduced,
			backdrop: true,
			// Only a pointer on the mark's side of the hero moves it; reading the text does not.
			touches: (x, y) => {
				const view = readScroll(reduced)
				return view.progress < 0.1 && x > window.innerWidth * 0.5 && y > view.vh * 0.12 && y < view.vh * 0.76
			},
		}
	)

	return (
		<>
			<ambientLight intensity={0.22} />
			<directionalLight intensity={2.6} position={[3, 4, 6]} />
			<directionalLight intensity={0.9} position={[-5, -2, 2]} />
			<mesh geometry={geometry} ref={mark}>
				<meshStandardMaterial color="#ffffff" flatShading metalness={0.15} roughness={0.5} side={THREE.DoubleSide} />
			</mesh>
			<instancedMesh args={[undefined, undefined, PETALS]} frustumCulled={false} layers={BACKDROP} ref={petals}>
				<circleGeometry args={[0.07, 5]} />
				<meshBasicMaterial color="#8c8c8c" side={THREE.DoubleSide} />
			</instancedMesh>
		</>
	)
}

/** The fixed WebGL backdrop of the home page: a dithered 3D scene driven by scroll. */
export default function DitherStage({ reduced = false }) {
	return (
		<div aria-hidden="true" className="dither-stage" data-reduced={reduced}>
			<Canvas
				camera={{ position: [0, 0, 9], fov: 35 }}
				dpr={[1, 2]}
				frameloop={reduced ? 'demand' : 'always'}
				gl={{ antialias: false, alpha: true, powerPreference: 'high-performance' }}
			>
				<Composition reduced={reduced} />
			</Canvas>
		</div>
	)
}
