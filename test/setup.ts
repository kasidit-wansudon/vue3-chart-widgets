// jsdom has no layout and no canvas. The charts then assume 600 pixels and count letters instead of measuring.
HTMLCanvasElement.prototype.getContext = (() => null) as never
let reduced = true
window.matchMedia = ((query: string) => ({ matches: reduced && query.includes('reduce') })) as never
export const allowMotion = (on: boolean) => void (reduced = !on)
