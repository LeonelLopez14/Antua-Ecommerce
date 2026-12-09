import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import type { Group, PerspectiveCamera } from 'three'
import { gsap } from '../../lib/gsap'
import { cookieConfig } from '../cookie/cookieConfig'
import { cookie3DFor } from '../cookie/cookieTypes'
import { ProceduralCookie } from '../cookie/ProceduralCookie'
import { PackageModel, type PlasticQuality } from './PackageModel'
import { getCookiePose, relativeIndex } from './cookieChoreography'
import { packageShape } from './createPackageGeometry'
import { packageConfig, packageConfigMobile } from './packageConfig'
import { idleOffsets, isSealed } from './packageTear'
import { packageFrame, type PackageFrame } from './packageTimeline'

/** Duración del cambio de galleta en el selector, en segundos (menos de 0,7 s). */
const SWAP = 0.55
/** Cuántas galletas se montan a cada lado de la elegida: las 2 visibles y 1 más (la que entra o sale). */
const MOUNTED_SIDE = 3

/**
 * Galletas de la escena: el catálogo (o una lista de respaldo) y cuál está elegida en el selector.
 * Las mismas galletas salen del paquete y forman el carrusel del final.
 */
export interface CookieCarousel {
  slugs: readonly string[]
  index: number
}

interface SceneContentProps {
  progress: MutableRefObject<number>
  mobile: boolean
  dark: boolean
  floating: boolean
  quality: PlasticQuality
  carousel: CookieCarousel
  /** Para los tests: los índices del catálogo visibles, de izquierda a derecha ("3,4,5,6,7"). */
  onVisible?: (indices: string) => void
  /** Para los tests: si el paquete está sellado (sin rasgado: la malla entera). */
  onSealed?: (sealed: boolean) => void
}

/** Solo en tests (antua.force3d): la cantidad de geometrías vivas, para detectar fugas al cambiar de galleta. */
const exposeStats = (() => {
  try {
    return localStorage.getItem('antua.force3d') === '1'
  } catch {
    return false
  }
})()

