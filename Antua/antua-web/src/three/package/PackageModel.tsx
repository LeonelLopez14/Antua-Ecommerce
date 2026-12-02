import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { CircleGeometry, DoubleSide, MeshStandardMaterial, type BufferAttribute, type Group, type Mesh } from 'three'
import { createPackageGeometry } from './createPackageGeometry'
import { createFrontTexture } from './frontTexture'
import type { PackageConfig, PackageTheme } from './packageConfig'
import { clamp01, type PackageFrame } from './packageTimeline'

interface PackageModelProps {
  config: PackageConfig
  theme: PackageTheme
  /** Estado del cuadro actual (lo calcula PackageScene a partir del scroll). */
  frame: RefObject<PackageFrame>
  /** Flotación en reposo (false con la animación pausada por el usuario). */
  floating: boolean
}

/**
 * El paquete: cuerpo y franja superior (ver createPackageGeometry), con el frente impreso y una tapa
 * oscura adentro que aparece al abrirlo.
 *
 * El rasgado se hace sobre la franja, en la CPU (unos mil vértices): la parte que ya se rasgó (de
 * izquierda a derecha, según `tear`) se separa y se curva hacia afuera; después la franja entera gira
 * sobre su extremo derecho y se va (`peel`). Es más simple y robusto que descartar fragmentos en un
 * shader, y se ve igual (docs/guia-paquete-3d.md).
 */
export function PackageModel({ config, theme, frame, floating }: PackageModelProps) {
  const rootRef = useRef<Group>(null)
  const stripRef = useRef<Mesh>(null)
  const insideRef = useRef<Mesh>(null)
  const last = useRef({ tear: -1, peel: -1 })

  const { body, strip, tearLine } = useMemo(() => createPackageGeometry(config), [config])
  // Posiciones originales de la franja: la deformación siempre parte de acá (reversible).
  const stripBase = useMemo(() => Float32Array.from(strip.getAttribute('position').array), [strip])
  const front = useMemo(() => createFrontTexture(config, theme), [config, theme])
  const materials = useMemo(() => {
    const paper = { roughness: 0.78, metalness: 0, transparent: true }
    return {
      front: new MeshStandardMaterial({ ...paper, map: front }),
      back: new MeshStandardMaterial({ ...paper, color: theme.paper }),
      inside: new MeshStandardMaterial({ color: theme.inside, roughness: 1, side: DoubleSide, transparent: true }),
    }
  }, [front, theme])
  const insideGeometry = useMemo(() => new CircleGeometry(1, 40), [])

  // Todo lo creado a mano se libera al desmontar o al cambiar de tema (sin fugas de memoria).
  useEffect(() => () => {
    body.dispose()
    strip.dispose()
  }, [body, strip])
  useEffect(() => () => front.dispose(), [front])
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials])
  useEffect(() => () => insideGeometry.dispose(), [insideGeometry])

  const halfW = config.width / 2
  const hingeY = config.height / 2 - config.sealHeight

  useFrame(({ clock }) => {
    const f = frame.current
    const root = rootRef.current
    if (!f || !root) return

    // Reposo: flota y se balancea; a medida que se abre, se aquieta.
    const calm = 1 - clamp01(f.tear * 1.5)
    const t = floating ? clock.getElapsedTime() : 0
    const w = (Math.PI * 2) / (config.idle.duration * 2)
    root.position.y = f.packageY + Math.sin(t * w) * config.idle.float * calm
    root.rotation.y = Math.sin(t * w * 0.7) * config.idle.sway * calm
    root.rotation.z = Math.sin(t * w * 0.5) * config.idle.sway * 0.25 * calm
    root.rotation.x = f.tilt
    root.visible = f.packageOpacity > 0.01
    for (const m of [materials.front, materials.back, materials.inside]) m.opacity = f.packageOpacity

    const inside = insideRef.current
    if (inside) inside.visible = f.tear > 0.02

    // Franja: solo se recalcula si cambió el rasgado o el despegue.
    const mesh = stripRef.current
    if (!mesh || (f.tear === last.current.tear && f.peel === last.current.peel)) return
    last.current = { tear: f.tear, peel: f.peel }
    const position = mesh.geometry.getAttribute('position') as BufferAttribute
    const out = position.array as Float32Array
    const theta = f.peel * 1.9 // giro de toda la franja sobre su extremo derecho
    const [tx, ty, tz] = config.peelTravel
    for (let i = 0; i < out.length; i += 3) {
      let x = stripBase[i] ?? 0
      let y = stripBase[i + 1] ?? 0
      let z = stripBase[i + 2] ?? 0
      // 1) Rasgado: el tramo ya rasgado se suelta y se curva hacia afuera, más lejos de la costura.
      const u = (x + halfW) / config.width
      const free = clamp01((f.tear * 1.25 - u) / 0.25)
      const above = Math.max(0, y - tearLine(x))
      const curl = free * config.peelCurl * (0.25 + above * 2.2)
      y += free * 0.05
      z += Math.sin(curl) * (0.15 + above)
      y -= (1 - Math.cos(curl)) * above * 0.5
      // 2) Despegue: gira sobre el extremo derecho de la costura y viaja hacia arriba y afuera.
      if (theta > 0) {
        const dx = x - halfW
        const dy = y - hingeY
        x = halfW + dx * Math.cos(theta) - dy * Math.sin(theta)
        y = hingeY + dx * Math.sin(theta) + dy * Math.cos(theta)
        x += tx * f.peel
        y += ty * f.peel
        z += tz * f.peel
      }
      out[i] = x
      out[i + 1] = y
      out[i + 2] = z
    }
    position.needsUpdate = true
    mesh.geometry.computeVertexNormals()
    mesh.geometry.computeBoundingSphere()
    mesh.visible = f.peel < 0.98
  })

  return (
    <group ref={rootRef}>
      <mesh geometry={body} material={[materials.front, materials.back]} />
      <mesh ref={stripRef} geometry={strip} material={[materials.front, materials.back]} />
      {/* Interior: una tapa oscura justo debajo de la línea de rasgado, que se ve al abrir. */}
      <mesh
        ref={insideRef}
        geometry={insideGeometry}
        material={materials.inside}
        position={[0, config.tearY - 0.06, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[halfW * 0.94, config.depth * 0.9, 1]}
      />
    </group>
  )
}
