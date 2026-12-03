import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import type { CookieChoice } from '../../hooks/useCookieCatalog'
import { formatPrice } from '../../lib/format'
import { CookieIllustration } from '../illustrations/CookieIllustration'
import { ButtonLink } from '../ui/ButtonLink'
import { iconButtonClasses } from '../ui/buttonStyles'

interface CookieSelectorProps {
  items: CookieChoice[]
  index: number
  /** `direction`: 1 hacia adelante, -1 hacia atrás (la animación entra desde el lado contrario). */
  onSelect: (index: number, direction: 1 | -1) => void
  /** Imagen principal (composición estática: la ilustración; con 3D, nada: la galleta está en la escena). */
  image?: ReactNode
  className?: string
}

/**
 * Selector de galletas del final de la Home: anterior y siguiente, miniaturas (radiogroup) y la ficha
 * corta de la elegida con su precio "desde" y el enlace a la ficha.
 * - Teclado: Tab llega a los botones y a la miniatura elegida; en las miniaturas, las flechas, Inicio y
 *   Fin cambian de galleta (roving tabindex, como un grupo de radios nativo).
 * - El nombre de la galleta elegida se anuncia en una región aria-live="polite".
 * - Nada se mueve solo y no se captura la rueda ni el scroll de la página.
 */
export function CookieSelector({ items, index, onSelect, image, className = '' }: CookieSelectorProps) {
  const radios = useRef<(HTMLButtonElement | null)[]>([])
  const strip = useRef<HTMLDivElement>(null)
  const current = items[index]

  // La miniatura elegida queda centrada en su tira. Se mueve SOLO la tira (scrollIntoView movería
  // también la página, y la Home está fija durante la animación).
  useEffect(() => {
    const row = strip.current
    const radio = radios.current[index]
    if (!row || !radio) return
    row.scrollTo?.({ left: radio.offsetLeft - row.clientWidth / 2 + radio.clientWidth / 2, behavior: 'smooth' })
  }, [index])

  if (!current) return null

  const count = items.length
  const go = (next: number, direction: 1 | -1, focus = false) => {
    const target = (next + count) % count
    onSelect(target, direction)
    // preventScroll: el foco no desplaza la página; la tira se centra sola (efecto de arriba).
    if (focus) radios.current[target]?.focus({ preventScroll: true })
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const keys: Record<string, () => void> = {
      ArrowRight: () => go(index + 1, 1, true),
      ArrowDown: () => go(index + 1, 1, true),
      ArrowLeft: () => go(index - 1, -1, true),
      ArrowUp: () => go(index - 1, -1, true),
      Home: () => go(0, -1, true),
      End: () => go(count - 1, 1, true),
    }
    const action = keys[event.key]
    if (!action) return
    event.preventDefault()
    action()
  }

  return (
    <div role="group" aria-label="Elegí una galleta" className={className}>
      {image}
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Galleta anterior"
          onClick={() => go(index - 1, -1)}
          className={`${iconButtonClasses()} shrink-0 bg-surface text-text-main dark:bg-dark-card dark:text-dark-text-main`}
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
        </button>
        <div
          ref={strip}
          role="radiogroup"
          aria-label="Galletas"
          onKeyDown={onKeyDown}
          className="relative flex min-w-0 flex-1 snap-x gap-1.5 overflow-x-auto overscroll-x-contain px-1 py-1.5 [scrollbar-width:thin]"
        >
          {items.map((item, i) => (
            <button
              key={item.slug}
              ref={(el) => {
                radios.current[i] = el
              }}
              type="button"
              role="radio"
              aria-checked={i === index}
              aria-label={item.name}
              tabIndex={i === index ? 0 : -1}
              onClick={() => i !== index && go(i, i > index ? 1 : -1)}
              className={`size-11 shrink-0 snap-center overflow-hidden rounded-full border-2 transition-[border-color,transform] duration-200 ${
                i === index
                  ? 'scale-105 border-accent-main dark:border-dark-accent-main'
                  : 'border-transparent hover:border-border-control dark:hover:border-dark-border-control'
              }`}
            >
              <CookieIllustration slug={item.slug} tags={item.tags} square className="block size-full" />
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label="Galleta siguiente"
          onClick={() => go(index + 1, 1)}
          className={`${iconButtonClasses()} shrink-0 bg-surface text-text-main dark:bg-dark-card dark:text-dark-text-main`}
        >
          <ChevronRight aria-hidden="true" className="size-5" />
        </button>
      </div>

      <div className="mt-3">
        <p className="font-display text-2xl font-bold text-balance" data-testid="selector-nombre">
          {current.name}
        </p>
        <p className="mt-1 text-text-main/85 dark:text-dark-text-secondary">{current.summary}</p>
        <p className="mt-2 text-sm">
          Desde <span className="text-lg font-bold text-accent-main tabular-nums dark:text-dark-accent-main">{formatPrice(current.fromPrice)}</span>
        </p>
        <ButtonLink to={`/producto/${current.slug}`} variant="secondary" className="mt-3">
          Ver esta galleta
          <ArrowRight aria-hidden="true" className="size-5" />
        </ButtonLink>
      </div>
      {/* Anuncio para lectores de pantalla: cambia con cada galleta. */}
      <p aria-live="polite" className="sr-only">
        {`${current.name}, desde ${formatPrice(current.fromPrice)}. Galleta ${index + 1} de ${count}.`}
      </p>
    </div>
  )
}
