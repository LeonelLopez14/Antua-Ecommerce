import AxeBuilder from '@axe-core/playwright'
import { chromium, expect, test, type Page } from '@playwright/test'

/**
 * Home con el paquete 3D: recorrido completo con el scroll, sin errores, reversible y usable con
 * teclado. Los fallbacks (movimiento reducido y sin WebGL) están en keyboard.spec.ts.
 *
 * Playwright no tiene GPU (WebGL por software) y la Home cae a la composición estática en ese caso:
 * `antua.force3d=1` obliga a mostrar el 3D, solo en estos tests.
 */

const opacity = (page: Page, text: string) =>
  page.getByText(text, { exact: true }).evaluate((el) => {
    let node: Element | null = el
    let value = 1
    while (node) {
      value *= Number(getComputedStyle(node).opacity)
      node = node.parentElement
    }
    return value
  })

/** Final del recorrido fijo: el borde inferior del espacio que reserva el pin. */
const pinEnd = (page: Page) =>
  page.locator('.pin-spacer').evaluate((el) => el.getBoundingClientRect().bottom + window.scrollY - window.innerHeight)

async function scrollTo(page: Page, top: number) {
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), top)
  // Scrub de 0,6 s: el progreso alcanza al scroll con un pequeño retraso.
  await page.waitForTimeout(1200)
}

/**
 * Espera a que una capa de texto llegue a una opacidad. Playwright dibuja WebGL por software (sin
 * GPU): los cuadros son lentos y el scrub tarda más que en un equipo real.
 */
const settle = (page: Page, text: string) => expect.poll(() => opacity(page, text), { timeout: 90_000, intervals: [500] })

/** Lleva el scroll al final del recorrido y espera la presentación final (con el selector). */
async function goToFinale(page: Page) {
  await expect(page.getByRole('button', { name: /animación del paquete/ })).toBeVisible({ timeout: 30_000 })
  await scrollTo(page, await pinEnd(page))
  await settle(page, 'Una para cada antojo.').toBeGreaterThan(0.95)
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('antua.force3d', '1'))
})

test('recorrido completo: sin errores, un único h1 y el enlace a la tienda al final', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await expect(page.locator('canvas')).toHaveCount(1, { timeout: 20_000 })
  // El póster deja lugar a la escena cuando dibujó el primer cuadro (aparece la pausa).
  await expect(page.getByRole('button', { name: /animación del paquete/ })).toBeVisible({ timeout: 20_000 })

  const end = await pinEnd(page)
  for (const step of [0.25, 0.5, 0.75, 1]) {
    await scrollTo(page, end * step)
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
  }
  await settle(page, 'Una para cada antojo.').toBeGreaterThan(0.9)
  await settle(page, 'Hechas para darte un gustito.').toBeLessThan(0.05)

  await page.getByRole('link', { name: /Ver galletas/ }).last().click()
  await expect(page).toHaveURL(/\/tienda\?categoria=clasicas/)
  expect(errors).toEqual([])
})

test('los enlaces a la tienda están desde el principio, sin recorrer la animación', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.pin-spacer')).toHaveCount(1)
  const first = page.getByRole('link', { name: /Ver galletas/ }).first()
  await expect(first).toBeInViewport()
  await first.click()
  await expect(page).toHaveURL(/\/tienda\?categoria=clasicas/)
})

test('es reversible: al volver arriba, el paquete y la bienvenida vuelven', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: /animación del paquete/ })).toBeVisible({ timeout: 20_000 })
  const end = await pinEnd(page)
  await scrollTo(page, end)
  await settle(page, 'Hechas para darte un gustito.').toBeLessThan(0.05)
  await scrollTo(page, 0)
  await settle(page, 'Hechas para darte un gustito.').toBeGreaterThan(0.95)
  await settle(page, 'Una para cada antojo.').toBeLessThan(0.05)
  await expect(page.getByText('Bajá para abrir el paquete')).toBeVisible()
})

for (const scheme of ['light', 'dark'] as const) {
  test(`axe sobre la Home animada (${scheme}): al principio, a mitad y al final`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/')
    await expect(page.getByRole('button', { name: /animación del paquete/ })).toBeVisible({ timeout: 20_000 })
    const end = await pinEnd(page)
    for (const step of [0, 0.45, 1]) {
      await scrollTo(page, end * step)
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
      expect(
        blocking.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
        `Violaciones en el ${step * 100} % del recorrido`,
      ).toEqual([])
    }
  })
}

