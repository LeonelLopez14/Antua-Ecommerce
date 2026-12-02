import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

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
  expect(await opacity(page, 'Una para cada antojo.')).toBeGreaterThan(0.9)
  expect(await opacity(page, 'Hechas para darte un gustito.')).toBeLessThan(0.05)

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
  expect(await opacity(page, 'Hechas para darte un gustito.')).toBeLessThan(0.05)
  await scrollTo(page, 0)
  expect(await opacity(page, 'Hechas para darte un gustito.')).toBeGreaterThan(0.95)
  expect(await opacity(page, 'Una para cada antojo.')).toBeLessThan(0.05)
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
    await page.waitForTimeout(1500)
    expect(await opacity(page, 'Una para cada antojo.')).toBeGreaterThan(0.9)
    await expect(shop).toBeInViewport()
  })
})
