import type { Box } from '../useBox'

export interface AxisLabel { i: number; at: number; text: string }

/** Every k-th label below the plot, so that neighbours never touch and none leaves the picture. */
export function axisLabels(labels: readonly string[], along: (i: number) => number, slot: number, box: Box): AxisLabel[] {
  const longest = 120
  // At most about 200 are measured; that is enough to know how wide this kind of label gets.
  const probe = Math.max(1, Math.floor(labels.length / 200))
  let widest = 0
  for (let i = 0; i < labels.length; i += probe) widest = Math.max(widest, box.textWidth(labels[i]!))
  const every = Math.max(1, Math.ceil((Math.min(widest, longest) + 12) / slot))
  const shown: AxisLabel[] = []
  for (let i = 0; i < labels.length; i += every) shown.push({ i, at: along(i), text: box.fit(labels[i]!, longest) })
  if (shown.length === 1) return shown
  return shown.filter((l) => {
    const half = box.textWidth(l.text) / 2
    return l.at - half >= 0 && l.at + half <= box.width.value
  })
}
