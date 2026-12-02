import { CanvasTexture, SRGBColorSpace } from 'three'
import { LOGO_CHIPS, LOGO_COOKIE_PATH, LOGO_FACE_PATH, LOGO_PALETTES, LOGO_SIZE } from '../../brand/logoGeometry'
import { createRng } from '../cookie/noise'
import type { PackageConfig, PackageTheme } from './packageConfig'

/**
 * Gráfica del frente del paquete, dibujada en un canvas: papel con grano, una etiqueta crema con el
 * logo (la misma geometría que el componente Logo) y la palabra "Antua" en Playfair Display.
 * Sale nítida en cualquier tamaño y no depende de ninguna imagen: el logo se dibuja con Path2D a
 * partir de los mismos paths SVG (dibujar un SVG como imagen puede bloquear la textura en Safari).
 *
 * El canvas tiene la proporción del paquete (las UV del frente lo cubren entero). Se devuelve la
 * textura enseguida y se vuelve a dibujar cuando la fuente termina de cargar.
 */
export function createFrontTexture(config: PackageConfig, theme: PackageTheme, width = 1024): CanvasTexture {
  const height = Math.round((width * config.height) / config.width)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4

  const ctx = canvas.getContext('2d')
  if (!ctx) return texture

  const draw = () => {
    // Papel.
    ctx.fillStyle = theme.paper
    ctx.fillRect(0, 0, width, height)
    // Grano: puntos claros y oscuros muy sutiles (determinista, siempre el mismo papel).
    const rand = createRng(config.seed)
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'
      ctx.fillRect(rand() * width, rand() * height, 2, 2)
    }
    // Etiqueta: rectángulo redondeado en el centro del frente (entre los sellos).
    const lx = width * 0.14
    const lw = width * 0.72
    const ly = height * 0.33
    const lh = height * 0.4
    ctx.fillStyle = theme.label
    ctx.beginPath()
    ctx.roundRect(lx, ly, lw, lh, width * 0.05)
    ctx.fill()
    // Logo arriba y palabra debajo, centrados.
    const markSize = lw * 0.36
    ctx.save()
    ctx.translate(width / 2 - markSize / 2, ly + lh * 0.1)
    ctx.scale(markSize / LOGO_SIZE, markSize / LOGO_SIZE)
    const { edge, face, chips } = LOGO_PALETTES.light
    ctx.fillStyle = edge
    ctx.fill(new Path2D(LOGO_COOKIE_PATH))
    ctx.fillStyle = face
    ctx.fill(new Path2D(LOGO_FACE_PATH))
    ctx.fillStyle = chips
    for (const chip of LOGO_CHIPS) {
      ctx.beginPath()
      ctx.arc(chip.cx, chip.cy, chip.r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
    ctx.fillStyle = theme.ink
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.font = `700 ${Math.round(lw * 0.24)}px "Playfair Display", Georgia, serif`
    ctx.fillText('Antua', width / 2, ly + lh * 0.8)
    ctx.font = `400 ${Math.round(lw * 0.065)}px Lato, system-ui, sans-serif`
    ctx.fillText('Galletas caseras', width / 2, ly + lh * 0.93)
    texture.needsUpdate = true
  }

  draw()
  // La palabra va en Playfair Display: se redibuja cuando la fuente está lista.
  if (typeof document !== 'undefined' && 'fonts' in document) {
    void Promise.all([
      document.fonts.load(`700 64px "Playfair Display"`),
      document.fonts.load(`400 32px Lato`),
    ]).then(draw, () => undefined)
  }
  return texture
}
