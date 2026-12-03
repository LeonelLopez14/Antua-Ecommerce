import { lazy, Suspense, useCallback, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { ArrowDown, ArrowRight, Pause, Play } from 'lucide-react'
import { gsap, useGSAP } from '../../lib/gsap'
import { ScrollTrigger } from '../../lib/scrollTrigger'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { useWebGLSupport } from '../../hooks/useWebGLSupport'
import { useAfterLoadIdle } from '../../hooks/useAfterLoadIdle'
import { usePageVisible } from '../../hooks/usePageVisible'
import { useInView } from '../../hooks/useInView'
import { useIsDarkTheme } from '../../hooks/useIsDarkTheme'
import { isLowEndDevice } from '../../lib/deviceTier'
import { categoryHref } from '../../data/categories'
import { PACKAGE_STAGES, textLayers } from '../../three/package/packageTimeline'
import { PACKAGE_SCROLL } from '../../three/package/packageConfig'
import { WebGLErrorBoundary } from '../../three/cookie/WebGLErrorBoundary'
import { ButtonLink } from '../ui/ButtonLink'
import { iconButtonClasses } from '../ui/buttonStyles'
import { PackageArt } from './PackageArt'
import { CookieSelector } from './CookieSelector'
import { CookieIllustration } from '../illustrations/CookieIllustration'
import { useCookieCatalog, type CookieChoice } from '../../hooks/useCookieCatalog'

// Three.js, R3F y la escena viajan en un chunk aparte: el texto de la Home no espera al 3D.
const PackageScene = lazy(() => import('../../three/package/PackageScene'))

/** Suavizado del scrub, en segundos: el progreso sigue al scroll con un pequeño retraso. */
const SCRUB = 0.6
/** Id del contenido que sigue: destino del enlace "Saltar la animación". */
const AFTER_HERO_ID = 'despues-del-paquete'

const MOBILE_QUERY = '(max-width: 767px)'
function useIsMobile(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(MOBILE_QUERY)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    () => window.matchMedia(MOBILE_QUERY).matches,
    () => false,
  )
}

/** Texto principal: marca, propuesta y enlaces. Existe siempre en el DOM, con o sin animación. */
function Intro({ headingId }: { headingId: string }) {
  return (
    <>
      <p className="text-sm font-bold text-accent-main dark:text-dark-accent-main">
        <span translate="no">Antua</span> · <span className="font-accent text-xl leading-none">Galletas caseras</span>
      </p>
      <h1 id={headingId} className="mt-3 font-display text-[clamp(2.4rem,5vw,4rem)] leading-[1.08] font-bold text-balance">
        Hechas para darte un gustito.
      </h1>
      <p className="mt-4 max-w-md text-lg leading-relaxed text-text-main/85 dark:text-dark-text-secondary">
        Horneamos en tandas chicas, con manteca de verdad. También hay opciones sin gluten, veganas y sin azúcar.
      </p>
    </>
  )
}

function Calls({ onFocus }: { onFocus?: () => void }) {
  return (
    <div className="mt-8 flex flex-wrap gap-3" onFocus={onFocus}>
      <ButtonLink to={categoryHref('clasicas')}>
        Ver galletas
        <ArrowRight aria-hidden="true" className="size-5" />
      </ButtonLink>
      <ButtonLink to={categoryHref('packs')} variant="secondary">
        Ver packs
      </ButtonLink>
    </div>
  )
}

/**
 * Muestra u oculta una capa de texto: opacidad, un leve desplazamiento y clics solo si se ve.
 * `hide` la saca también del árbol de accesibilidad cuando no se ve: solo para capas sin enlaces,
 * porque la final tiene que seguir alcanzable con Tab (ver revealFinale).
 */
function fade(el: HTMLElement | null, opacity: number, offset: number, hide = false) {
  if (!el) return
  el.style.opacity = String(opacity)
  el.style.transform = `translateY(${(1 - opacity) * offset}px)`
  el.style.pointerEvents = opacity > 0.5 ? 'auto' : 'none'
  if (hide) el.style.visibility = opacity < 0.01 ? 'hidden' : 'visible'
}

/** Galleta elegida en el selector del final: índice, sentido del último cambio y si el usuario ya eligió. */
interface Selection {
  index: number
  direction: 1 | -1
  touched: boolean
}

