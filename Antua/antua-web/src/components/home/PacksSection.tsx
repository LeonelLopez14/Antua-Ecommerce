import { HeroPackCarousel } from './HeroPackCarousel'

/** Presentaciones (1, 6 o 12): antes era la segunda fase del hero; ahora va como sección propia. */
export function PacksSection() {
  return (
    <section aria-labelledby="packs-title" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 md:py-16">
      <h2 id="packs-title" className="font-display text-3xl font-semibold text-balance">
        Elegí cuántas querés
      </h2>
      <p className="mt-2 max-w-xl text-text-main/85 dark:text-dark-text-secondary">
        Una para el antojo, seis para compartir o doce para regalar. Todas recién horneadas.
      </p>
      <div className="mt-6">
        <HeroPackCarousel isStatic />
      </div>
    </section>
  )
}
