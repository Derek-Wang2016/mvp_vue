import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { deviceJson } from '../src/resolve'
import type { HmiDocument, HmiItem } from '../src/types'

function docWith(item: HmiItem): HmiDocument {
  return {
    version: 3,
    screen: { w: 1024, h: 600 },
    sample: {},
    colors: {},
    icons: {},
    library: {},
    active: 'index',
    pages: {
      index: {
        shapes: [],
        cards: [{ x: 0, y: 0, w: 200, h: 200, items: [item] }],
      },
    },
  }
}

function exportedItem(item: HmiItem): Record<string, unknown> {
  const json = deviceJson(docWith(item))
  return json.pages.index.cards[0]!.items[0] as Record<string, unknown>
}

describe('deviceJson align', () => {
  it('writes align center for a split item that omitted align', () => {
    const item = exportedItem({
      type: 'split',
      prop: 'SAFETAKECARE',
      split: ',',
      font: '33',
      color: '#FFFFFF',
      item_h: 73,
      gap: 8,
      default_color: '#7C7C7C',
    })
    assert.equal(item.align, 'center')
  })

  it('keeps an explicit split align', () => {
    const item = exportedItem({
      type: 'split',
      prop: 'SAFETAKECARE',
      align: 'start',
    })
    assert.equal(item.align, 'start')
  })

  it('writes align center for label and value when align is omitted', () => {
    assert.equal(exportedItem({ type: 'label', text: '文字' }).align, 'center')
    assert.equal(exportedItem({ type: 'value', prop: 'PATIENT_NAME' }).align, 'center')
  })
})
