/**
 * Exporta las ilustraciones del catálogo (src/illustrations/) como archivos sueltos.
 *
 *   pnpm assets:ilustraciones            # (re)genera todo
 *   pnpm assets:ilustraciones --check    # sale con error si los SVG no coinciden con el código
 *
 * Escribe:
 * - public/ilustraciones/<slug>.svg, <slug>-x6.svg y <slug>-x12.svg por cada producto del catálogo,
 *   más generica.svg y mordida.svg (estados vacíos);
 * - antua-api/src/mail/templates/illustrations.generated.ts: un PNG de 96 px por producto, para los
 *   correos de pedido (van adjuntos inline, sin imágenes remotas).
 *
 * El dibujo es determinista: mismos datos, mismos archivos. Los PNG se rasterizan con el Chromium de
 * Playwright; --check solo compara los SVG (el raster puede variar entre versiones del navegador).
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { buildIllustration, svgToString } from '../src/illustrations/cookieShapes.ts'
import { CATALOG_TAGS, resolveIllustration } from '../src/illustrations/cookieIllustrations.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public', 'ilustraciones')
const mailModule = join(root, '..', 'antua-api', 'src', 'mail', 'templates', 'illustrations.generated.ts')

/** Nombre de archivo → SVG. */
function svgFiles(): Map<string, string> {
  const files = new Map<string, string>()
  const add = (file: string, slug: string, tags: readonly string[], variantName: string | null, bite = false) => {
    const { look, options } = resolveIllustration({ slug, tags, variantName, bite })
    files.set(file, `${svgToString(buildIllustration(look, options))}\n`)
  }
  for (const [slug, tags] of Object.entries(CATALOG_TAGS)) {
    add(`${slug}.svg`, slug, tags, 'x1')
    add(`${slug}-x6.svg`, slug, tags, 'x6')
    add(`${slug}-x12.svg`, slug, tags, 'x12')
  }
  add('generica.svg', '', [], 'x1')
  add('mordida.svg', '', [], 'x1', true)
  return files
}

async function main() {
  const files = svgFiles()
  mkdirSync(outDir, { recursive: true })

  if (process.argv.includes('--check')) {
    const stale = [...files].filter(([file, svg]) => {
      try {
        return readFileSync(join(outDir, file), 'utf8').replace(/\r\n/g, '\n') !== svg
      } catch {
        return true
      }
    })
    const extra = readdirSync(outDir).filter((file) => !files.has(file))
    if (stale.length || extra.length) {
      console.error(`Ilustraciones desactualizadas: ${[...stale.map(([f]) => f), ...extra].join(', ')}. Corré: pnpm assets:ilustraciones`)
      process.exit(1)
    }
    console.log(`Ilustraciones al día: ${files.size}.`)
    return
  }

  for (const file of readdirSync(outDir)) if (!files.has(file)) rmSync(join(outDir, file))
  let total = 0
  for (const [file, svg] of files) {
    writeFileSync(join(outDir, file), svg)
    total += Buffer.byteLength(svg)
  }

  // PNG para los correos: la ilustración x1 de cada producto y la genérica.
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 96, height: 96 }, deviceScaleFactor: 1 })
  const png = async (svg: string) => {
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:96px;height:96px}</style>${svg}`)
    return (await page.screenshot({ omitBackground: true, type: 'png' })).toString('base64')
  }
  const entries: string[] = []
  for (const slug of Object.keys(CATALOG_TAGS)) entries.push(`  '${slug}':
    '${await png(files.get(`${slug}.svg`) ?? '')}',`) // formato de Prettier
  const generic = await png(files.get('generica.svg') ?? '')
  await browser.close()
  writeFileSync(
    mailModule,
    [
      '// Generado por antua-web/scripts/illustration-assets.ts (pnpm --filter antua-web assets:ilustraciones). No editar a mano.',
      '/** Ilustración de cada producto (PNG de 96 × 96, base64) para los correos de pedido: van adjuntas inline (cid). */',
      'export const ILLUSTRATION_PNGS: Readonly<Record<string, string>> = {',
      ...entries,
      '};',
      '',
      '/** Galleta genérica, para un producto sin ilustración propia o que ya no existe. */',
      `export const GENERIC_ILLUSTRATION_PNG =\n  '${generic}';`,
      '',
    ].join('\n'),
  )
  console.log(
    `${files.size} ilustraciones en public/ilustraciones (${(total / 1024).toFixed(0)} kB) y ${entries.length + 1} PNG para los correos.`,
  )
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
