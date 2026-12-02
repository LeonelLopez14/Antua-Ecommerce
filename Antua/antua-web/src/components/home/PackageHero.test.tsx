import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PackageHero } from './PackageHero'

// jsdom no tiene WebGL: la Home tiene que quedar completa con la composición estática.
const renderHero = () =>
  render(
    <MemoryRouter>
      <PackageHero />
    </MemoryRouter>,
  )

describe('Home: paquete', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('sin WebGL: composición estática con un único h1, la propuesta y el enlace a la tienda', () => {
    const { container } = renderHero()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Hechas para darte un gustito.')
    expect(screen.getByRole('link', { name: /Ver galletas/ })).toHaveAttribute('href', '/tienda?categoria=clasicas')
    expect(screen.getByRole('link', { name: 'Ver packs' })).toHaveAttribute('href', '/tienda?categoria=packs')
    // Sin animación no hay canvas, ni pin, ni enlace para saltarla.
    expect(container.querySelector('canvas')).toBeNull()
    expect(screen.queryByRole('link', { name: 'Saltar la animación' })).toBeNull()
    // El paquete abierto en SVG, decorativo.
    expect(container.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
  })

  it('con prefers-reduced-motion, también la composición estática', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('reduce'),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }))
    renderHero()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.queryByText('Bajá para abrir el paquete')).toBeNull()
  })
})