test.describe('teclado', () => {
  test.skip(({ isMobile }) => isMobile, 'Teclado: solo en el proyecto desktop.')

  test('"Saltar la animación" lleva al contenido que sigue', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.pin-spacer')).toHaveCount(1)
    const skip = page.getByRole('link', { name: 'Saltar la animación' })
    await skip.focus()
    await expect(skip).toBeInViewport()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/#despues-del-paquete$/)
    // Quedó después del recorrido: lo que sigue a la Home está a la vista.
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual((await pinEnd(page)) - 2)
    const top = await page.locator('#despues-del-paquete').evaluate((el) => el.getBoundingClientRect().top)
    expect(top).toBeGreaterThanOrEqual(-2)
    expect(top).toBeLessThan(await page.evaluate(() => window.innerHeight / 2))
  })

  test('el foco en los enlaces finales los muestra: nada enfocado queda invisible', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.pin-spacer')).toHaveCount(1)
    const shop = page.getByRole('link', { name: /Ver galletas/ }).last()
    await shop.focus()
    await settle(page, 'Una para cada antojo.').toBeGreaterThan(0.9)
    await expect(shop).toBeInViewport()
  })
})

test.describe('selector de galletas del final', () => {
  // WebGL por software: cada cambio de galleta tarda varios cuadros lentos.
  test.describe.configure({ timeout: 240_000 })

  test('botones: cambian nombre, precio, enlace y el anuncio aria-live, sin errores', async ({ page }) => {
    const errors: string[] = []
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto('/')
    await goToFinale(page)
    const selector = page.getByRole('group', { name: 'Elegí una galleta' })
    const name = selector.getByTestId('selector-nombre')
    const link = selector.getByRole('link', { name: /Ver esta galleta/ })
    const live = selector.locator('[aria-live="polite"]')
    const before = { name: await name.textContent(), href: await link.getAttribute('href'), live: await live.textContent() }

    await selector.getByRole('button', { name: 'Galleta siguiente' }).click()
    await expect(name).not.toHaveText(before.name ?? '')
    await expect(link).not.toHaveAttribute('href', before.href ?? '')
    await expect(live).not.toHaveText(before.live ?? '')
    await expect(live).toContainText(/desde \$\s?\d/)
    // El enlace lleva a la ficha de la galleta elegida.
    const href = await link.getAttribute('href')
    expect(href).toMatch(/^\/producto\/[a-z0-9-]+$/)
    await selector.getByRole('button', { name: 'Galleta anterior' }).click()
    await expect(name).toHaveText(before.name ?? '')
    await page.waitForTimeout(3000)
    expect(errors).toEqual([])
  })

  test('teclado: flechas en las miniaturas', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Teclado: solo en el proyecto desktop.')
    await page.goto('/')
    await goToFinale(page)
    const selector = page.getByRole('group', { name: 'Elegí una galleta' })
    const name = selector.getByTestId('selector-nombre')
    const checked = selector.getByRole('radio', { checked: true })
    const first = await name.textContent()
    await checked.focus()
    await page.keyboard.press('ArrowRight')
    await expect(name).not.toHaveText(first ?? '')
    // El foco sigue a la miniatura elegida (roving tabindex).
    await expect(selector.getByRole('radio', { checked: true })).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(name).toHaveText(first ?? '')
  })

  test('50 cambios seguidos no dejan geometrías vivas de más (sin fugas)', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Una vez alcanza: la escena es la misma.')
    await page.goto('/')
    await goToFinale(page)
    const next = page.getByRole('button', { name: 'Galleta siguiente' })
    const geometries = () => page.evaluate(() => (window as Window & { __antuaScene?: { geometries: number } }).__antuaScene?.geometries ?? -1)
    // Línea base: después del primer cambio (ya están la actual y sus dos vecinas).
    await next.click()
    await page.waitForTimeout(6000)
    const baseline = await geometries()
    expect(baseline).toBeGreaterThan(0)
    for (let i = 0; i < 50; i++) await next.click()
    // Que termine la última transición y se desmonte lo que sobra.
    await page.waitForTimeout(8000)
    expect(await geometries()).toBeLessThanOrEqual(baseline + 2)
  })
})

test('sin WebGL: el selector aparece con la ilustración y los mismos controles', async ({ baseURL }) => {
  const browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-webgl'] })
  const page = await browser.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => localStorage.setItem('antua.force3d', '1'))
  await page.goto(`${baseURL}/`)
  const selector = page.getByRole('group', { name: 'Elegí una galleta' })
  await expect(selector).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('canvas')).toHaveCount(0)
  const name = selector.getByTestId('selector-nombre')
  const first = await name.textContent()
  await selector.getByRole('button', { name: 'Galleta siguiente' }).click()
  await expect(name).not.toHaveText(first ?? '')
  await expect(selector.getByRole('radiogroup', { name: 'Galletas' })).toBeVisible()
  await expect(selector.getByRole('link', { name: /Ver esta galleta/ })).toHaveAttribute('href', /^\/producto\//)
  expect(errors).toEqual([])
  await browser.close()
})

