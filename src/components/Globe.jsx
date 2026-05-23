import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

const EARTH_R = 6371

function toVec3(lat, lng, altKm) {
  const r = 1 + altKm / EARTH_R
  const phi = (90 - lat) * Math.PI / 180
  const theta = (lng + 180) * Math.PI / 180
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
     r * Math.cos(phi),
     r * Math.sin(phi) * Math.sin(theta)
  )
}

function buildTrail(points) {
  const pos = [], col = []
  const n = points.length
  const blue = new THREE.Color(0x00aaff)
  const orange = new THREE.Color(0xff6600)
  const red = new THREE.Color(0xff1100)
  for (let i = 0; i < n - 1; i++) {
    const p = points[i], q = points[i + 1]
    if (Math.abs(p.lng - q.lng) > 90) continue
    const f = i / n
    const c = f < 0.5
      ? new THREE.Color().lerpColors(blue, orange, f * 2)
      : new THREE.Color().lerpColors(orange, red, (f - 0.5) * 2)
    const a = toVec3(p.lat, p.lng, p.alt)
    const b = toVec3(q.lat, q.lng, q.alt)
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z)
    col.push(c.r, c.g, c.b, c.r, c.g, c.b)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3))
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3))
  return new THREE.LineSegments(geo,
    new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6 }))
}

export default function Globe({ trajectory, pointIndex }) {
  const mountRef = useRef(null)
  // Mutable refs shared between setup effect and position effect
  const satRef = useRef(null)
  const camRef = useRef(null)
  const ctrlRef = useRef(null)

  // Build scene once when trajectory arrives
  useEffect(() => {
    const el = mountRef.current
    if (!el || !trajectory.length) return

    const W = el.clientWidth, H = el.clientHeight
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(W, H)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x000000)
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()

    // Stars
    const sv = new Float32Array(4000 * 3)
    for (let i = 0; i < sv.length; i++) sv[i] = (Math.random() - 0.5) * 80
    const sg = new THREE.BufferGeometry()
    sg.setAttribute('position', new THREE.BufferAttribute(sv, 3))
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.06 })))

    // Earth
    const tl = new THREE.TextureLoader()
    scene.add(new THREE.Mesh(
      new THREE.SphereGeometry(1, 64, 64),
      new THREE.MeshPhongMaterial({
        map: tl.load('/earth.jpg'),
        specularMap: tl.load('/earth_spec.jpg'),
        normalMap: tl.load('/earth_normal.jpg'),
        shininess: 6,
      })
    ))
    scene.add(new THREE.AmbientLight(0xffffff, 0.4))
    const sun = new THREE.DirectionalLight(0xffffff, 1.4)
    sun.position.set(5, 3, 5)
    scene.add(sun)

    // Full 30-day orbital trail
    scene.add(buildTrail(trajectory))

    // Satellite — large bright dot, always visible
    const sat = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x00ffff })
    )
    scene.add(sat)
    satRef.current = sat

    // Camera
    const camera = new THREE.PerspectiveCamera(45, W / H, 0.01, 200)
    camera.position.set(0, 0, 3.4)
    camera.lookAt(0, 0, 0)
    camRef.current = camera

    // OrbitControls — user can still drag manually
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.07
    controls.minDistance = 1.5
    controls.maxDistance = 7
    ctrlRef.current = controls

    const onResize = () => {
      const W = el.clientWidth, H = el.clientHeight
      camera.aspect = W / H
      camera.updateProjectionMatrix()
      renderer.setSize(W, H)
    }
    window.addEventListener('resize', onResize)

    let frameId
    const tick = () => {
      frameId = requestAnimationFrame(tick)
      controls.update()
      renderer.render(scene, camera)
    }
    tick()

    return () => {
      cancelAnimationFrame(frameId)
      window.removeEventListener('resize', onResize)
      controls.dispose()
      renderer.dispose()
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement)
    }
  }, [trajectory])

  // Move satellite + nudge camera to its hemisphere whenever playhead changes
  useEffect(() => {
    const sat = satRef.current
    const camera = camRef.current
    const controls = ctrlRef.current
    if (!sat || !camera || !controls || !trajectory.length) return

    const p = trajectory[Math.min(pointIndex, trajectory.length - 1)]
    if (!p) return

    // Place satellite dot
    sat.position.copy(toVec3(p.lat, p.lng, p.alt))

    // Nudge controls.target toward the satellite's ground point so the camera
    // slowly rotates to face the right hemisphere — no orbit-chasing, just
    // ensuring the satellite stays on the visible side over time
    const ground = toVec3(p.lat, p.lng, 0)
    controls.target.lerp(ground, 0.015)
  }, [pointIndex, trajectory])

  return <div ref={mountRef} className="w-full h-full" />
}
