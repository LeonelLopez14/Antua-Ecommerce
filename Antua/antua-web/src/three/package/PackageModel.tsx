import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  CircleGeometry,
  DoubleSide,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PMREMGenerator,
  type BufferAttribute,
  type Group,
  type Mesh,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { createPackageGeometry } from './createPackageGeometry'
import { createContactShadowTexture, createPlasticMap, createStickerTexture } from './frontTexture'
import type { PackageConfig, PackageTheme } from './packageConfig'
import { clamp01, type PackageFrame } from './packageTimeline'

/**
 * Calidad del plástico:
 * - `transmission`: MeshPhysicalMaterial con transmisión (refracta lo que hay detrás). Solo en
 *   escritorio sin señales de equipo modesto: dibuja la escena una vez más, a media resolución.
 * - `basic`: el mismo material sin transmisión, transparente por opacidad, con el mismo reflejo del
 *   entorno (el "reflejo falso"). Teléfonos y equipos modestos.
 */
export type PlasticQuality = 'transmission' | 'basic'

interface PackageModelProps {
  config: PackageConfig
  theme: PackageTheme
  quality: PlasticQuality
  /** Estado del cuadro actual (lo calcula PackageScene a partir del scroll). */
  frame: RefObject<PackageFrame>
  /** Flotación en reposo (false con la animación pausada por el usuario). */
  floating: boolean
  /** El grupo del paquete: la escena lo usa para mover las galletas de adentro con la bolsa. */
  rootRef: RefObject<Group | null>
}

/**
 * El paquete: una bolsa de plástico transparente (cuerpo y franja superior, ver createPackageGeometry)
 * con el logo impreso como sticker. Las galletas que se ven adentro son las mismas que después salen
 * (PackageScene).
 *
 * El rasgado se hace sobre la franja, en la CPU (unos mil vértices): la parte que ya se rasgó (de
 * izquierda a derecha, según `tear`) se separa y se curva hacia afuera; después la franja entera gira
 * sobre su extremo derecho y se va (`peel`). No descarta fragmentos en un shader, así que funciona
 * igual con el material transparente (docs/guia-paquete-3d.md).
 */
