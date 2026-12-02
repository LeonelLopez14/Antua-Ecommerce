import { Suspense, useCallback, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { Vector3, type Group, type PerspectiveCamera } from 'three'
import { cookieConfig, type CookieConfig } from '../cookie/cookieConfig'
import { ProceduralCookie } from '../cookie/ProceduralCookie'
import { COOKIE_LOOKS } from '../../illustrations/cookieIllustrations'
import { FeaturedCookie, type FeaturedChoice } from './FeaturedCookie'
import { PackageModel, type PlasticQuality } from './PackageModel'
import { EMERGING_TYPES_DESKTOP, EMERGING_TYPES_MOBILE, packageConfig, packageConfigMobile } from './packageConfig'
import { cookiePosition, fanSlots, insidePosition, packageFrame, type PackageFrame } from './packageTimeline'

/** Galleta 3D de un tipo del catálogo: misma forma que la protagonista, con su masa y sus chips. */
function cookieForType(slug: string, index: number, light: boolean): CookieConfig {
  const look = COOKIE_LOOKS[slug]
  return {
    ...cookieConfig,
    // Menos triángulos que la protagonista: se ven más chicas y más lejos.
    radialSegments: light ? 48 : 72,
    capSegments: light ? 8 : 12,
    chipCount: light ? 10 : 16,
    doughColor: look?.dough ?? cookieConfig.doughColor,
    doughEdgeColor: look?.edge ?? cookieConfig.doughEdgeColor,
    chipColor: look?.toppingColor ?? cookieConfig.chipColor,
    seed: 20 + index,
  }
}

interface SceneContentProps {
  progress: MutableRefObject<number>
  mobile: boolean
  dark: boolean
  floating: boolean
  quality: PlasticQuality
  featured: FeaturedChoice
}

/** Solo en tests (antua.force3d): la cantidad de geometrías vivas, para detectar fugas al cambiar de galleta. */
const exposeStats = (() => {
  try {
    return localStorage.getItem('antua.force3d') === '1'
  } catch {
    return false
  }
})()

function SceneContent({ progress, mobile, dark, floating, quality, featured }: SceneContentProps) {
  const types = mobile ? EMERGING_TYPES_MOBILE : EMERGING_TYPES_DESKTOP
  // En vertical el abanico se cierra: con la apertura de escritorio, las de los costados quedan afuera.
  const slots = useMemo(() => fanSlots(types.length, mobile ? 0.95 : 1.55), [types.length, mobile])
  const configs = useMemo(
    () => types.map((slug, i) => (slug === 'protagonista' ? cookieConfig : cookieForType(slug, i, mobile))),
    [types, mobile],
  )
  const config = mobile ? packageConfigMobile : packageConfig
  const theme = config.themes[dark ? 'dark' : 'light']
  const frame = useRef<PackageFrame>(packageFrame(0, types.length, slots))
  const cookieRefs = useRef<(Group | null)[]>([])
  const packageRef = useRef<Group>(null)
  const inside = useMemo(() => types.map((_, i) => insidePosition(i, types.length)), [types])
  const scratch = useMemo(() => new Vector3(), [])
  const lastFov = useRef(0)

  useFrame((state) => {
    if (exposeStats) (window as Window & { __antuaScene?: { geometries: number } }).__antuaScene = { geometries: state.gl.info.memory.geometries }
    const camera = state.camera as PerspectiveCamera
    const f = packageFrame(progress.current, types.length, slots)
    frame.current = f
    // Cámara: posición, hacia dónde mira y campo de visión, según el progreso.
    camera.position.set(...f.camera.position)
    camera.lookAt(...f.camera.lookAt)
    if (Math.abs(lastFov.current - f.camera.fov) > 0.01) {
      camera.fov = f.camera.fov
      camera.updateProjectionMatrix()
      lastFov.current = f.camera.fov
    }
    // Galletas: apiladas adentro de la bolsa (se ven a través del plástico) y, al abrirla, suben
    // hasta su lugar en el abanico. El punto de partida sigue a la bolsa (flota, se inclina, baja).
    const bag = packageRef.current
    bag?.updateMatrixWorld()
    cookieRefs.current.forEach((group, i) => {
      const slot = slots[i]
      const local = inside[i]
      const t = f.cookies[i] ?? 0
      if (!group || !slot || !local) return
      group.visible = t > 0.001 || f.packageOpacity > 0.01
      scratch.set(...local)
      if (bag) scratch.applyMatrix4(bag.matrixWorld)
      const [x, y, z] = cookiePosition(slot, t, [scratch.x, scratch.y, scratch.z])
      group.position.set(x, y, z)
      group.scale.setScalar(config.insideScale + (slot.scale - config.insideScale) * t)
      group.rotation.x = f.tilt * (1 - t)
      group.rotation.y = slot.spin * t
      group.rotation.z = (1 - t) * 0.25 * (i % 2 ? 1 : -1)
    })
  })

  return (
    <>
      <ambientLight color={cookieConfig.lights.ambientColor} intensity={dark ? 0.55 : cookieConfig.lights.ambientIntensity} />
      <directionalLight color={cookieConfig.lights.keyColor} intensity={cookieConfig.lights.keyIntensity} position={cookieConfig.lights.keyPosition} />
      <directionalLight color={cookieConfig.lights.fillColor} intensity={cookieConfig.lights.fillIntensity} position={cookieConfig.lights.fillPosition} />
      <color attach="background" args={[theme.background]} />
      {/* Luz de contorno desde atrás: despega los bordes de la bolsa del fondo (más fuerte en oscuro). */}
      <directionalLight color="#FFF1D6" intensity={dark ? 1.4 : 0.5} position={[-2.5, 2.5, -4]} />
      <PackageModel config={config} theme={theme} quality={quality} frame={frame} floating={floating} rootRef={packageRef} />
      {configs.map((c, i) => (
        <group
          key={types[i]}
          ref={(g) => {
            cookieRefs.current[i] = g
          }}
          visible={false}
        >
          {types[i] === 'protagonista' ? (
            // El centro del abanico: la protagonista, o la que se elija en el selector.
            <FeaturedCookie choice={featured} floating={floating} light={mobile} instant={false} />
          ) : (
            <group rotation={[c.tilt, 0, 0]}>
              <ProceduralCookie config={c} />
            </group>
          )}
        </group>
      ))}
    </>
  )
}

export interface PackageSceneProps {
  /** Progreso del scroll (0 a 1). Una ref: cambia en cada cuadro sin renderizar React. */
  progress: MutableRefObject<number>
  /** false pausa el render (sección fuera de pantalla o pestaña oculta). */
  active: boolean
  mobile: boolean
  dark: boolean
  /** Flotación en reposo (el usuario la puede pausar: WCAG 2.2.2). */
  floating: boolean
  /** Equipo modesto: densidad de píxeles 1×. */
  lowEnd: boolean
  /** Galleta del centro elegida en el selector del final. */
  featured: FeaturedChoice
  onReady?: () => void
  className?: string
}

/**
 * Plástico con transmisión solo en escritorio sin señales de equipo modesto (isLowEndDevice: pocos
 * núcleos o poca memoria, o ahorro de datos). En teléfonos y equipos lentos, transparencia por
 * opacidad con el mismo reflejo: se ve parecido y cuesta una pasada de render menos.
 */
function plasticQuality(mobile: boolean, lowEnd: boolean): PlasticQuality {
  return mobile || lowEnd ? 'basic' : 'transmission'
}

/** Escena 3D del paquete. Export por defecto para cargarla con React.lazy (chunk aparte con Three.js). */
export default function PackageScene({ progress, active, mobile, dark, floating, lowEnd, featured, onReady, className }: PackageSceneProps) {
  // Si los cuadros no alcanzan (GPU débil que isLowEndDevice no detecta: no mira la GPU), la escena
  // baja sola a la versión liviana: plástico sin transmisión y densidad 1×. No vuelve a subir.
  const [degraded, setDegraded] = useState(false)
  const degrade = useCallback(() => setDegraded(true), [])
  const light = mobile || lowEnd || degraded
  return (
    <div aria-hidden="true" className={className}>
      <Canvas
        // Teléfonos, equipos modestos o lentos: 1×; el resto, hasta 1,5× (2× casi duplica el trabajo sin verse mejor).
        dpr={light ? 1 : [1, 1.5]}
        frameloop={active ? 'always' : 'never'}
        camera={{ fov: 34, position: [0, 0.35, 7.2], near: 0.1, far: 50 }}
        gl={{ antialias: !mobile, alpha: true, powerPreference: mobile ? 'low-power' : 'default' }}
        onCreated={() => onReady?.()}
      >
        {/* Mide unos segundos al empezar; si el promedio cae debajo de ~30 cuadros por segundo, degrada. */}
        {!light && <PerformanceMonitor ms={250} iterations={8} bounds={() => [30, 1000]} onDecline={degrade} onFallback={degrade} />}
        <Suspense fallback={null}>
          <SceneContent progress={progress} mobile={mobile} dark={dark} floating={floating} quality={plasticQuality(mobile, light)} featured={featured} />
        </Suspense>
      </Canvas>
    </div>
  )
}