function useSelection(items: CookieChoice[], initialIndex: number) {
  const [selection, setSelection] = useState<Selection | null>(null)
  const current: Selection = selection ?? { index: initialIndex, direction: 1, touched: false }
  const select = useCallback((index: number, direction: 1 | -1) => setSelection({ index, direction, touched: true }), [])
  const count = items.length
  const neighbors =
    count > 1 ? [items[(current.index + 1) % count]?.slug, items[(current.index - 1 + count) % count]?.slug] : []
  return { ...current, select, neighbors: neighbors.filter((slug): slug is string => !!slug) }
}

/**
 * Composición estática: el paquete abierto con galletas (SVG, ilustraciones propias) y el contenido de
 * siempre. Para prefers-reduced-motion, sin WebGL acelerado o si falla el 3D. Sin pin ni animación.
 */
function StaticHero() {
  // Las 25 miniaturas y la ilustración grande se dibujan (y el catálogo se pide) recién cuando el
  // bloque se acerca a la pantalla y la página ya cargó: no compiten con el primer pintado (LCP) ni
  // bloquean el hilo principal. El lugar ya está reservado, así que aparecer no mueve nada.
  const idle = useAfterLoadIdle()
  const blockRef = useRef<HTMLDivElement>(null)
  const near = useInView(blockRef, '300px', false)
  const [seen, setSeen] = useState(false)
  if (near && idle && !seen) setSeen(true)
  const catalog = useCookieCatalog(seen)
  const selection = useSelection(catalog.items, catalog.initialIndex)
  const current = seen ? catalog.items[selection.index] : undefined
  return (
    <section aria-labelledby="hero-title" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 md:py-16">
      <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 md:grid-cols-2 md:gap-12">
        <div>
          <Intro headingId="hero-title" />
          <Calls />
        </div>
        <PackageArt variant="open" className="mx-auto h-auto w-full max-w-md" />
      </div>
      {/*
        El mismo selector del final animado, con la ilustración como imagen principal. El lugar está
        reservado desde el principio (alto mínimo) para que, al aparecer, no empuje lo que sigue (CLS).
        Si la API falla, el espacio se libera.
      */}
      {catalog.status !== 'error' && (
        <div ref={blockRef} className="mt-12 grid min-h-[40rem] grid-cols-[minmax(0,1fr)] items-center gap-6 md:min-h-[21rem] md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-12">
          {current && (
            <>
          <CookieIllustration slug={current.slug} tags={current.tags} className="mx-auto block w-full max-w-xs rounded-card" />
          <div>
            <h2 className="font-display text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.1] font-bold text-balance">Una para cada antojo.</h2>
            <CookieSelector className="mt-4 max-w-md" items={catalog.items} index={selection.index} onSelect={selection.select} />
          </div>
            </>
          )}
        </div>
      )}
    </section>
  )
}

/**
 * Home: un paquete de Antua que se rasga con el scroll, deja salir las galletas y termina en la galleta
 * protagonista. Sin secuestrar el scroll: la sección queda fija (pin) mientras dura el recorrido y el
 * progreso maneja la escena (scrub); subir la desanda.
 *
 * - Los textos son HTML (seleccionables y accesibles), sincronizados con el progreso. Un único h1.
 * - El 3D se carga diferido (chunk aparte), con un póster SVG del paquete en el mismo lugar mientras tanto.
 * - Con prefers-reduced-motion, sin WebGL o si el 3D falla: composición estática (StaticHero).
 * - Un enlace "Saltar la animación" al principio lleva al contenido que sigue.
 */
export function PackageHero() {
  const reduced = usePrefersReducedMotion()
  const webgl = useWebGLSupport()
  const [failed, setFailed] = useState(false)

  if (reduced || !webgl || failed) return <StaticHero />
  return <AnimatedHero onFail={() => setFailed(true)} />
}

