import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { deviceJson } from '../src/resolve'
import type { HmiDocument } from '../src/types'

function baseDoc(page: HmiDocument['pages']['index']): HmiDocument {
  return {
    version: 3,
    screen: { w: 1024, h: 600 },
    sample: {},
    colors: {},
    icons: {},
    library: {},
    active: 'index',
    pages: { index: page },
  }
}

describe('deviceJson defaults', () => {
  it('writes split defaults that were omitted', () => {
    const json = deviceJson(baseDoc({
      shapes: [],
      cards: [{
        x: 0, y: 0, w: 200, h: 200,
        items: [{ type: 'split', prop: 'SAFETAKECARE' }],
      }],
    }))
    const item = json.pages.index.cards[0]!.items[0] as Record<string, unknown>
    assert.equal(item.align, 'center')
    assert.equal(item.col, 0)
    assert.equal(item.row, 0)
    assert.equal(item.colspan, 1)
    assert.equal(item.rowspan, 1)
    assert.equal(item.split, ',')
    assert.equal(item.flow, 'column')
    assert.equal(item.text_dir, 'horizontal')
    assert.equal(item.item_h, 73)
    assert.equal(item.gap, 8)
    assert.equal(item.pad, 0)
    assert.equal(item.default_color, '#7C7C7C')
    assert.equal(item.radius, 0)
    assert.equal(item.icon, false)
  })

  it('writes value and card layout defaults that were omitted', () => {
    const json = deviceJson(baseDoc({
      shapes: [],
      cards: [{
        x: 0, y: 0, w: 200, h: 80,
        items: [{ type: 'value', prop: 'PATIENT_NAME' }],
      }],
    }))
    const card = json.pages.index.cards[0] as Record<string, unknown>
    const item = (card.items as Record<string, unknown>[])[0]!
    assert.equal(card.cols, 1)
    assert.equal(card.rows, 1)
    assert.equal(card.gap, 0)
    assert.equal(card.border_w, 0)
    assert.equal(item.rowspan, 1)
    assert.equal(item.bold, 0)
    assert.equal(item.radius, 0)
    assert.equal(item.pad_x, 0)
    assert.equal(item.gap, 0)
  })

  it('writes shape and page defaults that were omitted', () => {
    const json = deviceJson(baseDoc({
      shapes: [
        { type: 'rect', x: 0, y: 0, w: 10, h: 10 },
        { type: 'line', x1: 0, y1: 0, x2: 10, y2: 0 },
        { type: 'image', x: 0, y: 0, w: 10, h: 10, src: 'a.png' },
        { type: 'icon', x: 0, y: 0, w: 10, h: 10, prop: 'TEND_NAME' },
      ],
      cards: [],
    }))
    const page = json.pages.index as Record<string, unknown>
    const shapes = page.shapes as Record<string, unknown>[]
    assert.equal(page.bgOpa, 100)
    assert.equal(shapes[0]!.rotate, 0)
    assert.equal(shapes[0]!.radius, 0)
    assert.equal(shapes[0]!.border_w, 0)
    assert.equal(shapes[1]!.width, 1)
    assert.equal(shapes[2]!.opa, 100)
    assert.equal(shapes[3]!.mode, 'field')
  })
})
