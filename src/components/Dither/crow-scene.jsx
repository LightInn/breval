'use client'

import { useGLTF } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Suspense, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useDitherPass } from './dither-pass'

const MODEL = '/3D/crow_fly-transformed.glb'
// Turns the model so it travels beak-first toward screen right (the wrapper mirrors it for flights back).
const HEADING = 0

function Bird() {
	const group = useRef(null)
	const { scene } = useGLTF(MODEL)
	// The mesh is rigid and sits far from its origin: re-centre it, then glide it by hand.
	const model = useMemo(() => {
		const clone = scene.clone(true)
		const centre = new THREE.Box3().setFromObject(clone).getCenter(new THREE.Vector3())
		clone.position.sub(centre)
		return clone
	}, [scene])
	useDitherPass((uniforms, frame) => {
		uniforms.uGain.value = 1.1
		// The crow is nearly black: the floor keeps its silhouette as a field of dots.
		uniforms.uFloor.value = 0.42
		uniforms.uTint.value = 0.25
		const time = frame.clock.elapsedTime
		if (group.current) {
			// A glide: slow banking, a little pitch, a bob on the air.
			group.current.rotation.z = Math.sin(time * 1.3) * 0.22
			group.current.rotation.x = Math.sin(time * 0.9 + 1) * 0.1
			group.current.position.y = Math.sin(time * 2.1) * 0.5
		}
		return true
	})
	return (
		<group ref={group}>
			<group rotation={[0, HEADING, 0]}>
				<primitive object={model} />
			</group>
		</group>
	)
}

/** The hand-made flying crow, gliding in place, drawn through the ordered-dither pass. */
export default function CrowScene({ active = true }) {
	return (
		<Canvas
			camera={{ position: [-5, 15, 17], fov: 30, near: 1, far: 200 }}
			dpr={1}
			frameloop={active ? 'always' : 'never'}
			gl={{ antialias: false, alpha: true, powerPreference: 'low-power' }}
			onCreated={({ camera }) => camera.lookAt(0, 0, 0)}
		>
			<ambientLight intensity={0.9} />
			<directionalLight intensity={2.6} position={[-10, 20, 16]} />
			<Suspense fallback={null}>
				<Bird />
			</Suspense>
		</Canvas>
	)
}