function AnimatedHero({ onFail }: { onFail: () => void }) {
  const mobile = useIsMobile()
  const dark = useIsDarkTheme()
  const idle = useAfterLoadIdle()
  const visible = usePageVisible()
  const [lowEnd] = useState(isLowEndDevice)
  const sectionRef = useRef<HTMLElement>(null)
  const introRef = useRef<HTMLDivElement>(null)
  const introCallsRef = useRef<HTMLDivElement>(null)
  const middleRef = useRef<HTMLDivElement>(null)
  const finaleRef = useRef<HTMLDivElement>(null)
  const cueRef = useRef<HTMLParagraphElement>(null)
  const progress = useRef(0)
  const triggerRef = useRef<ScrollTrigger | null>(null)
  const inView = useInView(sectionRef)
  const [ready, setReady] = useState(false)
  // La flotación en reposo no para sola: WCAG 2.2.2 pide poder pausarla.
  const [paused, setPaused] = useState(false)
  const mount3D = idle && (inView || ready)
  // El selector solo aparece al final del recorrido: el catálogo se pide cuando la escena ya está lista.
  const catalog = useCookieCatalog(ready)
  const selection = useSelection(catalog.items, catalog.initialIndex)
  const selected = catalog.items[selection.index]
  // La escena cambia la galleta del centro recién cuando el usuario elige otra: hasta ahí, la protagonista.
  const featuredSlug = selection.touched && selected ? selected.slug : null
  const neighborKey = selection.neighbors.join(',')
  const featured = useMemo(
    () => ({ slug: featuredSlug, direction: selection.direction, neighbors: neighborKey ? neighborKey.split(',') : [] }),
    [featuredSlug, selection.direction, neighborKey],
  )
  const dragRef = useRef<HTMLDivElement>(null)
  const dragStart = useRef<number | null>(null)

  useGSAP(
    () => {
      const section = sectionRef.current
      if (!section) return
      const state = { value: 0 }
      const tween = gsap.to(state, {
        value: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: mobile ? PACKAGE_SCROLL.mobile : PACKAGE_SCROLL.desktop,
          scrub: SCRUB,
          pin: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
        onUpdate: () => {
          const p = state.value
          progress.current = p
          // Capas de texto: bienvenida, una frase mientras se abre y la presentación final.
          const layers = textLayers(p)
          fade(introRef.current, layers.intro, -24)
          // Los enlaces de la bienvenida salen también del orden de tabulación al irse (el h1 se queda).
          if (introCallsRef.current) introCallsRef.current.style.visibility = layers.intro < 0.01 ? 'hidden' : 'visible'
          fade(middleRef.current, layers.middle, 24, true)
          fade(finaleRef.current, layers.finale, 24)
          // El arrastre sobre la galleta solo existe con el final a la vista.
          if (dragRef.current) dragRef.current.style.pointerEvents = layers.finale > 0.5 ? 'auto' : 'none'
          if (cueRef.current) cueRef.current.style.opacity = String(layers.intro)
        },
      })
      triggerRef.current = tween.scrollTrigger ?? null
      return () => {
        triggerRef.current = null
      }
    },
    { scope: sectionRef, dependencies: [mobile] },
  )

  /**
   * Teclado: si el foco llega a los botones finales antes de que se vean, se lleva el scroll al final
   * del recorrido. Nada queda enfocado sin verse.
   */
  const revealFinale = useCallback(() => {
    const trigger = triggerRef.current
    if (trigger && progress.current < PACKAGE_STAGES.finale.end - 0.02) window.scrollTo({ top: trigger.end })
  }, [])

  const handleReady = useCallback(() => setReady(true), [])

  const layer = (children: ReactNode, ref: React.Ref<HTMLDivElement>, extra: string) => (
    <div ref={ref} className={`absolute inset-x-0 z-10 px-4 sm:px-6 md:right-auto md:w-[min(30rem,40%)] ${extra}`}>
      {children}
    </div>
  )

  return (
    <>
      <section ref={sectionRef} aria-labelledby="hero-title" className="relative h-svh min-h-150 overflow-hidden">
        <a
          href={`#${AFTER_HERO_ID}`}
          className="absolute top-3 left-3 z-30 -translate-y-24 rounded-full bg-accent-main px-5 py-3 font-bold text-bg transition-transform duration-200 focus-visible:translate-y-0 dark:bg-dark-accent-main dark:text-dark-bg"
        >
          Saltar la animación
        </a>

        {/* Escena: en escritorio, a la derecha del texto (con el borde izquierdo difuminado); en teléfonos, debajo. */}
        <div className="absolute inset-x-0 top-[40%] bottom-0 md:inset-y-0 md:right-0 md:left-[34%] md:mask-[linear-gradient(to_right,transparent,black_18%)]">
          <PackageArt
            variant="closed"
            className={`absolute top-1/2 left-1/2 h-[62%] max-h-150 w-auto -translate-1/2 transition-opacity duration-500 ease-out ${ready ? 'opacity-0' : 'opacity-100'}`}
          />
          {mount3D && (
            <WebGLErrorBoundary fallback={null} onError={onFail}>
              <Suspense fallback={null}>
                <PackageScene
                  className="absolute inset-0"
                  progress={progress}
                  active={inView && visible}
                  mobile={mobile}
                  dark={dark}
                  floating={!paused}
                  lowEnd={lowEnd}
                  featured={featured}
                  onReady={handleReady}
                />
              </Suspense>
            </WebGLErrorBoundary>
          )}
          {/*
            Arrastre horizontal sobre la galleta (teléfonos y mouse): cambia de galleta. touch-action:
            pan-y deja el scroll vertical para la página. Los botones del selector hacen lo mismo.
          */}
          {catalog.items.length > 1 && (
            <div
              ref={dragRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-[15%] top-[10%] bottom-[15%] z-10 touch-pan-y select-none"
              onPointerDown={(event) => {
                dragStart.current = event.clientX
              }}
              onPointerUp={(event) => {
                const start = dragStart.current
                dragStart.current = null
                if (start === null) return
                const dx = event.clientX - start
                if (Math.abs(dx) < 40) return
                const count = catalog.items.length
                const direction = dx < 0 ? 1 : -1
                selection.select((selection.index + direction + count) % count, direction)
              }}
              onPointerCancel={() => {
                dragStart.current = null
              }}
            />
          )}
          {!ready && (
            <p role="status" className="absolute bottom-6 left-1/2 -translate-x-1/2 text-sm text-text-main/70 dark:text-dark-text-secondary">
              {mount3D ? 'Cargando el paquete…' : ''}
            </p>
          )}
          {ready && (
            <button
              type="button"
              aria-pressed={paused}
              aria-label={paused ? 'Reanudar la animación del paquete' : 'Pausar la animación del paquete'}
              onClick={() => setPaused((p) => !p)}
              className={`${iconButtonClasses()} absolute right-3 bottom-3 z-20 bg-surface/80 text-text-main dark:bg-dark-surface/80 dark:text-dark-text-main`}
            >
              {paused ? <Play aria-hidden="true" className="size-5" /> : <Pause aria-hidden="true" className="size-5" />}
            </button>
          )}
        </div>

        <div className="relative mx-auto h-full max-w-7xl">
          {layer(
            <div className="max-w-md">
              <Intro headingId="hero-title" />
              {/* Los enlaces están desde el principio: no hace falta recorrer la animación para comprar. */}
              <div ref={introCallsRef}>
                <Calls />
              </div>
            </div>,
            introRef,
            'top-[6%] md:top-1/2 md:-translate-y-1/2',
          )}
          {layer(
            <div className="max-w-md">
              <p className="text-sm font-bold text-accent-main dark:text-dark-accent-main">Abrimos un paquete</p>
              <p className="mt-3 font-display text-[clamp(2rem,4vw,3.25rem)] leading-[1.1] font-bold text-balance">
                Mirá lo que hay adentro.
              </p>
            </div>,
            middleRef,
            'invisible top-[6%] opacity-0 md:top-1/2 md:-translate-y-1/2',
          )}
          {layer(
            // Cualquier foco adentro (selector o enlaces) lleva el scroll al final: nada enfocado sin verse.
            <div className="max-w-md" onFocus={revealFinale}>
              <p className="hidden text-sm font-bold text-accent-main md:block dark:text-dark-accent-main">Recién salidas del horno</p>
              <h2 className="font-display text-[clamp(1.75rem,4vw,3.25rem)] leading-[1.1] font-bold text-balance md:mt-3">
                Una para cada antojo.
              </h2>
              {idle && catalog.items.length > 0 ? (
                <CookieSelector className="mt-3 md:mt-5" items={catalog.items} index={selection.index} onSelect={selection.select} />
              ) : (
                <p className="mt-4 text-lg leading-relaxed text-text-main/85 dark:text-dark-text-secondary">
                  Clásicas, sin gluten, veganas y sin azúcar. Sueltas, en caja de 6 o de 12.
                </p>
              )}
              <Calls />
            </div>,
            finaleRef,
            'top-[6%] opacity-0 md:top-1/2 md:-translate-y-1/2',
          )}
          <p
            ref={cueRef}
            className="absolute bottom-6 left-4 z-10 flex items-center gap-2 text-sm font-bold sm:left-6 md:bottom-10"
          >
            <ArrowDown aria-hidden="true" className="size-5 motion-safe:animate-bounce" />
            Bajá para abrir el paquete
          </p>
        </div>
      </section>
      <div id={AFTER_HERO_ID} tabIndex={-1} className="outline-none" />
    </>
  )
}
