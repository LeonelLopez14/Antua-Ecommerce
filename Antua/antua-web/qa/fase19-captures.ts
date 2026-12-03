/**
 * Capturas de la Fase 19 (docs/capturas/fase-19/), en escritorio y teléfono, claro y oscuro:
 * - el paquete cerrado, rasgándose y con las galletas saliendo;
 * - el selector del final con tres galletas distintas;
 * - la tarjeta de "Clásica con chips" en la tienda;
 * - la cuadrícula de ilustraciones (/dev/ilustraciones, solo existe con `pnpm dev`).
 *
 *   QA_BASE_URL=http://localhost:4173 QA_DEV_URL=http://localhost:5173 node qa/fase19-captures.ts
 *
 * Playwright no tiene GPU: `antua.force3d=1` obliga a mostrar el 3D (WebGL por software, lento), y
 * las esperas son por estado (la capa de texto visible), no por tiempo.
 */
import { mkdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Page } from '@playwright/test'

const base = (process.env.QA_BASE_URL ?? 'http://localhost:4173').replace(/\/$/, '')
const dev = process.env.QA_DEV_URL?.replace(/\/$/, '')
const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'capturas', 'fase-19')
const DEVICES = {
  escritorio: { viewport: { width: 1280, height: 800 }, isMobile: false },
  telefono: { viewport: { width: 390, height: 844 }, isMobile: true },
} as const

const layerOpacity = (page: Page, text: string) =>
  page.evaluate((t) => {
    const el = Array.from(document.querySelectorAll('h1, h2, p')).find((node) => node.textContent?.includes(t))
    return el ? Number(getComputedStyle(el.closest('.absolute') ?? el).opacity) : 0
  }, text)

async function waitLayer(page: Page, text: string) {
  for (let i = 0; i < 180; i++) {
    if ((await layerOpacity(page, text)) > 0.95) return
    await page.waitForTimeout(500)
  }
  throw new Error(`No apareció "${text}"`)
}

async function scrollToProgress(page: Page, progress: number) {
  await page.evaluate((p) => {
    const spacer = document.querySelector('.pin-spacer')
    if (!spacer) return
    const start = spacer.getBoundingClientRect().top + window.scrollY
    const end = spacer.getBoundingClientRect().bottom + window.scrollY - window.innerHeight
    window.scrollTo({ top: start + (end - start) * p, behavior: 'instant' })
  }, progress)
}

async function shot(page: Page, name: string) {
  const path = join(outDir, `${name}.jpg`)
  await page.screenshot({ path, type: 'jpeg', quality: 78 })
  console.log(`${name}.jpg  ${(statSync(path).size / 1024).toFixed(0)} kB`)
}

async function main() {
  mkdirSync(outDir, { recursive: true })
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const errors: string[] = []
  for (const [device, spec] of Object.entries(DEVICES)) {
    for (const scheme of ['light', 'dark'] as const) {
      const tag = `${device}-${scheme === 'light' ? 'claro' : 'oscuro'}`
      const context = await browser.newContext({
        viewport: spec.viewport,
        isMobile: spec.isMobile,
        hasTouch: spec.isMobile,
        colorScheme: scheme,
        locale: 'es-UY',
      })
      await context.addInitScript(() => localStorage.setItem('antua.force3d', '1'))
      const page = await context.newPage()
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(`${tag}: ${m.text()}`)
      })
      page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`))

      // Paquete: cerrado, rasgándose y con las galletas saliendo.
      await page.goto(`${base}/`)
      await page.getByRole('button', { name: /animación del paquete/ }).waitFor({ timeout: 60_000 })
      await page.waitForTimeout(2000)
      await shot(page, `${tag}-1-cerrado`)
      await scrollToProgress(page, 0.2)
      await page.waitForTimeout(6000)
      await shot(page, `${tag}-2-rasgado`)
      await scrollToProgress(page, 0.5)
      await waitLayer(page, 'Mirá lo que hay adentro.')
      await page.waitForTimeout(6000)
      await shot(page, `${tag}-3-saliendo`)

      // Selector: tres galletas distintas.
      await scrollToProgress(page, 1)
      await waitLayer(page, 'Una para cada antojo.')
      await page.waitForTimeout(3000)
      for (let i = 1; i <= 3; i++) {
        if (i > 1) {
          await page.getByRole('button', { name: 'Galleta siguiente' }).click()
          await page.waitForTimeout(5000)
        }
        await shot(page, `${tag}-4-selector-${i}`)
      }

      // Tarjeta de "Clásica con chips" (la ilustración que estaba rota).
      await page.goto(`${base}/tienda?categoria=clasicas`)
      const card = page.locator('article', { has: page.getByRole('link', { name: 'Clásica con chips' }) }).first()
      await card.waitFor()
      await card.scrollIntoViewIfNeeded()
      await page.waitForTimeout(800)
      const path = join(outDir, `${tag}-5-tarjeta-clasica.jpg`)
      await card.screenshot({ path, type: 'jpeg', quality: 82 })
      console.log(`${tag}-5-tarjeta-clasica.jpg`)

      // Cuadrícula de ilustraciones (solo en desarrollo).
      // A media escala: la página es muy alta y la captura completa pesaría casi 1 MB.
      if (dev) {
        const grid = await browser.newPage({ viewport: spec.viewport, colorScheme: scheme, deviceScaleFactor: 0.5 })
        await grid.goto(`${dev}/dev/ilustraciones`)
        await grid.waitForTimeout(1500)
        await grid.screenshot({ path: join(outDir, `${tag}-6-ilustraciones.jpg`), type: 'jpeg', quality: 60, fullPage: true })
        console.log(`${tag}-6-ilustraciones.jpg  ${(statSync(join(outDir, `${tag}-6-ilustraciones.jpg`)).size / 1024).toFixed(0)} kB`)
        await grid.close()
      }
      await context.close()
    }
  }
  await browser.close()
  if (errors.length) {
    console.error(`Errores en la consola:\n${[...new Set(errors)].join('\n')}`)
    process.exitCode = 1
  }
}

await main()
