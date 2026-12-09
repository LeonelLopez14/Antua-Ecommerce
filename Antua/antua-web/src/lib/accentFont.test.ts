import { describe, expect, it } from 'vitest'
import { loadAccentFont } from './accentFont'

describe('fuente de acento diferida', () => {
  it('se pide una sola vez y nunca rompe (sin FontFace, como en jsdom, resuelve igual)', async () => {
    const first = loadAccentFont()
    expect(loadAccentFont()).toBe(first)
    await expect(first).resolves.toBeUndefined()
  })
})
