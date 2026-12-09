import caveatUrl from '@fontsource/caveat/files/caveat-latin-700-normal.woff2?url'

/**
 * Caveat (--font-accent, solo el eslogan "Galletas caseras"): 50 kB que no son críticos. No está en
 * el CSS (el navegador la bajaría junto con la carga inicial, porque el eslogan está arriba de todo y
 * en el póster del paquete): se registra con la API FontFace cuando la página ya cargó (main.tsx).
 * Mientras tanto, el eslogan usa la cursiva del sistema del token; va en su propia línea y no mueve
 * nada al cambiar.
 *
 * Quien necesite la fuente sí o sí (la textura del paquete 3D) espera esta promesa. Se carga una vez.
 */
let loading: Promise<void> | null = null

export function loadAccentFont(): Promise<void> {
  if (loading) return loading
  if (typeof document === 'undefined' || typeof FontFace === 'undefined' || !('fonts' in document)) {
    loading = Promise.resolve()
    return loading
  }
  const face = new FontFace('Caveat', `url(${caveatUrl}) format("woff2")`, { weight: '700', style: 'normal', display: 'swap' })
  loading = face
    .load()
    .then((loaded) => {
      document.fonts.add(loaded)
    })
    .catch(() => undefined)
  return loading
}
