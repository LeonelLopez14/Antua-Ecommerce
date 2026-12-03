import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { CookieSelector } from './CookieSelector'
import type { CookieChoice } from '../../hooks/useCookieCatalog'

const ITEMS: CookieChoice[] = [
  { slug: 'seed-clasica-chips', name: 'Clásica con chips', summary: 'La de siempre.', fromPrice: 150, tags: ['clasicas'] },
  { slug: 'seed-doble-cacao', name: 'Doble cacao', summary: 'Intensa y vegana.', fromPrice: 170, tags: ['veganas'] },
  { slug: 'seed-avena-pasas', name: 'Avena y pasas', summary: 'Sin TACC.', fromPrice: 190, tags: ['sin-gluten'] },
]

function Harness() {
  const [index, setIndex] = useState(0)
  return (
    <MemoryRouter>
      <CookieSelector items={ITEMS} index={index} onSelect={(i) => setIndex(i)} />
    </MemoryRouter>
  )
}

const plain = (text: string | null | undefined) => text?.replace(/\s/g, ' ')

describe('selector de galletas', () => {
  it('muestra la elegida con su precio y su enlace, y la anuncia', () => {
    render(<Harness />)
    expect(screen.getByTestId('selector-nombre')).toHaveTextContent('Clásica con chips')
    expect(screen.getByRole('link', { name: /Ver esta galleta/ })).toHaveAttribute('href', '/producto/seed-clasica-chips')
    expect(plain(screen.getByText(/Galleta 1 de 3/).textContent)).toBe('Clásica con chips, desde $ 150. Galleta 1 de 3.')
    expect(screen.getByText(/Galleta 1 de 3/)).toHaveAttribute('aria-live', 'polite')
  })

  it('siguiente y anterior cambian nombre, precio, enlace y anuncio (y dan la vuelta)', () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Galleta siguiente' }))
    expect(screen.getByTestId('selector-nombre')).toHaveTextContent('Doble cacao')
    expect(screen.getByRole('link', { name: /Ver esta galleta/ })).toHaveAttribute('href', '/producto/seed-doble-cacao')
    expect(plain(screen.getByText(/Galleta 2 de 3/).textContent)).toContain('desde $ 170')
    fireEvent.click(screen.getByRole('button', { name: 'Galleta anterior' }))
    fireEvent.click(screen.getByRole('button', { name: 'Galleta anterior' }))
    expect(screen.getByTestId('selector-nombre')).toHaveTextContent('Avena y pasas')
  })

  it('las miniaturas son un radiogroup: una sola en el orden de tabulación y flechas para moverse', () => {
    render(<Harness />)
    const radios = screen.getAllByRole('radio')
    expect(screen.getByRole('radiogroup', { name: 'Galletas' })).toBeInTheDocument()
    expect(radios.map((r) => r.getAttribute('tabindex'))).toEqual(['0', '-1', '-1'])
    expect(radios[0]).toHaveAttribute('aria-checked', 'true')
    radios[0]!.focus()
    fireEvent.keyDown(radios[0]!, { key: 'ArrowRight' })
    expect(screen.getByTestId('selector-nombre')).toHaveTextContent('Doble cacao')
    expect(screen.getAllByRole('radio')[1]).toHaveFocus()
    fireEvent.keyDown(screen.getAllByRole('radio')[1]!, { key: 'End' })
    expect(screen.getByTestId('selector-nombre')).toHaveTextContent('Avena y pasas')
    fireEvent.keyDown(screen.getAllByRole('radio')[2]!, { key: 'Home' })
    expect(screen.getByTestId('selector-nombre')).toHaveTextContent('Clásica con chips')
    // Elegir con un clic en una miniatura.
    fireEvent.click(screen.getByRole('radio', { name: 'Avena y pasas' }))
    expect(screen.getByRole('radio', { name: 'Avena y pasas' })).toHaveAttribute('aria-checked', 'true')
  })

  it('sin galletas no muestra nada', () => {
    const { container } = render(
      <MemoryRouter>
        <CookieSelector items={[]} index={0} onSelect={() => undefined} />
      </MemoryRouter>,
    )
    expect(container).toBeEmptyDOMElement()
  })
})
