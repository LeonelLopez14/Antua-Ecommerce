import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProductImage } from './ProductImage'

/** Cantidad de formas dentro del SVG: una ilustración real tiene decenas; un círculo liso, una o dos. */
const shapes = (container: HTMLElement) => container.querySelectorAll('svg path, svg circle, svg ellipse').length

describe('ProductImage', () => {
  it('sin foto ni producto, muestra la galleta genérica con chips (no un círculo liso)', () => {
    const { container } = render(<ProductImage url={null} />)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(shapes(container)).toBeGreaterThan(30)
  })

  it('sin foto, la ilustración propia del producto', () => {
    const { container } = render(<ProductImage url={null} illustration={{ slug: 'seed-clasica-chips', tags: ['clasicas'] }} />)
    expect(shapes(container)).toBeGreaterThan(30)
  })

  it('si la foto no carga, pasa a la ilustración', () => {
    const { container } = render(<ProductImage url="/uploads/no-existe.webp" illustration={{ slug: 'seed-clasica-chips', tags: ['clasicas'] }} />)
    fireEvent.error(container.querySelector('img')!)
    expect(container.querySelector('img')).toBeNull()
    expect(shapes(container)).toBeGreaterThan(30)
  })
})
