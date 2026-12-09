/**
 * Recursos estáticos de la marca, generados desde la geometría del logo (src/brand/logoGeometry.ts).
 *
 *   pnpm assets:marca
 *
 * Escribe en public/:
 * - favicon.svg y favicon.ico (16, 32 y 48 px, PNG adentro del .ico);
 * - icons/icon-192.png, icons/icon-512.png (manifest) y apple-touch-icon.png (180 px, fondo opaco);
 * - og-antua.png (1200 × 630, Open Graph) con la palabra en Playfair Display;
 * - site.webmanifest.
 *
 * Rasteriza con el Chromium de Playwright (el mismo de los tests): no hace falta ninguna herramienta
 * de imágenes aparte. Las fuentes se cargan de @fontsource, las mismas que usa el sitio.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Browser } from '@playwright/test'
import { LOGO_PALETTES, logoMarkSvg } from '../src/brand/logoGeometry.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pub = join(root, 'public')
const fonts = join(root, 'node_modules', '@fontsource')

/** Colores de DESIGN.md §2. */
const BG = '#FFFBE9'
const SURFACE = '#F7F5FF'
const TEXT = '#2E2D2C'
const ACCENT = '#8D572E'

const fontFace = (family: string, file: string, weight: number) => {
  const data = readFileSync(join(fonts, file)).toString('base64')
  return `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${data}) format('woff2')}`
}

/** PNG de un HTML, con el tamaño exacto y fondo transparente si no se pinta. */
async function render(browser: Browser, html: string, width: number, height: number): Promise<Buffer> {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
  await page.setContent(`<!doctype html><html><head><style>html,body{margin:0;background:transparent}</style></head><body>${html}</body></html>`)
  await page.evaluate(() => document.fonts.ready)
  const png = await page.screenshot({ omitBackground: true, type: 'png' })
  await page.close()
  return png
}

/** Isotipo centrado en un cuadrado, con margen y fondo opcional (los íconos de app no van transparentes). */
const iconHtml = (size: number, background: string | null, padding: number) =>
  `<div style="width:${size}px;height:${size}px;display:grid;place-items:center;${background ? `background:${background}` : ''}">${logoMarkSvg(
    LOGO_PALETTES.light,
    { size: Math.round(size * (1 - padding * 2)) },
  )}</div>`

/**
 * Archivo .ico con varias imágenes PNG adentro (formato ICO, entradas PNG desde Windows Vista).
 * Cabecera de 6 bytes, una entrada de 16 por imagen y después los PNG.
 */
function ico(images: { size: number; png: Buffer }[]): Buffer {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  let offset = 6 + 16 * images.length
  const entries = images.map(({ size, png }) => {
    const entry = Buffer.alloc(16)
    entry.writeUInt8(size >= 256 ? 0 : size, 0)
    entry.writeUInt8(size >= 256 ? 0 : size, 1)
    entry.writeUInt8(0, 2)
    entry.writeUInt8(0, 3)
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    entry.writeUInt32LE(png.length, 8)
    entry.writeUInt32LE(offset, 12)
    offset += png.length
    return entry
  })
  return Buffer.concat([header, ...entries, ...images.map((i) => i.png)])
}

const ogHtml = () => `
<style>
${fontFace('Playfair Display', 'playfair-display/files/playfair-display-latin-700-normal.woff2', 700)}
${fontFace('Lato', 'lato/files/lato-latin-400-normal.woff2', 400)}
${fontFace('Caveat', 'caveat/files/caveat-latin-700-normal.woff2', 700)}
</style>
<div style="width:1200px;height:630px;box-sizing:border-box;background:${BG};display:flex;align-items:center;gap:56px;padding:0 96px;font-family:Lato,sans-serif;color:${TEXT};position:relative;overflow:hidden">
  <div style="position:absolute;right:-120px;top:-120px;width:460px;height:460px;border-radius:50%;background:${SURFACE}"></div>
  <div style="position:absolute;left:-80px;bottom:-140px;width:320px;height:320px;border-radius:50%;background:#FFF2BD"></div>
  <div style="position:relative">${logoMarkSvg(LOGO_PALETTES.light, { size: 300 })}</div>
  <div style="position:relative">
    <div style="font-family:'Playfair Display',serif;font-weight:700;font-size:150px;line-height:1">Antua</div>
    <div style="margin-top:18px;font-family:Caveat,cursive;font-weight:700;font-size:62px;line-height:1;color:${ACCENT}">Galletas caseras</div>
    <div style="margin-top:10px;font-size:30px;opacity:.85">Hechas para darte un gustito.</div>
  </div>
</div>`

const manifest = {
  name: 'Antua · Galletas caseras',
  short_name: 'Antua',
  description: 'Galletas caseras, sin gluten, veganas y sin azúcar.',
  lang: 'es-UY',
  start_url: '/',
  display: 'standalone',
  background_color: BG,
  theme_color: BG,
  icons: [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}

async function main() {
  mkdirSync(join(pub, 'icons'), { recursive: true })
  const browser = await chromium.launch()
  const written: string[] = []
  const save = (file: string, data: Buffer | string) => {
    writeFileSync(join(pub, file), data)
    written.push(`${file} (${(Buffer.byteLength(data) / 1024).toFixed(1)} kB)`)
  }

  save('favicon.svg', `${logoMarkSvg(LOGO_PALETTES.light, { title: 'Antua' })}\n`)
  save(
    'favicon.ico',
    ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, png: await render(browser, iconHtml(size, null, 0.02), size, size) })))),
  )
  // Íconos de app: fondo de la marca y margen de seguridad (la versión "maskable" recorta hasta un 10 %).
  save('icons/icon-192.png', await render(browser, iconHtml(192, BG, 0.14), 192, 192))
  save('icons/icon-512.png', await render(browser, iconHtml(512, BG, 0.14), 512, 512))
  save('apple-touch-icon.png', await render(browser, iconHtml(180, BG, 0.12), 180, 180))
  save('og-antua.png', await render(browser, ogHtml(), 1200, 630))
  save('site.webmanifest', `${JSON.stringify(manifest, null, 2)}\n`)

  // Logo de los correos: va adjunto (inline, por CID), así el correo no carga imágenes remotas.
  // 96 px para pantallas densas; se muestra a 40 px.
  const mailLogo = await render(browser, iconHtml(96, null, 0.02), 96, 96)
  const mailModule = join(root, '..', 'antua-api', 'src', 'mail', 'templates', 'brand-logo.generated.ts')
  writeFileSync(
    mailModule,
    [
      '// Generado por antua-web/scripts/brand-assets.ts (pnpm --filter antua-web assets:marca). No editar a mano.',
      '/** Isotipo de Antua, PNG de 96 × 96 en base64, para adjuntarlo inline (CID) en los correos. */',
      `export const BRAND_LOGO_PNG_BASE64 =\n  '${mailLogo.toString('base64')}';`,
      '',
    ].join('\n'),
  )
  written.push(`../antua-api/src/mail/templates/brand-logo.generated.ts (${(mailLogo.length / 1024).toFixed(1)} kB)`)

  await browser.close()
  console.log(`Recursos de marca en public/:\n  ${written.join('\n  ')}`)
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
