/**
 * Capturas de la Home con el paquete 3D (docs/capturas/fase-18/): 6 puntos del recorrido
 * (0, 20, 40, 60, 80 y 100 %) × escritorio y teléfono × claro y oscuro = 24 JPEG.
 *
 *   QA_BASE_URL=http://localhost:4173 node qa/package-captures.ts
 *
 * Chromium sin GPU dibuja WebGL por software, y la Home cae a la composición estática ante un
 * renderizador por software (useWebGLSupport). `antua.force3d=1` la obliga a mostrar el 3D: solo
 * para estas capturas y los tests, nunca en uso real.
 */
import { mkdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const base = (process.env.QA_BASE_URL ?? 'http://localhost:4173').replace(/\/$/, '')
const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'capturas', 'fase-18')
const POINTS = [0, 20, 40, 60, 80, 100]
/** Largo del recorrido fijo, en pantallas (PACKAGE_SCROLL en src/three/package/packageConfig.ts). */
const DEVICES = {
  escritorio: { viewport: { width: 1280, height: 800 }, scroll: 3.2, isMobile: false },
  telefono: { viewport: { width: 390, height: 844 }, scroll: 2.4, isMobile: true },
} as const

async function main() {
  mkdirSync(outDir, { recursive: true })
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const errors: string[] = []
  for (const [device, spec] of Object.entries(DEVICES)) {
    for (const scheme of ['light', 'dark'] as const) {
      const context = await browser.newContext({
        viewport: spec.viewport,
        deviceScaleFactor: 1,
        isMobile: spec.isMobile,
        hasTouch: spec.isMobile,
        colorScheme: scheme,
        locale: 'es-UY',
      })
      await context.addInitScript(() => localStorage.setItem('antua.force3d', '1'))
      const page = await context.newPage()
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(`${device}/${scheme}: ${m.text()}`)
      })
      page.on('pageerror', (e) => errors.push(`${device}/${scheme}: ${e.message}`))
      await page.goto(`${base}/`)
      await page.locator('canvas').waitFor({ timeout: 30_000 })
      // El póster se va cuando la escena dibujó el primer cuadro.
      await page.getByRole('button', { name: /animación del paquete/ }).waitFor({ timeout: 30_000 })
      for (const point of POINTS) {
        const y = Math.round((point / 100) * spec.scroll * spec.viewport.height)
        await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
        // Scrub de 0,6 s más el suavizado de la cámara.
        await page.waitForTimeout(1800)
        const name = `${device}-${scheme === 'light' ? 'claro' : 'oscuro'}-${String(point).padStart(3, '0')}.jpg`
        const path = join(outDir, name)
        await page.screenshot({ path, type: 'jpeg', quality: 78 })
        console.log(`${name}  ${(statSync(path).size / 1024).toFixed(0)} kB`)
      }
      await context.close()
    }
  }
  await browser.close()
  if (errors.length) {
    console.error(`Errores en la consola:\n${errors.join('\n')}`)
    process.exitCode = 1
  }
}

await main()