test.describe('Fase 20: paquete sellado en reposo', () => {
  test.describe.configure({ timeout: 240_000 })
  const scene = (page: Page) => page.locator('[data-package-scene]')

  test('con el scroll en 0 está sellado; también después de recargar a mitad de camino y de volver atrás', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: /animación del paquete/ })).toBeVisible({ timeout: 30_000 })
    await expect(scene(page)).toHaveAttribute('data-sealed', 'true')
    // Recarga a mitad del recorrido y vuelta arriba (el navegador restaura el scroll y ScrollTrigger recalcula).
    await scrollTo(page, (await pinEnd(page)) * 0.5)
    await page.reload()
    await expect(page.getByRole('button', { name: /animación del paquete/ })).toBeVisible({ timeout: 30_000 })
    await scrollTo(page, 0)
    await expect.poll(() => scene(page).getAttribute('data-sealed'), { timeout: 90_000 }).toBe('true')
    // Ir a otra página y volver con "atrás".
    await page.getByRole('link', { name: /Ver galletas/ }).first().click()
    await page.goBack()
    await expect(page.getByRole('button', { name: /animación del paquete/ })).toBeVisible({ timeout: 30_000 })
    await scrollTo(page, 0)
    await expect.poll(() => scene(page).getAttribute('data-sealed'), { timeout: 90_000 }).toBe('true')
  })

  for (const scheme of ['light', 'dark'] as const) {
    test(`captura de referencia en reposo (${scheme}): el paquete entero, sin la línea de rasgado`, async ({ page, isMobile }) => {
      // Referencias versionadas para escritorio en Windows (el render por software cambia con el sistema).
      test.skip(isMobile || process.platform !== 'win32', 'Referencia solo de escritorio en Windows.')
      await page.emulateMedia({ colorScheme: scheme })
      await page.goto('/')
      const pause = page.getByRole('button', { name: /Pausar la animación del paquete/ })
      await expect(pause).toBeVisible({ timeout: 30_000 })
      // Quieto (sin flotación) y con la calidad ya decidida: la imagen es estable.
      // dispatchEvent: con WebGL por software casi no hay cuadros y el chequeo de estabilidad de click() no termina.
      await pause.dispatchEvent('click')
      await page.waitForTimeout(8000)
      await expect(scene(page)).toHaveAttribute('data-sealed', 'true')
      // Una sola captura (el canvas se redibuja siempre: nunca queda idéntico dos veces seguidas).
      expect(await scene(page).screenshot()).toMatchSnapshot(`paquete-reposo-${scheme}.png`, { maxDiffPixelRatio: 0.02 })
    })
  }
})

test.describe('Fase 20: las laterales del carrusel son las vecinas reales', () => {
  test.describe.configure({ timeout: 300_000 })

  test('ir de la primera a la última galleta y volver cambia todas las posiciones visibles', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Teclado: solo en el proyecto desktop.')
    const errors: string[] = []
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto('/')
    await goToFinale(page)
    const scene = page.locator('[data-package-scene]')
    const selector = page.getByRole('group', { name: 'Elegí una galleta' })
    const visible = async () => ((await scene.getAttribute('data-visible')) ?? '').split(',').filter(Boolean)

    // Primera galleta (Inicio en las miniaturas).
    await selector.getByRole('radio', { checked: true }).focus()
    await page.keyboard.press('Home')
    await expect.poll(async () => (await visible()).length, { timeout: 60_000 }).toBeGreaterThan(1)
    await page.waitForTimeout(5000)
    const first = await visible()
    // Última (Fin): todas las posiciones visibles cambian de galleta.
    await page.keyboard.press('End')
    await expect.poll(async () => (await visible()).join(), { timeout: 60_000 }).not.toBe(first.join())
    await page.waitForTimeout(5000)
    const last = await visible()
    expect(last.length).toBe(first.length)
    last.forEach((index, position) => expect({ position, cambia: index !== first[position] }).toEqual({ position, cambia: true }))
    // Y de vuelta a la primera: lo mismo que al principio.
    await page.keyboard.press('Home')
    await expect.poll(async () => (await visible()).join(), { timeout: 60_000 }).toBe(first.join())
    expect(errors).toEqual([])
  })
})
