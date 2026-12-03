import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { gsap } from '../../lib/gsap'
import type { Group } from 'three'
import { cookieConfig } from '../cookie/cookieConfig'
import { CookieRig } from '../cookie/CookieRig'
import { cookie3DFor } from '../cookie/cookieTypes'
import { ProceduralCookie } from '../cookie/ProceduralCookie'

/** Duración del cambio de galleta, en segundos (menos de 0,7 s). */
const SWAP = 0.55
/** La galleta del paquete antes de que se elija otra (la protagonista de siempre). */
const PROTAGONIST = '__protagonista'

export interface FeaturedChoice {
  /** Galleta elegida en el selector; null = la protagonista. */
  slug: string | null
  /** 1 hacia adelante, -1 hacia atrás: la nueva entra desde el lado contrario. */
  direction: 1 | -1
  /** Vecinas en el selector: se precargan (geometría y materiales listos, invisibles). */
  neighbors: readonly string[]
}

interface FeaturedCookieProps {
  choice: FeaturedChoice
  floating: boolean
  /** Teléfonos: galletas con menos triángulos. */
  light: boolean
  /** Sin animación (movimiento reducido): el cambio es instantáneo. */
  instant: boolean
}

/**
 * La galleta del centro del abanico, que el selector de la Home puede cambiar.
 *
 * - Montadas: la actual, la que se está yendo (durante la transición) y las dos vecinas del selector
 *   (precargadas e invisibles: al llegar ya tienen geometría y materiales). Las demás se desmontan y
 *   ProceduralCookie libera sus recursos: no hay fugas al cambiar muchas veces.
 * - Se ven solo dos a la vez como máximo: la actual y la que sale.
 * - Transición con GSAP: la que sale gira y se achica hacia un lado; la nueva entra desde el otro.
 */
export function FeaturedCookie({ choice, floating, light, instant }: FeaturedCookieProps) {
  const current = choice.slug ?? PROTAGONIST
  const [outgoing, setOutgoing] = useState<string | null>(null)
  const [shown, setShown] = useState(current)
  const groups = useRef(new Map<string, Group>())

  // Al cambiar la elegida, la anterior pasa a ser la que sale (se ajusta en el render, sin efecto).
  if (shown !== current) {
    setOutgoing(instant ? null : shown)
    setShown(current)
  }

  const mounted = useMemo(() => {
    const list = [current, ...choice.neighbors, ...(outgoing ? [outgoing] : [])]
    return [...new Set(list)]
  }, [current, choice.neighbors, outgoing])
  const configs = useMemo(
    () => new Map(mounted.map((slug) => [slug, slug === PROTAGONIST ? cookieConfig : cookie3DFor(slug, light)])),
    [mounted, light],
  )

  useLayoutEffect(() => {
    const incoming = groups.current.get(current)
    const leaving = outgoing ? groups.current.get(outgoing) : undefined
    if (!incoming) return
    incoming.visible = true
    if (!leaving) {
      incoming.position.set(0, 0, 0)
      incoming.rotation.set(0, 0, 0)
      incoming.scale.setScalar(1)
      return
    }
    const d = choice.direction
    const timeline = gsap.timeline({ onComplete: () => setOutgoing(null) })
    timeline
      .to(leaving.position, { x: -d * 1.5, duration: SWAP, ease: 'power2.in' }, 0)
      .to(leaving.rotation, { y: -d * 1.4, duration: SWAP, ease: 'power2.in' }, 0)
      .to(leaving.scale, { x: 0.2, y: 0.2, z: 0.2, duration: SWAP, ease: 'power2.in' }, 0)
      .fromTo(incoming.position, { x: d * 1.5 }, { x: 0, duration: SWAP, ease: 'power3.out' }, 0.05)
      .fromTo(incoming.rotation, { y: d * 1.4 }, { y: 0, duration: SWAP, ease: 'power3.out' }, 0.05)
      .fromTo(incoming.scale, { x: 0.2, y: 0.2, z: 0.2 }, { x: 1, y: 1, z: 1, duration: SWAP, ease: 'power3.out' }, 0.05)
    return () => {
      timeline.kill()
    }
  }, [current, outgoing, choice.direction])

  return (
    <>
      {mounted.map((slug) => {
        const config = configs.get(slug)
        if (!config) return null
        const visible = slug === current || slug === outgoing
        return (
          <group
            key={slug}
            visible={visible}
            ref={(group) => {
              if (group) groups.current.set(slug, group)
              else groups.current.delete(slug)
            }}
          >
            {slug === PROTAGONIST ? (
              // La protagonista conserva su rig: inclinación y flotación de siempre.
              <CookieRig config={config} floating={floating}>
                <ProceduralCookie config={config} />
              </CookieRig>
            ) : (
              <group rotation={[config.tilt, 0, 0]}>
                <ProceduralCookie config={config} />
              </group>
            )}
          </group>
        )
      })}
    </>
  )
}
