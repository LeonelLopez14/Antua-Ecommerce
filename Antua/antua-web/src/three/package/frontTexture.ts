import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace } from 'three'
import { LOGO_CHIPS, LOGO_COOKIE_PATH, LOGO_FACE_PATH, LOGO_PALETTES, LOGO_SIZE } from '../../brand/logoGeometry'
import { createRng } from '../cookie/noise'
import { loadAccentFont } from '../../lib/accentFont'
import type { PackageConfig, PackageTheme } from './packageConfig'

/** Fuentes del sticker: tienen que estar cargadas antes de dibujar (si no, sale una de reemplazo). */
export const STICKER_FONTS = ['700 64px "Playfair Display"', '700 64px Caveat'] as const

/**
 * Sticker del frente: el logo (galleta mordida + "Antua") y el eslogan "Galletas caseras" impresos
 * sobre el plástico, SIN caja de fondo. Canvas con canal alfa: todo lo demás es transparente.
 *
 * - Contorno de sticker: un halo crema que sigue la silueta de la galleta y de las letras, con una
 *   sombra suave, para que se lea sobre el plástico y sobre cualquier fondo (configurable en
 *   packageConfig.sticker; los colores vienen del tema).
 * - El logo se dibuja con Path2D desde los mismos paths que el componente Logo (no como imagen: un
 *   SVG dibujado como imagen puede bloquear la textura en Safari).
 * - Nitidez: canvas de 1024 px, mipmaps con filtro trilineal y alfa premultiplicado (sin bordes
 *   oscuros al achicarse). El material que la usa tiene que llevar premultipliedAlpha: true.
 * - Las fuentes (Playfair Display y Caveat) se esperan con document.fonts.load y document.fonts.ready,
 *   y se vuelve a dibujar cuando terminan de cargar.
 */
export function createStickerTexture(config: PackageConfig, theme: PackageTheme, width = 1024): CanvasTexture {
  const height = Math.round((width * config.height) / config.width)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  texture.minFilter = LinearMipmapLinearFilter
  texture.premultiplyAlpha = true

  const ctx = canvas.getContext('2d')
  if (!ctx) return texture

  const { halo, shadowBlur, enabled } = config.sticker
  // El sticker va en el centro del frente, entre los sellos (sobre el cuerpo, debajo del rasgado).
  const markSize = width * 0.3
  const markTop = height * 0.34
  const wordY = markTop + markSize + width * 0.19
  const sloganY = wordY + width * 0.12
  const wordFont = `700 ${Math.round(width * 0.2)}px "Playfair Display", Georgia, serif`
  const sloganFont = `700 ${Math.round(width * 0.1)}px Caveat, "Segoe Print", cursive`

  /** La galleta del logo; `fill` pinta todo de un color (para el halo). */
  const mark = (fill?: string, stroke?: { color: string; width: number }) => {
    ctx.save()
    ctx.translate(width / 2 - markSize / 2, markTop)
    const k = markSize / LOGO_SIZE
    ctx.scale(k, k)
    const outline = new Path2D(LOGO_COOKIE_PATH)
    if (stroke) {
      ctx.lineJoin = 'round'
      ctx.lineWidth = stroke.width / k
      ctx.strokeStyle = stroke.color
      ctx.stroke(outline)
    }
    const { edge, face, chips } = LOGO_PALETTES.light
    ctx.fillStyle = fill ?? edge
    ctx.fill(outline)
    ctx.fillStyle = fill ?? face
    ctx.fill(new Path2D(LOGO_FACE_PATH))
    ctx.fillStyle = fill ?? chips
    for (const chip of LOGO_CHIPS) {
      ctx.beginPath()
      ctx.arc(chip.cx, chip.cy, chip.r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }
  const words = (color: string, stroke?: number) => {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.lineJoin = 'round'
    for (const [text, font, y] of [
      ['Antua', wordFont, wordY],
      ['Galletas caseras', sloganFont, sloganY],
    ] as const) {
      ctx.font = font
      if (stroke) {
        ctx.lineWidth = stroke
        ctx.strokeStyle = color
        ctx.strokeText(text, width / 2, y)
      }
      ctx.fillStyle = color
      ctx.fillText(text, width / 2, y)
    }
  }

  const draw = () => {
    ctx.clearRect(0, 0, width, height)
    if (enabled) {
      // 1. Halo con sombra suave: la silueta engordada en color crema.
      ctx.save()
      ctx.shadowColor = theme.shadow
      ctx.shadowBlur = shadowBlur
      ctx.shadowOffsetY = shadowBlur * 0.3
      mark(theme.halo, { color: theme.halo, width: halo * 2 })
      words(theme.halo, halo * 2)
      ctx.restore()
    }
    // 2. El logo y las palabras, encima del halo.
    mark()
    words(theme.ink)
    texture.needsUpdate = true
  }

  draw()
  if (typeof document !== 'undefined' && 'fonts' in document) {
    // Caveat se registra aparte (lib/accentFont.ts): primero esa promesa, después las dos fuentes.
    void loadAccentFont()
      .then(() => Promise.all(STICKER_FONTS.map((font) => document.fonts.load(font))))
      .then(() => document.fonts.ready)
      .then(draw, () => undefined)
  }
  return texture
}

/**
 * Mapa del plástico, por canal (roughnessMap y alphaMap leen el verde; transmissionMap, el rojo):
 * - sellos de arriba y abajo: menos transmisión, más rugosos y más opacos (plástico fruncido, lechoso);
 * - cuerpo: transparente y liso, con arrugas finas (vetas verticales apenas más rugosas).
 */
export function createPlasticMap(config: PackageConfig, width = 256): CanvasTexture {
  const height = Math.round((width * config.height) / config.width)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const texture = new CanvasTexture(canvas)
  const ctx = canvas.getContext('2d')
  if (!ctx) return texture
  const seal = (config.sealHeight / config.height) * height
  // R = transmisión, G = rugosidad / opacidad. Cuerpo: R alto (transparente), G bajo (liso).
  ctx.fillStyle = 'rgb(255, 46, 0)'
  ctx.fillRect(0, 0, width, height)
  // Arrugas finas: vetas verticales irregulares (deterministas).
  const rand = createRng(config.seed + 7)
  for (let i = 0; i < 40; i++) {
    const x = rand() * width
    ctx.fillStyle = `rgba(245, ${55 + Math.round(rand() * 25)}, 0, ${0.15 + rand() * 0.2})`
    ctx.fillRect(x, seal, 1 + rand() * 2, height - seal * 2)
  }
  // Sellos: film lechoso, no opaco (Fase 20: antes parecían cartón).
  ctx.fillStyle = 'rgb(190, 105, 0)'
  ctx.fillRect(0, 0, width, seal)
  ctx.fillRect(0, height - seal, width, seal)
  texture.needsUpdate = true
  return texture
}

/** Sombra de apoyo: un óvalo difuso (degradado radial) para un plano debajo del paquete. */
export function createContactShadowTexture(size = 128): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const texture = new CanvasTexture(canvas)
  const ctx = canvas.getContext('2d')
  if (!ctx) return texture
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  gradient.addColorStop(0, 'rgba(46, 30, 18, 1)')
  gradient.addColorStop(0.5, 'rgba(46, 30, 18, 0.45)')
  gradient.addColorStop(1, 'rgba(46, 30, 18, 0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)
  texture.needsUpdate = true
  return texture
}
