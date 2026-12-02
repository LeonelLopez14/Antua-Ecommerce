import { CookieIllustration } from '../../components/illustrations/CookieIllustration'
import { CATALOG_TAGS } from '../../illustrations/cookieIllustrations'
import type { Presentation } from '../../illustrations/cookieShapes'

const PRESENTATIONS: Presentation[] = ['x1', 'x6', 'x12']

/**
 * SOLO DESARROLLO (/dev/ilustraciones): todas las galletas del catálogo y sus variaciones, en claro y
 * en oscuro, para revisarlas. App.tsx solo la registra con import.meta.env.DEV, así que no entra al
 * build de producción.
 */
export default function IllustrationsReview() {
  const slugs = Object.keys(CATALOG_TAGS)
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-4xl font-bold">Ilustraciones del catálogo</h1>
      <p className="mt-3 max-w-2xl text-text-main/85 dark:text-dark-text-secondary">
        Página de revisión, solo en desarrollo. Cada fila es un producto (src/illustrations/cookieIllustrations.ts) con sus
        presentaciones x1, x6 y x12; las insignias salen de sus etiquetas. A la izquierda en tema claro, a la derecha en
        oscuro. Más una galleta mordida (estados vacíos y 404) y un producto sin ilustración propia.
      </p>
      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        {(['light', 'dark'] as const).map((theme) => (
          <section
            key={theme}
            aria-label={theme === 'light' ? 'Tema claro' : 'Tema oscuro'}
            className={`${theme} rounded-card p-6 ${theme === 'dark' ? 'bg-dark-bg text-dark-text-main' : 'bg-bg text-text-main'}`}
          >
            <h2 className="font-display text-2xl font-semibold">{theme === 'light' ? 'Claro' : 'Oscuro'}</h2>
            <ul className="mt-4 flex flex-col gap-4">
              {slugs.map((slug) => (
                <li key={slug}>
                  <p translate="no" className="text-sm font-bold">
                    {slug} <span className="font-normal opacity-75">· {CATALOG_TAGS[slug]?.join(', ')}</span>
                  </p>
                  <div className="mt-2 grid grid-cols-3 gap-3">
                    {PRESENTATIONS.map((p) => (
                      <figure key={p} className="m-0">
                        <CookieIllustration slug={slug} tags={CATALOG_TAGS[slug]} variantName={p} className="w-full" />
                        <figcaption className="mt-1 text-center text-xs">{p}</figcaption>
                      </figure>
                    ))}
                  </div>
                </li>
              ))}
              <li>
                <p className="text-sm font-bold">Mordida · producto sin ilustración (genérica)</p>
                <div className="mt-2 grid grid-cols-3 gap-3">
                  <CookieIllustration slug="" bite className="w-full" />
                  <CookieIllustration slug="producto-nuevo" className="w-full" />
                </div>
              </li>
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