export function PackageModel({ config, theme, quality, frame, floating, rootRef }: PackageModelProps) {
  const gl = useThree((state) => state.gl)
  const get = useThree((state) => state.get)
  const stripRef = useRef<Mesh>(null)
  const insideRef = useRef<Mesh>(null)
  const shadowRef = useRef<Mesh>(null)
  const last = useRef({ tear: -1, peel: -1 })

  const { body, strip, tearLine } = useMemo(() => createPackageGeometry(config), [config])
  // Posiciones originales de la franja: la deformación siempre parte de acá (reversible).
  const stripBase = useMemo(() => Float32Array.from(strip.getAttribute('position').array), [strip])
  const sticker = useMemo(() => createStickerTexture(config, theme), [config, theme])
  const plasticMap = useMemo(() => createPlasticMap(config), [config])
  const shadowTexture = useMemo(() => createContactShadowTexture(), [])
  // Reflejo del entorno: una habitación procedural de three (sin descargar ningún HDR), generada una
  // sola vez y aplicada SOLO al plástico (las galletas mantienen su iluminación de siempre).
  const envMap = useMemo(() => {
    const pmrem = new PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const texture = pmrem.fromScene(room, 0.04).texture
    room.dispose()
    pmrem.dispose()
    return texture
  }, [gl])

  const materials = useMemo(() => {
    const plastic = new MeshPhysicalMaterial({
      color: theme.plastic,
      roughness: 0.14,
      roughnessMap: plasticMap,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      ior: 1.45,
      envMap,
      envMapIntensity: theme.envIntensity,
      emissive: theme.background,
      emissiveIntensity: theme.glow,
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      // Sin tone mapping: con transmisión, el fondo que se ve a través ya viene con su tono; aplicarlo
      // otra vez lo agrisaba (un velo gris sobre el crema).
      toneMapped: quality !== 'transmission',
      ...(quality === 'transmission'
        ? { transmission: 1, transmissionMap: plasticMap, thickness: 0.2, attenuationColor: theme.seal, attenuationDistance: 4 }
        : { opacity: 1, alphaMap: plasticMap }),
    })
    return {
      plastic,
      // Sticker: solo en el frente (grupo 0); el dorso no lleva nada.
      sticker: new MeshStandardMaterial({
        map: sticker,
        transparent: true,
        premultipliedAlpha: true,
        roughness: 0.55,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
      hidden: new MeshBasicMaterial({ visible: false }),
      // Borde de la abertura: el mismo plástico, más lechoso, visto de canto.
      mouth: new MeshStandardMaterial({ color: theme.mouth, roughness: 0.4, transparent: true, opacity: 0.35, side: DoubleSide, depthWrite: false }),
      shadow: new MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: theme.contactShadow }),
    }
  }, [quality, theme, plasticMap, envMap, sticker, shadowTexture])
  const insideGeometry = useMemo(() => new CircleGeometry(1, 40), [])
  const shadowGeometry = useMemo(() => new PlaneGeometry(1, 1), [])

  // Transmisión a media resolución: la pasada extra cuesta la mitad y no se nota en el plástico.
  useEffect(() => {
    if (quality !== 'transmission') return
    const renderer = get().gl
    const previous = renderer.transmissionResolutionScale
    renderer.transmissionResolutionScale = 0.5
    return () => {
      renderer.transmissionResolutionScale = previous
    }
  }, [get, quality])

  // Todo lo creado a mano se libera al desmontar o al cambiar de tema (sin fugas de memoria).
  useEffect(() => () => {
    body.dispose()
    strip.dispose()
  }, [body, strip])
  useEffect(() => () => sticker.dispose(), [sticker])
  useEffect(() => () => plasticMap.dispose(), [plasticMap])
  useEffect(() => () => shadowTexture.dispose(), [shadowTexture])
  useEffect(() => () => envMap.dispose(), [envMap])
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials])
  useEffect(() => () => {
    insideGeometry.dispose()
    shadowGeometry.dispose()
  }, [insideGeometry, shadowGeometry])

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
    // Al bajar, todo se desvanece junto (cada material con su opacidad máxima).
    for (const [material, max] of [
      [materials.plastic, quality === 'basic' ? theme.basicOpacity : 1],
      [materials.sticker, 1],
      [materials.mouth, 0.35],
      [materials.shadow, theme.contactShadow],
    ] as const) {
      material.opacity = max * f.packageOpacity
    }

    const inside = insideRef.current
    if (inside) inside.visible = f.tear > 0.02
    // La sombra se queda en el piso aunque el paquete flote o se incline.
    const shadow = shadowRef.current
    if (shadow) shadow.position.y = -root.position.y - config.height / 2 - 0.12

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
      {/* Plástico: después de las galletas (que son opacas), así se ven a través. */}
      <mesh geometry={body} material={materials.plastic} renderOrder={1} />
      {/* El sticker, impreso sobre el frente del cuerpo. */}
      <mesh geometry={body} material={[materials.sticker, materials.hidden]} renderOrder={2} />
      <mesh ref={stripRef} geometry={strip} material={materials.plastic} renderOrder={1} />
      {/* Boca: el plástico de canto, apenas visible, justo debajo de la línea de rasgado. */}
      <mesh
        ref={insideRef}
        geometry={insideGeometry}
        material={materials.mouth}
        position={[0, config.tearY - 0.06, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[halfW * 0.94, config.depth * 0.9, 1]}
        renderOrder={1}
      />
      {/* Sombra de apoyo (sobre todo en claro): un óvalo difuso en el piso. */}
      {theme.contactShadow > 0 && (
        <mesh ref={shadowRef} geometry={shadowGeometry} material={materials.shadow} rotation={[-Math.PI / 2, 0, 0]} scale={[config.width * 1.25, config.depth * 3.2, 1]} />
      )}
    </group>
  )
}
