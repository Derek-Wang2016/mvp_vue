import { cardKey, shapeKey } from './geometry'
import type { HmiCard, HmiPage, HmiShape } from './types'

export type LayerOp = 'up' | 'down' | 'front' | 'back'

interface LayerNode {
  key: string
  z: number
  locked: boolean
  setZ: (z: number) => void
}

function finiteZ(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** 旧工程没有 z 时：形状按下标在下，卡片接在全部形状之上。 */
export function ensurePageLayers(page: HmiPage) {
  const nodes = collect(page)
  if (nodes.length === 0) return
  const missing = nodes.some((node) => finiteZ(readZ(page, node.key)) == null)
  if (missing) {
    const none = nodes.every((node) => finiteZ(readZ(page, node.key)) == null)
    if (none) {
      nodes.forEach((node, index) => node.setZ(index))
    } else {
      let max = Math.max(-1, ...nodes.map((node) => finiteZ(readZ(page, node.key)) ?? -1))
      for (const node of nodes) {
        if (finiteZ(readZ(page, node.key)) == null) {
          max += 1
          node.setZ(max)
        }
      }
    }
  }
  compactPageLayers(page)
}

export function nextLayerZ(page: HmiPage): number {
  ensurePageLayers(page)
  const zs = collect(page).map((node) => finiteZ(readZ(page, node.key)) ?? 0)
  return zs.length ? Math.max(...zs) + 1 : 0
}

export function layerZ(node: { z?: number }, fallback: number): number {
  return (finiteZ(node.z) ?? fallback) + 1
}

export function paintFallbackZ(page: HmiPage, kind: 'shape' | 'card', index: number): number {
  return kind === 'shape' ? index : page.shapes.length + index
}

export function canMoveLayer(page: HmiPage, key: string, op: LayerOp): boolean {
  const nodes = sorted(page)
  const index = nodes.findIndex((node) => node.key === key)
  if (index < 0 || nodes[index]?.locked) return false
  if (op === 'up' || op === 'front') return index < nodes.length - 1
  return index > 0
}

export function moveLayer(page: HmiPage, key: string, op: LayerOp): boolean {
  ensurePageLayers(page)
  const nodes = sorted(page)
  const index = nodes.findIndex((node) => node.key === key)
  const current = nodes[index]
  if (!current || current.locked) return false
  if (op === 'up') {
    if (index >= nodes.length - 1) return false
    swapZ(current, nodes[index + 1]!)
  } else if (op === 'down') {
    if (index <= 0) return false
    swapZ(current, nodes[index - 1]!)
  } else if (op === 'front') {
    if (index >= nodes.length - 1) return false
    current.setZ((nodes[nodes.length - 1]?.z ?? 0) + 1)
  } else {
    if (index <= 0) return false
    current.setZ((nodes[0]?.z ?? 0) - 1)
  }
  compactPageLayers(page)
  return true
}

function compactPageLayers(page: HmiPage) {
  sorted(page).forEach((node, index) => node.setZ(index))
}

function collect(page: HmiPage): LayerNode[] {
  return [
    ...page.shapes.map((shape, index) => shapeNode(shape, index)),
    ...page.cards.map((card, index) => cardNode(card, index, page.shapes.length + index)),
  ]
}

function sorted(page: HmiPage): LayerNode[] {
  return collect(page).sort((a, b) => a.z - b.z || a.key.localeCompare(b.key, undefined, { numeric: true }))
}

function shapeNode(shape: HmiShape, index: number): LayerNode {
  return {
    key: shapeKey(index),
    z: finiteZ(shape.z) ?? index,
    locked: !!shape.locked,
    setZ: (z) => { shape.z = z },
  }
}

function cardNode(card: HmiCard, index: number, fallback: number): LayerNode {
  return {
    key: cardKey(index),
    z: finiteZ(card.z) ?? fallback,
    locked: !!card.locked,
    setZ: (z) => { card.z = z },
  }
}

function readZ(page: HmiPage, key: string): number | undefined {
  if (key.startsWith('s:')) return page.shapes[Number(key.slice(2))]?.z
  if (key.startsWith('c:')) return page.cards[Number(key.slice(2))]?.z
  return undefined
}

function swapZ(a: LayerNode, b: LayerNode) {
  const z = a.z
  a.setZ(b.z)
  b.setZ(z)
  a.z = b.z
  b.z = z
}
