'use client'

import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { readStageTokens } from '@/lib/dither'

const vertex = /* glsl */ `
void main() {
	gl_Position = vec4(position.xy, 0.0, 1.0);
}`

// One pass turns the low-resolution scene into ordered (Bayer 8×8) dots, adds the
// atmosphere (fog, horizon arc) and draws the dithered wipe between surfaces.
const fragment = /* glsl */ `
precision highp float;
uniform sampler2D tScene;
uniform vec2 uRes;
uniform float uCell;
uniform vec3 uInk;
uniform vec3 uInk2;
uniform vec3 uPaper;
uniform float uTime;
uniform float uGain;
uniform float uArc;
uniform float uArcY;
uniform float uFog;
uniform float uWipe;
uniform float uFloor;
uniform float uTint;
uniform float uDark;

float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
	float v = 0.0, a = 0.5;
	for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
	return v;
}

void main() {
	vec2 cell = floor(gl_FragCoord.xy / uCell);
	vec2 uv = (cell + 0.5) * uCell / uRes;
	float aspect = uRes.x / uRes.y;
	vec2 q = vec2((uv.x - 0.5) * aspect, uv.y);

	vec4 scene = texture2D(tScene, uv);
	// On a dark surface bright areas carry the dots; on paper it is the dark areas.
	// uFloor keeps the faintest parts of a model readable as sparse dots instead of vanishing.
	float tone = min(dot(scene.rgb, vec3(0.299, 0.587, 0.114)), 1.0);
	float lum = mix(scene.a * (1.0 - tone), tone, uDark) * uGain + uFloor * scene.a;

	float radius = 2.4 * max(aspect, 0.75);
	float d = length(q - vec2(0.0, uArcY + 0.16 + 0.1 * uArc - radius));
	float arc = smoothstep(radius + 0.09, radius, d) * smoothstep(radius - 0.42, radius, d);
	arc *= (0.72 + 0.28 * noise(vec2(q.x * 3.0 + uTime * 0.12, uTime * 0.2))) * uArc;

	float fog = smoothstep(0.42, 0.92, fbm(q * 1.5 + vec2(uTime * 0.03, -uTime * 0.02))) * uFog * 0.5;

	float value = clamp(lum + arc * 0.92 + fog, 0.0, 1.0);
	float threshold = bayer8(cell);
	float on = step(threshold + 0.0078, value);

	vec2 f = fract(gl_FragCoord.xy / uCell);
	float gap = step(1.0 / uCell, f.x) * step(1.0 / uCell, f.y);

	vec3 ink = mix(uInk, uInk2, clamp(arc * 0.75 + fog * 1.6, 0.0, 0.85));
	// uTint lets a model keep a trace of its own palette instead of the single ink.
	vec3 own = scene.rgb / max(max(scene.r, max(scene.g, scene.b)), 0.001);
	ink = mix(ink, mix(own * 0.5, mix(own, vec3(1.0), 0.25), uDark), uTint * scene.a);
	float alpha = on * gap;

	float front = uv.y * 0.55 + threshold * 0.45;
	float wipe = step(front, uWipe * 1.06 - 0.03);
	vec3 color = mix(ink, uPaper, wipe);
	alpha = max(alpha, wipe);

	gl_FragColor = vec4(color * alpha, alpha);
}`

/**
 * Call inside an R3F <Canvas>. Takes over rendering: the scene is drawn small into a target,
 * then one full-screen pass turns it into ordered dots in the surface's inks.
 * `onFrame(uniforms, frame, delta)` runs first each frame; return false to skip drawing.
 */
export function useDitherPass(onFrame) {
	const { gl, size, scene, camera, invalidate } = useThree()
	const cell = size.width < 640 ? 3 : 4
	const target = useMemo(
		() =>
			new THREE.WebGLRenderTarget(4, 4, {
				minFilter: THREE.NearestFilter,
				magFilter: THREE.NearestFilter,
				depthBuffer: true,
			}),
		[]
	)
	const post = useMemo(() => {
		const material = new THREE.ShaderMaterial({
			vertexShader: vertex,
			fragmentShader: fragment,
			transparent: true,
			depthTest: false,
			depthWrite: false,
			blending: THREE.NoBlending,
			uniforms: {
				tScene: { value: target.texture },
				uRes: { value: new THREE.Vector2(1, 1) },
				uCell: { value: 4 },
				uInk: { value: new THREE.Vector3(1, 0.5, 0.75) },
				uInk2: { value: new THREE.Vector3(0.58, 0.77, 0.99) },
				uPaper: { value: new THREE.Vector3(1, 1, 1) },
				uTime: { value: 0 },
				uGain: { value: 1 },
				uArc: { value: 0 },
				uArcY: { value: 0 },
				uFog: { value: 0 },
				uWipe: { value: 0 },
				uFloor: { value: 0 },
				uTint: { value: 0 },
				uDark: { value: 1 },
			},
		})
		const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
		quad.frustumCulled = false
		const postScene = new THREE.Scene()
		postScene.add(quad)
		return { scene: postScene, camera: new THREE.Camera(), material }
	}, [target])
	const uniforms = post.material.uniforms

	useEffect(() => {
		target.setSize(Math.ceil(size.width / cell), Math.ceil(size.height / cell))
		uniforms.uRes.value.set(size.width, size.height)
		uniforms.uCell.value = cell
		invalidate()
	}, [size, cell, target, uniforms, invalidate])

	useEffect(() => {
		// Inks come from the surface the canvas sits on, so paper sections get their own.
		const read = () => {
			const tokens = readStageTokens(gl.domElement)
			uniforms.uInk.value.fromArray(tokens.ink)
			uniforms.uInk2.value.fromArray(tokens.ink2)
			uniforms.uPaper.value.fromArray(tokens.paper)
			uniforms.uDark.value = tokens.dark ? 1 : 0
			invalidate()
		}
		read()
		const observer = new MutationObserver(read)
		observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
		return () => observer.disconnect()
	}, [gl, uniforms, invalidate])

	useEffect(
		() => () => {
			target.dispose()
			post.material.dispose()
		},
		[target, post]
	)

	useFrame((frame, delta) => {
		if (onFrame?.(uniforms, frame, delta) === false) return
		gl.setRenderTarget(target)
		gl.setClearColor(0x000000, 0)
		gl.clear()
		gl.render(scene, camera)
		gl.setRenderTarget(null)
		gl.clear()
		gl.render(post.scene, post.camera)
	}, 1)
}
