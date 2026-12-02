import { Suspense, useMemo, useRef, type MutableRefObject } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import type { Group, PerspectiveCamera } from 'three'
import { cookieConfig, type CookieConfig } from '../cookie/cookieConfig'
import { CookieRig } from '../cookie/CookieRig'
import { ProceduralCookie } from '../cookie/ProceduralCookie'
import { COOKIE_LOOKS } from '../../illustrations/cookieIllustrations'
import { PackageModel } from './PackageModel'
import { EMERGING_TYPES_DESKTOP, EMERGING_TYPES_MOBILE, packageConfig, packageConfigMobile } from './packageConfig'
import { cookiePosition, fanSlots, packageFrame, type PackageFrame } from './packageTimeline'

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
}

function SceneContent({ progress, mobile, dark, floating }: SceneContentProps) {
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
  const lastFov = useRef(0)

  useFrame((state) => {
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
    // Galletas: suben desde adentro del paquete hasta su lugar en el abanico, girando un poco.
    cookieRefs.current.forEach((group, i) => {
      const slot = slots[i]
      const t = f.cookies[i] ?? 0
      if (!group || !slot) return
      group.visible = t > 0.001
      const [x, y, z] = cookiePosition(slot, t)
      group.position.set(x, y + f.packageY * (1 - t), z)
      const s = slot.scale * (0.55 + 0.45 * t)
      group.scale.setScalar(s)
      group.rotation.y = slot.spin * t
      group.rotation.z = (1 - t) * 0.6 * (i % 2 ? 1 : -1)
    })
  })

  return (
    <>
      <ambientLight color={cookieConfig.lights.ambientColor} intensity={dark ? 0.55 : cookieConfig.lights.ambientIntensity} />
      <directionalLight color={cookieConfig.lights.keyColor} intensity={cookieConfig.lights.keyIntensity} position={cookieConfig.lights.keyPosition} />
      <directionalLight color={cookieConfig.lights.fillColor} intensity={cookieConfig.lights.fillIntensity} position={cookieConfig.lights.fillPosition} />
      <PackageModel config={config} theme={theme} frame={frame} floating={floating} />
      {configs.map((c, i) => (
        <group
          key={types[i]}
          ref={(g) => {
            cookieRefs.current[i] = g
          }}
          visible={false}
        >
          {types[i] === 'protagonista' ? (
            // La protagonista conserva su rig: inclinación y flotación de siempre.
            <CookieRig config={c} floating={floating}>
              <ProceduralCookie config={c} />
            </CookieRig>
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
  onReady?: () => void
  className?: string
}

/** Escena 3D del paquete. Export por defecto para cargarla con React.lazy (chunk aparte con Three.js). */
export default function PackageScene({ progress, active, mobile, dark, floating, lowEnd, onReady, className }: PackageSceneProps) {
  return (
    <div aria-hidden="true" className={className}>
      <Canvas
        // Teléfonos y equipos modestos, 1×; el resto, hasta 1,5× (2× casi duplica el trabajo sin verse mejor).
        dpr={mobile || lowEnd ? 1 : [1, 1.5]}
        frameloop={active ? 'always' : 'never'}
        camera={{ fov: 34, position: [0, 0.35, 7.2], near: 0.1, far: 50 }}
        gl={{ antialias: !mobile, alpha: true, powerPreference: mobile ? 'low-power' : 'default' }}
        onCreated={() => onReady?.()}
      >
        <Suspense fallback={null}>
          <SceneContent progress={progress} mobile={mobile} dark={dark} floating={floating} />
        </Suspense>
      </Canvas>
    </div>
  )
}
