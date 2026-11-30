import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { Logo } from './Logo'
import { LOGO_COOKIE_PATH, LOGO_FACE_PATH, logoMarkSvg, LOGO_PALETTES } from '../../brand/logoGeometry'

const inRouter = (ui: React.ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>)

describe('Logo', () => {
  it('enlaza a la Home con el nombre accesible "Antua, ir al inicio" y la palabra visible', () => {
    inRouter(<Logo />)
    const link = screen.getByRole('link', { name: 'Antua, ir al inicio' })
    expect(link).toHaveAttribute('href', '/')
    expect(link).toHaveAttribute('translate', 'no')
    expect(link).toHaveTextContent('Antua')
    // La galleta es decorativa: no suma un segundo nombre.
    expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('variantes: mark solo la galleta, mono en un color, y sin enlace como imagen', () => {
    const { container, rerender } = inRouter(<Logo variant="mark" link={false} />)
    expect(screen.getByRole('img', { name: 'Antua' })).toBeInTheDocument()
    expect(container).not.toHaveTextContent('Antua')

    rerender(
      <MemoryRouter>
        <Logo variant="mono" />
      </MemoryRouter>,
    )
    const mono = container.querySelector('svg path')
    expect(mono).toHaveAttribute('fill', 'currentColor')
    expect(mono).toHaveAttribute('fill-rule', 'evenodd')

    rerender(
      <MemoryRouter>
        <Logo link={false} />
      </MemoryRouter>,
    )
    expect(screen.queryByRole('link')).toBeNull()
    expect(container).toHaveTextContent('Antua')
  })

  it('la geometría es una galleta mordida válida (el SVG estático y el componente comparten el dibujo)', () => {
    for (const path of [LOGO_COOKIE_PATH, LOGO_FACE_PATH]) {
      // Arco largo del cuerpo y arco de la mordida, cerrado, sin NaN.
      expect(path).toMatch(/^M[\d.]+ [\d.]+A[\d.]+ [\d.]+ 0 1 0 [\d.]+ [\d.]+A[\d.]+ [\d.]+ 0 0 1 [\d.]+ [\d.]+Z$/)
    }
    const svg = logoMarkSvg(LOGO_PALETTES.light, { title: 'Antua' })
    expect(svg).toContain(LOGO_COOKIE_PATH)
    expect(svg).not.toMatch(/<script|href=|on[a-z]+=/i)
  })
})
