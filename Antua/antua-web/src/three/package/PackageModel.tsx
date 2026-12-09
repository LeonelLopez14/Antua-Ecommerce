import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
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
import { createPackageGeometry, packageShape } from './createPackageGeometry'
import { createContactShadowTexture, createPlasticMap, createStickerTexture } from './frontTexture'
import type { PackageConfig, PackageTheme } from './packageConfig'
import type { PackageFrame } from './packageTimeline'
import { deformBody, deformStrip, idleOffsets, isSealed } from './packageTear'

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
  const wholeRef = useRef<Mesh>(null)
  const bodyRef = useRef<Mesh>(null)
  const stripRef = useRef<Mesh>(null)
  const shadowRef = useRef<Mesh>(null)
  const last = useRef({ tear: -1, peel: -1, open: -1 })

  const { whole, body, strip } = useMemo(() => createPackageGeometry(config), [config])
  const shape = useMemo(() => packageShape(config), [config])
  // Posiciones de reposo: las deformaciones siempre parten de acá (reversible).
  const stripBase = useMemo(() => Float32Array.from(strip.getAttribute('position').array), [strip])
  const bodyBase = useMemo(() => Float32Array.from(body.getAttribute('position').array), [body])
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
      shadow: new MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: theme.contactShadow }),
    }
  }, [quality, theme, plasticMap, envMap, sticker, shadowTexture])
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
    whole.dispose()
    body.dispose()
    strip.dispose()
  }, [whole, body, strip])
  useEffect(() => () => sticker.dispose(), [sticker])
  useEffect(() => () => plasticMap.dispose(), [plasticMap])
  useEffect(() => () => shadowTexture.dispose(), [shadowTexture])
  useEffect(() => () => envMap.dispose(), [envMap])
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials])
  useEffect(() => () => shadowGeometry.dispose(), [shadowGeometry])

  useFrame(({ clock }) => {
    const f = frame.current
    const root = rootRef.current
    if (!f || !root) return

    // Reposo: flota y se balancea; a medida que se abre, se aquieta (la escena aplica lo mismo a las
    // galletas que van adentro).
    const idle = idleOffsets(floating ? clock.getElapsedTime() : 0, f.tear, config)
    root.position.y = f.packageY + idle.y
    root.rotation.y = idle.ry
    root.rotation.z = idle.rz
    root.rotation.x = f.tilt
    root.visible = f.packageOpacity > 0.01
    // Al bajar, todo se desvanece junto (cada material con su opacidad máxima).
    for (const [material, max] of [
      [materials.plastic, quality === 'basic' ? theme.basicOpacity : 1],
      [materials.sticker, 1],
      [materials.shadow, theme.contactShadow],
    ] as const) {
      material.opacity = max * f.packageOpacity
    }

    // Sombra: se queda en el piso aunque el paquete flote o se incline.
    const shadow = shadowRef.current
    if (shadow) shadow.position.y = -root.position.y - config.height / 2 - 0.12

    // Sellado (progreso 0): la malla entera, sin costura. Apenas empieza el rasgado, cuerpo y franja.
    const sealed = isSealed(f.tear, f.peel)
    if (wholeRef.current) wholeRef.current.visible = sealed
    if (bodyRef.current) bodyRef.current.visible = !sealed
    if (stripRef.current) stripRef.current.visible = !sealed && f.peel < 0.98

    // Deformaciones (funciones puras, packageTear.ts): solo si cambió algo.
    if (f.tear === last.current.tear && f.peel === last.current.peel && f.open === last.current.open) return
    const stripMesh = stripRef.current
    if (stripMesh && (f.tear !== last.current.tear || f.peel !== last.current.peel)) {
      const position = stripMesh.geometry.getAttribute('position') as BufferAttribute
      deformStrip(stripBase, position.array as Float32Array, f.tear, f.peel, config, shape)
      position.needsUpdate = true
      stripMesh.geometry.computeVertexNormals()
      stripMesh.geometry.computeBoundingSphere()
    }
    const bodyMesh = bodyRef.current
    if (bodyMesh && f.open !== last.current.open) {
      const position = bodyMesh.geometry.getAttribute('position') as BufferAttribute
      deformBody(bodyBase, position.array as Float32Array, f.open, shape)
      position.needsUpdate = true
      bodyMesh.geometry.computeVertexNormals()
      bodyMesh.geometry.computeBoundingSphere()
    }
    last.current = { tear: f.tear, peel: f.peel, open: f.open }
  })

  return (
    <group ref={rootRef}>
      {/* Plástico: después de las galletas (que son opacas), así se ven a través. Sellado, una sola
          malla; rasgado, el cuerpo (con la boca que se abre) y la franja. La boca queda abierta: no
          hay ninguna tapa que la cruce. */}
      <mesh ref={wholeRef} geometry={whole} material={materials.plastic} renderOrder={1} />
      <mesh ref={bodyRef} geometry={body} material={materials.plastic} renderOrder={1} visible={false} />
      <mesh ref={stripRef} geometry={strip} material={materials.plastic} renderOrder={1} visible={false} />
      {/* El sticker, impreso sobre el frente (va por debajo de la línea de rasgado: no se mueve). */}
      <mesh geometry={whole} material={[materials.sticker, materials.hidden]} renderOrder={2} />
      {/* Sombra de apoyo (sobre todo en claro): un óvalo difuso en el piso. */}
      {theme.contactShadow > 0 && (
        <mesh ref={shadowRef} geometry={shadowGeometry} material={materials.shadow} rotation={[-Math.PI / 2, 0, 0]} scale={[config.width * 1.25, config.depth * 3.2, 1]} />
      )}
    </group>
  )
}
