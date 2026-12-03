import { useEffect, useState, type RefObject } from 'react'

/**
 * true mientras el elemento intersecta el viewport. Se actualiza solo al entrar o salir.
 * `initial`: el valor antes de la primera medición (true por defecto: no frena nada que ya se vea;
 * false para diferir algo hasta que se acerque). Sin IntersectionObserver (navegadores viejos,
 * jsdom), el elemento se considera visible: nada queda sin mostrarse.
 */
export function useInView<T extends Element>(ref: RefObject<T | null>, rootMargin = '0px', initial = true): boolean {
  const [inView, setInView] = useState(() => (typeof IntersectionObserver === 'undefined' ? true : initial))

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) setInView(entry.isIntersecting)
      },
      { rootMargin },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref, rootMargin])

  return inView
}
