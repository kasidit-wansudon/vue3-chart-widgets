import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'

let pencil: CanvasRenderingContext2D | null | undefined

/** Width of the drawing in pixels, and a ruler for text in the font the page really uses. */
export function useBox() {
  const element = shallowRef<HTMLElement | null>(null)
  // Until the page has measured, and on a server, a common width keeps the first picture close.
  const width = ref(600)
  const font = ref('')
  let observer: ResizeObserver | undefined

  onMounted(() => {
    const el = element.value!
    const measure = () => {
      font.value = `12px ${getComputedStyle(el).fontFamily || 'sans-serif'}`
      // A chart in a closed tab is 0 wide. Keep the old width instead of drawing nonsense.
      if (el.clientWidth > 0) width.value = el.clientWidth
    }
    measure()
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure)
      observer.observe(el)
    }
    // A web font arrives after the first picture and has other widths. The changed string (the space means
    // nothing in CSS) makes everything that has measured text do it again.
    void document.fonts?.ready.then(() => {
      if (observer) font.value += ' '
    })
  })
  onBeforeUnmount(() => {
    observer?.disconnect()
    observer = undefined
  })

  function textWidth(text: string): number {
    if (font.value && pencil === undefined) pencil = document.createElement('canvas').getContext('2d')
    if (!font.value || !pencil) return text.length * 6.6
    pencil.font = font.value
    return pencil.measureText(text).width
  }

  /** Shortens with an ellipsis. Cuts between whole characters, so a Thai vowel or an emoji stays in one piece. */
  function fit(text: string, space: number): string {
    if (textWidth(text) <= space) return text
    const letters = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map((s) => s.segment)
    while (letters.length > 1 && textWidth(`${letters.join('')}…`) > space) letters.pop()
    return `${letters.join('').trimEnd()}…`
  }

  return { element, width, textWidth, fit }
}

export type Box = ReturnType<typeof useBox>
