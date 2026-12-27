'use client'

import { useGLTF } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Suspense, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useDitherPass } from './dither-pass'

const MODEL = '/3D/crow_fly-transformed.glb'
// Turns the model so it travels beak-first toward screen right (the wrapper mirrors it for flights back).
const HEADING = 0

// The model is one rigid mesh (no wing bones): its wings lie along local Z, the body along X.
const BODY = 1.1
const SPAN = 6.6

const WING_PARS = /* glsl */ `
uniform float uFlap;
uniform float uPower;
// Angle of the wing at distance d from the shoulder: the tip trails the root, like a whip.
float wingAngle(float d) {
	float reach = clamp(d / ${SPAN.toFixed(1)}, 0.0, 1.0);
	float beat = sin(uFlap - reach * 1.5);
	return (beat * 0.78 * uPower + 0.14) * (0.35 + 0.65 * reach);
}
`
const WING_NORMAL = /* glsl */ `
{
	float wd = max(abs(position.z) - ${BODY.toFixed(1)}, 0.0);
	if (wd > 0.0) {
		float wa = wingAngle(wd) * sign(position.z);
		float c = cos(wa);
		float s = sin(wa);
		objectNormal = vec3(objectNormal.x, objectNormal.y * c + objectNormal.z * s, objectNormal.z * c - objectNormal.y * s);
	}
}
`
const WING_POSITION = /* glsl */ `
{
	float wd = max(abs(position.z) - ${BODY.toFixed(1)}, 0.0);
	if (wd > 0.0) {
		float side = sign(position.z);
		float wa = wingAngle(wd);
		transformed.y += sin(wa) * wd;
		transformed.z = side * (${BODY.toFixed(1)} + cos(wa) * wd);
	}
}
`

/** Gives the rigid mesh a wingbeat by folding its vertices around the shoulders in the vertex shader. */
function flappingMaterial(source, uniforms) {
	const material = source.clone()
	material.onBeforeCompile = shader => {
		shader.uniforms.uFlap = uniforms.uFlap
		shader.uniforms.uPower = uniforms.uPower
		shader.vertexShader = shader.vertexShader
			.replace('#include <common>', `#include <common>\n${WING_PARS}`)
			.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${WING_NORMAL}`)
			.replace('#include <begin_vertex>', `#include <begin_vertex>\n${WING_POSITION}`)
	}
	return material
}

function Bird() {
	const group = useRef(null)
	const { scene } = useGLTF(MODEL)
	const wings = useMemo(() => ({ uFlap: { value: 0 }, uPower: { value: 1 } }), [])
	// The mesh sits far from its origin: re-centre it, then fly it by hand.
	const model = useMemo(() => {
		const clone = scene.clone(true)
		clone.traverse(node => {
			if (node.isMesh) {
				node.material = flappingMaterial(node.material, wings)
				node.frustumCulled = false
			}
		})
		const centre = new THREE.Box3().setFromObject(clone).getCenter(new THREE.Vector3())
		clone.position.sub(centre)
		return clone
	}, [scene, wings])
	useDitherPass(
		(uniforms, { frame, delta }) => {
			uniforms.uGain.value = 1.1
			// The crow is nearly black: the floor keeps its silhouette as a field of dots.
			uniforms.uFloor.value = 0.42
			uniforms.uTint.value = 0.25
			const time = frame.clock.elapsedTime
			// A few strong beats, then a glide on spread wings, and again.
			const effort = THREE.MathUtils.smoothstep(Math.sin(time * 0.85), -0.35, 0.25)
			wings.uPower.value = 0.12 + effort * 0.88
			wings.uFlap.value += delta * (5 + effort * 13)
			if (group.current) {
				// The body answers the wings: it lifts on each downstroke, sinks while gliding, and banks slowly.
				const beat = Math.sin(wings.uFlap.value - 1.2) * effort
				group.current.position.y = beat * 0.45 - (1 - effort) * 0.5
				group.current.rotation.z = Math.sin(time * 0.9) * 0.2
				group.current.rotation.x = Math.sin(time * 0.6 + 1) * 0.12 - effort * 0.08
				group.current.rotation.y = Math.sin(time * 0.38) * 0.42
			}
			return true
		},
		{ restless: true }
	)
	return (
		<group ref={group}>
			<group rotation={[0, HEADING, 0]}>
				<primitive object={model} />
			</group>
		</group>
	)
}

/** The hand-made flying crow, flying in place, drawn through the ordered-dither pass. */
export default function CrowScene({ active = true }) {
	return (
		<Canvas
			camera={{ position: [-5, 15, 17], fov: 30, near: 1, far: 200 }}
			dpr={[1, 2]}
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
