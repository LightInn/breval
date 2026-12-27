'use client'

import { useAnimations, useGLTF } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import { SkeletonUtils } from 'three-stdlib'
import { useDitherPass } from './dither-pass'

const MODEL = '/3D/crow_tree-transformed.glb'
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))

// Framings of the hand-made model: the whole sakura tree, or close on the crow perched in it.
const VIEWS = {
	// The model spans roughly 64 × 46 × 64 units, with the crow perched near (-2, 14, -3).
	// `shift` slides the model sideways (as a share of the half-width) when the canvas is wide.
	tree: { position: [0, 26, 150], target: [0, 17, 0], fov: 34, turn: 1.1, shift: 0.5, narrow: 178 },
	crow: { position: [24, 20, 36], target: [-2, 14, -3], fov: 30, turn: 0.45 },
}

function Tree({ view, reduced }) {
	const group = useRef(null)
	const motion = useRef({ time: 0, lean: 0 })
	const { gl, camera } = useThree()
	const { animations, scene } = useGLTF(MODEL)
	const model = useMemo(() => SkeletonUtils.clone(scene), [scene])
	const { actions, mixer } = useAnimations(animations, group)
	const { target, turn, shift = 0, narrow, position, fov } = VIEWS[view]

	useEffect(() => {
		camera.lookAt(...target)
	}, [camera, target])
	useEffect(() => {
		if (reduced) return
		actions.idle?.play()
		actions.wind?.play()
	}, [actions, reduced])
	useDitherPass(
		(uniforms, { delta, pace, pointer }) => {
			const rect = gl.domElement.getBoundingClientRect()
			const vh = window.innerHeight
			if (rect.bottom < 0 || rect.top > vh) return false
			uniforms.uGain.value = 0.95
			uniforms.uFloor.value = 0.14
			uniforms.uTint.value = 0.6
			// The model turns as its frame travels up the viewport, and leans toward the pointer.
			const m = motion.current
			// Wind, sway and lean all follow the visitor's pace, so the tree comes to rest when they do.
			m.time += Math.min(delta, 0.1) * pace
			m.lean += (pointer[0] - m.lean) * (1 - Math.exp(-delta * 6)) * pace
			mixer.timeScale = pace
			const travel = clamp(1 - (rect.top + rect.height) / (vh + rect.height))
			const sway = reduced ? 0 : Math.sin(m.time * 0.25) * 0.12
			if (!group.current) return true
			group.current.rotation.y = -0.5 + travel * turn + m.lean * 0.25 + sway
			// Wide canvases place the model to one side; narrow ones step back so it never touches an edge.
			const aspect = rect.width / rect.height
			const wide = aspect > 1.25
			const distance = wide || !narrow ? position[2] : narrow
			if (camera.position.z !== distance) {
				camera.position.z = distance
				camera.lookAt(...target)
			}
			const halfWidth = Math.tan((fov * Math.PI) / 360) * distance * aspect
			group.current.position.x = wide ? halfWidth * shift : 0
			return true
		},
		{
			reduced,
			// Only a pointer over the tree itself moves it; reading beside it does not.
			touches: (x, y) => {
				const rect = gl.domElement.getBoundingClientRect()
				const left = rect.width / rect.height > 1.25 ? rect.left + rect.width * shift : rect.left
				return x > left && x < rect.right && y > rect.top && y < rect.bottom
			},
		}
	)

	return (
		<group ref={group}>
			<primitive object={model} />
		</group>
	)
}

/** The sakura tree and its crow, drawn through the ordered-dither pass. Fills its parent. */
export default function SakuraScene({ view = 'tree', reduced = false }) {
	const { position, fov } = VIEWS[view]
	return (
		<Canvas
			camera={{ position, fov, near: 1, far: 800 }}
			dpr={[1, 2]}
			frameloop={reduced ? 'demand' : 'always'}
			gl={{ antialias: false, alpha: true, powerPreference: 'high-performance' }}
		>
			<ambientLight intensity={0.55} />
			<directionalLight intensity={2.4} position={[14, 30, 24]} />
			<directionalLight intensity={0.9} position={[-18, 8, -12]} />
			<Suspense fallback={null}>
				<Tree reduced={reduced} view={view} />
			</Suspense>
		</Canvas>
	)
}