function SceneContent({ progress, mobile, dark, floating, quality, carousel, onVisible, onSealed }: SceneContentProps) {
  const config = mobile ? packageConfigMobile : packageConfig
  const theme = config.themes[dark ? 'dark' : 'light']
  const shape = useMemo(() => packageShape(config), [config])
  const count = carousel.slugs.length
  const frame = useRef<PackageFrame>(packageFrame(0))
  const packageRef = useRef<Group>(null)
  const idleRef = useRef<Group>(null)
  const groups = useRef(new Map<number, Group>())
  const lastFov = useRef(0)
  const lastVisible = useRef('')
  const lastSealed = useRef<boolean | null>(null)

  /**
   * `current`: la galleta elegida como número real. GSAP lo lleva al nuevo índice por el camino más
   * corto (con vuelta circular), así todas las galletas se corren juntas a su hueco vecino.
   */
  const current = useRef({ value: carousel.index })
  // Si cambia la lista (llegó el catálogo), se salta a la elegida sin animar: no hay galletas girando
  // adentro de la bolsa. Si solo cambia la elegida, GSAP la lleva por el camino más corto.
  const listKey = carousel.slugs.join(',')
  const lastList = useRef(listKey)
  useEffect(() => {
    if (lastList.current !== listKey) {
      lastList.current = listKey
      current.current.value = carousel.index
      return
    }
    const from = current.current.value
    const target = from + relativeIndex(carousel.index, from, count)
    const tween = gsap.to(current.current, { value: target, duration: SWAP, ease: 'power2.inOut' })
    return () => {
      tween.kill()
    }
  }, [carousel.index, count, listKey])

  // Montadas: la elegida y 3 a cada lado (por índice del catálogo). Cada una con su configuración y sus
  // materiales propios (ProceduralCookie): una lateral nunca queda con el aspecto de otra.
  const mounted = useMemo(() => {
    if (count === 0) return []
    const set = new Set<number>()
    for (let d = -MOUNTED_SIDE; d <= MOUNTED_SIDE; d++) set.add((((carousel.index + d) % count) + count) % count)
    return [...set]
  }, [carousel.index, count])
  const configs = useMemo(
    () =>
      new Map(
        mounted.map((i) => {
          const slug = carousel.slugs[i] ?? ''
          return [i, cookie3DFor(slug, mobile)] as const
        }),
      ),
    [mounted, carousel.slugs, mobile],
  )

  // Solo en tests (antua.force3d): fijar `current` en un valor exacto, para capturar un cambio a mitad de camino.
  const frozen = useRef<number | null>(null)
  useEffect(() => {
    if (!exposeStats) return
    const w = window as Window & { __antuaFreezeCarousel?: (value: number | null) => void }
    w.__antuaFreezeCarousel = (value) => {
      frozen.current = value
    }
    return () => {
      delete w.__antuaFreezeCarousel
    }
  }, [])

  useFrame((state) => {
    if (exposeStats) (window as Window & { __antuaScene?: { geometries: number } }).__antuaScene = { geometries: state.gl.info.memory.geometries }
    if (frozen.current !== null) current.current.value = frozen.current
    const camera = state.camera as PerspectiveCamera
    const f = packageFrame(progress.current)
    frame.current = f
    const sealed = isSealed(f.tear, f.peel)
    if (onSealed && sealed !== lastSealed.current) {
      lastSealed.current = sealed
      onSealed(sealed)
    }
    // Cámara: posición, hacia dónde mira y campo de visión, según el progreso.
    camera.position.set(...f.camera.position)
    camera.lookAt(...f.camera.lookAt)
    if (Math.abs(lastFov.current - f.camera.fov) > 0.01) {
      camera.fov = f.camera.fov
      camera.updateProjectionMatrix()
      lastFov.current = f.camera.fov
    }
    // La flotación en reposo de la bolsa, también para las galletas que van adentro (es cero desde
    // que se rasga, antes de que empiecen a salir).
    const idle = idleOffsets(floating ? state.clock.getElapsedTime() : 0, f.tear, config)
    if (idleRef.current) {
      idleRef.current.position.y = idle.y
      idleRef.current.rotation.set(0, idle.ry, idle.rz)
    }
    // Galletas: cada una toma la pose que devuelve la coreografía (funciones puras).
    const ctx = { count, edgeTop: shape.edgeTop, compact: mobile }
    const visible: [number, number][] = []
    for (const [i, group] of groups.current) {
      const k = relativeIndex(i, current.current.value, count)
      const pose = getCookiePose(k, progress.current, ctx)
      const show = pose.scale > 1e-3 && pose.opacity > 0
      group.visible = show
      if (!show) continue
      group.position.set(...pose.position)
      group.rotation.set(...pose.rotation)
      group.scale.setScalar(pose.scale)
      visible.push([k, i])
    }
    if (onVisible) {
      const list = visible
        .sort((a, b) => a[0] - b[0])
        .map(([, i]) => i)
        .join(',')
      if (list !== lastVisible.current) {
        lastVisible.current = list
        onVisible(list)
      }
    }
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
      <group ref={idleRef}>
        {mounted.map((i) => {
          const c = configs.get(i)
          if (!c) return null
          return (
            <group
              key={`${i}-${carousel.slugs[i] ?? ''}`}
              visible={false}
              ref={(group) => {
                if (group) groups.current.set(i, group)
                else groups.current.delete(i)
              }}
            >
              <ProceduralCookie config={c} />
            </group>
          )
        })}
      </group>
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
  /** Galletas del paquete y del carrusel del final, y la elegida en el selector. */
  carousel: CookieCarousel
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
export default function PackageScene({ progress, active, mobile, dark, floating, lowEnd, carousel, onReady, className }: PackageSceneProps) {
  // Si los cuadros no alcanzan (GPU débil que isLowEndDevice no detecta: no mira la GPU), la escena
  // baja sola a la versión liviana: plástico sin transmisión y densidad 1×. No vuelve a subir.
  const [degraded, setDegraded] = useState(false)
  const degrade = useCallback(() => setDegraded(true), [])
  const light = mobile || lowEnd || degraded
  // Estado visible para los tests (sin datos personales): qué galletas del catálogo se ven.
  const containerRef = useRef<HTMLDivElement>(null)
  const onVisible = useCallback((indices: string) => {
    if (containerRef.current) containerRef.current.dataset.visible = indices
  }, [])
  const onSealed = useCallback((sealed: boolean) => {
    if (containerRef.current) containerRef.current.dataset.sealed = String(sealed)
  }, [])
  return (
    <div ref={containerRef} aria-hidden="true" data-package-scene="" className={className}>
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
          <SceneContent progress={progress} mobile={mobile} dark={dark} floating={floating} quality={plasticQuality(mobile, light)} carousel={carousel} onVisible={onVisible} onSealed={onSealed} />
        </Suspense>
      </Canvas>
    </div>
  )
}
