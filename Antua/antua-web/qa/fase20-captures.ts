/**
 * Capturas de la Fase 20 (docs/capturas/fase-20/), en escritorio y teléfono, claro y oscuro:
 * - el paquete en reposo (scroll en 0): entero y sellado;
 * - cinco puntos de la salida de las galletas (progreso 0,40 a 0,60);
 * - el selector a mitad de un cambio (current = elegida + 0; 0,25; 0,5 y 0,75).
 *
 *   QA_BASE_URL=http://localhost:4173 node qa/fase20-captures.ts
 *
 * Playwright no tiene GPU: `antua.force3d=1` obliga a mostrar el 3D (WebGL por software, lento), y
 * `window.__antuaFreezeCarousel` (solo con ese flag) fija el carrusel en un valor exacto.
 */
import { mkdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Page } from '@playwright/test'

const base = (process.env.QA_BASE_URL ?? 'http://localhost:4173').replace(/\/$/, '')
const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'capturas', 'fase-20')
const DEVICES = {
  escritorio: { viewport: { width: 1280, height: 800 }, isMobile: false },
  telefono: { viewport: { width: 390, height: 844 }, isMobile: true },
} as const

async function progressTo(page: Page, value: number) {
  await page.evaluate((p) => {
    const spacer = document.querySelector('.pin-spacer')
    if (!spacer) return
    const start = spacer.getBoundingClientRect().top + window.scrollY
    const end = spacer.getBoundingClientRect().bottom + window.scrollY - window.innerHeight
    window.scrollTo({ top: start + (end - start) * p, behavior: 'instant' })
  }, value)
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
      const context = await browser.newContext({ viewport: spec.viewport, isMobile: spec.isMobile, hasTouch: spec.isMobile, colorScheme: scheme, locale: 'es-UY' })
      await context.addInitScript(() => localStorage.setItem('antua.force3d', '1'))
      const page = await context.newPage()
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(`${tag}: ${m.text()}`)
      })
      page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`))

      await page.goto(`${base}/`)
      await page.getByRole('button', { name: /animación del paquete/ }).waitFor({ timeout: 60_000 })
      await page.waitForTimeout(4000)
      await shot(page, `${tag}-1-reposo`)

      for (const p of [0.4, 0.45, 0.5, 0.55, 0.6]) {
        await progressTo(page, p)
        await page.waitForTimeout(8000)
        await shot(page, `${tag}-2-salida-${Math.round(p * 100)}`)
      }

      await progressTo(page, 1)
      await page.waitForFunction(
        () => {
          const h2 = Array.from(document.querySelectorAll('h2')).find((h) => h.textContent?.includes('cada antojo'))
          return h2 ? getComputedStyle(h2.closest('.absolute') ?? h2).opacity === '1' : false
        },
        null,
        { timeout: 180_000 },
      )
      await page.waitForTimeout(3000)
      const list = (await page.locator('[data-package-scene]').getAttribute('data-visible')) ?? ''
      const indices = list.split(',').map(Number)
      const center = indices[Math.floor(indices.length / 2)] ?? 0
      for (const t of [0, 0.25, 0.5, 0.75]) {
        await page.evaluate((v) => (window as Window & { __antuaFreezeCarousel?: (x: number | null) => void }).__antuaFreezeCarousel?.(v), center + t)
        await page.waitForTimeout(4000)
        await shot(page, `${tag}-3-selector-${String(Math.round(t * 100)).padStart(3, '0')}`)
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
