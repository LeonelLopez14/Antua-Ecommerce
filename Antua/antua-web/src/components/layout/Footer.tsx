import { Link } from 'react-router-dom'
import { Mail, MapPin } from 'lucide-react'
import { Logo } from './Logo'
import { categoryHref, homeCategories } from '../../data/categories'
import { infoPages } from '../../data/infoPages'
import { NewsletterForm } from './NewsletterForm'
import { CONTACT_EMAIL, FICTIONAL_BRAND_NOTE } from '../../data/site'

const footerLink =
  'rounded-sm text-surface/80 underline-offset-4 transition-[color] duration-200 ease-out hover:text-surface hover:underline ' +
  'dark:text-dark-text-secondary dark:hover:text-dark-text-main'

export function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="bg-footer text-surface dark:bg-dark-footer dark:text-dark-text-main [&_:focus-visible]:outline-surface dark:[&_:focus-visible]:outline-dark-accent-main">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 md:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="max-w-sm">
          {/* Sobre el fondo de marca, el logo va en un solo color (el del texto del footer). */}
          <Logo variant="mono" />
          {/* El eslogan, con la tipografía de acento (--font-accent, DESIGN.md §3). */}
          <p className="mt-1 font-accent text-2xl leading-tight">Galletas caseras</p>

          <p className="mt-4 text-surface/80 dark:text-dark-text-secondary">Hechas para darte un gustito, horneadas en tandas chicas.</p>
          <NewsletterForm />
        </div>

        <nav aria-labelledby="footer-categorias">
          <h2 id="footer-categorias" className="font-display text-lg font-semibold">
            Categorías
          </h2>
          <ul className="mt-4 flex flex-col gap-3">
            {homeCategories.map(({ slug, label }) => (
              <li key={slug}>
                <Link to={categoryHref(slug)} className={footerLink}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-labelledby="footer-antua">
          <h2 id="footer-antua" className="font-display text-lg font-semibold">
            <span translate="no">Antua</span>
          </h2>
          <ul className="mt-4 flex flex-col gap-3">
            {infoPages.map(({ to, label }) => (
              <li key={to}>
                <Link to={to} className={footerLink}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2 className="font-display text-lg font-semibold">Contacto</h2>
          <ul className="mt-4 flex flex-col gap-3">
            <li className="flex items-center gap-2">
              <Mail aria-hidden="true" className="size-4 shrink-0" />
              <a href={`mailto:${CONTACT_EMAIL}`} translate="no" className={`${footerLink} break-all`}>
                {CONTACT_EMAIL}
              </a>
            </li>
            <li className="flex items-center gap-2 text-surface/80 dark:text-dark-text-secondary">
              <MapPin aria-hidden="true" className="size-4 shrink-0" />
              Montevideo, Uruguay
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-surface/15 dark:border-dark-text-main/10">
        <p className="mx-auto max-w-7xl px-4 pt-6 pb-2 text-sm text-surface/70 sm:px-6 dark:text-dark-text-secondary">
          © {year} <span translate="no">Antua</span>. Hecho con manteca y paciencia.
        </p>
        <p className="mx-auto max-w-7xl px-4 pb-6 text-xs text-surface/70 sm:px-6 dark:text-dark-text-secondary">{FICTIONAL_BRAND_NOTE}</p>
      </div>
    </footer>
  )
}
