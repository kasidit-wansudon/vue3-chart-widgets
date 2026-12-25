import { onScopeDispose, shallowRef, watch, type ShallowRef } from 'vue'

/** One position of the drawing (a height, an angle), as a part of the plot between 0 and 1. */
export type Positions = Map<string, number>

/**
 * Moves the drawing from where it is now to where the data wants it.
 *
 * It moves positions, not values. The axis changes at once, so an old value on a new axis could lie
 * far outside the plot; an old position never does. New data during a move starts from the picture on
 * screen, without a jump. What was not there before has no old position; the chart draws it at its place.
 */
export function useTween(target: () => Positions, ms = 350): Readonly<ShallowRef<Positions>> {
  const shown = shallowRef(target())
  let frame = 0

  const skip = (size: number) =>
    size > 2000 ||
    typeof requestAnimationFrame === 'undefined' ||
    document.hidden ||
    matchMedia('(prefers-reduced-motion: reduce)').matches

  watch(target, (to) => {
    if (typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(frame)
    const from = shown.value
    if (skip(to.size)) {
      shown.value = to
      return
    }
    const blend = (part: number): Positions => {
      const now: Positions = new Map()
      for (const [key, end] of to) {
        const start = from.get(key) ?? end
        now.set(key, start + (end - start) * part)
      }
      return now
    }
    let began: number | undefined
    const move = (time: number) => {
      began ??= time
      const part = Math.min(1, (time - began) / ms)
      shown.value = part === 1 ? to : blend(1 - (1 - part) ** 3)
      if (part < 1) frame = requestAnimationFrame(move)
    }
    frame = requestAnimationFrame(move)
  })

  onScopeDispose(() => typeof cancelAnimationFrame !== 'undefined' && cancelAnimationFrame(frame))
  return shown
}
