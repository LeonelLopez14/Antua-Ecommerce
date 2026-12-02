import { useState } from 'react'
import { CookieFallback } from '../../three/cookie/CookieFallback'
import { CookieIllustration } from '../illustrations/CookieIllustration'
import type { IllustrationInput } from '../../illustrations/cookieIllustrations'

interface ProductImageProps {
  url: string | null
  /** Texto alternativo. Vacío si la imagen acompaña un nombre que ya está en el DOM. */
  alt?: string
  width?: number
  height?: number
  priority?: boolean
  /** Superficie sobre la que va: define el fondo del fallback para que contraste en modo oscuro. */
  surface?: 'card' | 'page'
  /**
   * Producto a ilustrar si no hay foto o si falla la carga (src/illustrations/): su galleta, su
   * presentación y sus insignias. Sin esto, se usa una galleta genérica.
   */
  illustration?: IllustrationInput
  className?: string
}

/**
 * Foto de producto con radio 20 px. Sin foto (o si falla), la ilustración propia del producto.
 * Sin 3D: el modelo solo vive en el hero de la Home.
 */
export function ProductImage({
  url,
  alt = '',
  width = 480,
  height = 480,
  priority = false,
  surface = 'card',
  illustration,
  className = '',
}: ProductImageProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const showImage = url !== null && failedUrl !== url

  return (
    <div
      className={`overflow-hidden rounded-card bg-accent-secondary ${surface === 'card' ? 'dark:bg-dark-bg' : 'dark:bg-dark-card'} ${className}`}
    >
      {showImage ? (
        <img
          src={url}
          alt={alt}
          width={width}
          height={height}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          onError={() => setFailedUrl(url)}
          className="size-full object-cover"
        />
      ) : illustration ? (
        <CookieIllustration {...illustration} square className="block size-full" />
      ) : (
        <CookieFallback className="flex size-full items-center justify-center p-[12%]" />
      )}
    </div>
  )
}
