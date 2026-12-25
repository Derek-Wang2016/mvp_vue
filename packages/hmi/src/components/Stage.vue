<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { currentPage, LIMITS, type CornerRadiusFields, type HmiBlock, type HmiButton, type HmiDocument, type HmiIconShape, type HmiImage, type HmiItem, type HmiShape, type Selection } from '../types'
import { cardKey, shapeKey } from '../geometry'
import { layerZ, paintFallbackZ } from '../layer'
import { paintSvg, resolveIcon } from '../icons/lvglSvg'
import { lvglSymbolName } from '../icons/lvglSymbols'
import { applyMask, applyReplace, fontPx, formatClock, formatCornerRadiusCss, hasCornerRadius, lookupColor, paintColor, qrSide, resolveCornerRadii, sampleValue, SPLIT_ICON_GAP, splitIconOn, splitIconPos, splitIconSize, splitTextDir, textAlign, trackSizes } from '../resolve'
import { getApiBase } from '../config'
import QrPreview from './QrPreview.vue'

const props = defineProps<{
  doc: HmiDocument
  selection: Selection | null
  selectedKeys: string[]
  drag: { dx: number; dy: number } | null
  showPosition: boolean
}>()
const page = computed(() => currentPage(props.doc))
const emit = defineEmits<{
  select: [selection: Selection | null]
  targetDown: [event: PointerEvent, key: string]
  targetMenu: [event: MouseEvent, key: string]
}>()

const tick = ref(0)
let timer = 0
onMounted(() => { timer = window.setInterval(() => { tick.value += 1 }, 1000) })
onBeforeUnmount(() => window.clearInterval(timer))

const now = computed(() => props.doc.sample && tick.value)

function selectedShape(index: number) {
  return props.selectedKeys.includes(shapeKey(index))
}
function shapeLayer(index: number) {
  const shape = page.value.shapes[index]
  return layerZ(shape ?? {}, paintFallbackZ(page.value, 'shape', index))
}
function cardLayer(index: number) {
  const card = page.value.cards[index]
  return layerZ(card ?? {}, paintFallbackZ(page.value, 'card', index))
}
function selectedCard(index: number) {
  return props.selectedKeys.includes(cardKey(index)) || (props.selection?.kind === 'item' && props.selection.card === index)
}
function symbolSize(shape: HmiButton): number {
  if (shape.icon_size != null && shape.icon_size > 0) return shape.icon_size
  if (shape.font) return fontPx(shape.font)
  return Math.min(48, Math.max(8, shape.h - 16))
}

/** 图标颜色：优先 icon_color，其次跟随文字 color。 */
function buttonIconColor(shape: HmiButton): string {
  return paintColor(shape.icon_color, props.doc) || paintColor(shape.color, props.doc, '#FFFFFF')
}

function buttonIcon(shape: HmiButton): string {
  const svg = resolveIcon(shape.icon, props.doc.library)
  if (!svg) return ''
  return paintSvg(svg, buttonIconColor(shape))
}

function shapeIcon(shape: HmiIconShape): string {
  if (shape.mode === 'static') {
    const svg = resolveIcon(shape.icon, props.doc.library)
    if (!svg) return ''
    return paintSvg(svg, paintColor(shape.color, props.doc, '#FFFFFF'))
  }
  const text = valueText(shape.prop)
  const svg = resolveIcon(props.doc.icons?.[text], props.doc.library)
  if (!svg) return ''
  return paintSvg(svg, lookupColor(props.doc.colors, text))
}

function selectedItem(card: number, index: number) {
  return props.selection?.kind === 'item' && props.selection.card === card && props.selection.index === index
}

function boxStyle(node: { x: number; y: number; w: number; h: number; bg?: string; radius?: number; border_w?: number; border_color?: string; shadow?: { width?: number; color?: string; ofs_x?: number; ofs_y?: number } } & CornerRadiusFields, circle = false) {
  const shadow = node.shadow
  const style: Record<string, string> = {
    position: 'absolute',
    left: `${node.x}px`,
    top: `${node.y}px`,
    width: `${node.w}px`,
    height: `${node.h}px`,
    background: paintColor(node.bg, props.doc) || 'transparent',
    borderRadius: circle ? '50%' : formatCornerRadiusCss(resolveCornerRadii(node)),
    boxSizing: 'border-box',
  }
  if (!circle && hasCornerRadius(node)) style.overflow = 'hidden'
  const border = paintColor(node.border_color, props.doc)
  if ((node.border_w ?? 0) > 0 && border) style.border = `${node.border_w}px solid ${border}`
  const shadowColor = paintColor(shadow?.color, props.doc, '#000')
  if ((shadow?.width ?? 0) > 0) style.boxShadow = `${shadow?.ofs_x ?? 0}px ${shadow?.ofs_y ?? 0}px ${shadow?.width}px ${shadowColor}`
  return style
}

function dragTransform(key: string, locked = false): string {
  if (locked || !props.drag || !props.selectedKeys.includes(key)) return ''
  return `translate(${props.drag.dx}px, ${props.drag.dy}px)`
}

function lineStyle(shape: { x1: number; y1: number; x2: number; y2: number; width?: number; color?: string; locked?: boolean }, key: string) {
  const dx = shape.x2 - shape.x1
  const dy = shape.y2 - shape.y1
  const length = Math.hypot(dx, dy) || 1
  const angle = Math.atan2(dy, dx) * 180 / Math.PI
  const translate = dragTransform(key, !!shape.locked)
  return {
    position: 'absolute' as const,
    left: `${shape.x1}px`,
    top: `${shape.y1}px`,
    width: `${length}px`,
    height: `${shape.width ?? 1}px`,
    background: paintColor(shape.color, props.doc, '#000'),
    transformOrigin: '0 50%',
    transform: `${translate} rotate(${angle}deg)`.trim(),
  }
}

function gridStyle(card: { w: number; h: number; cols?: number; rows?: number; gap?: number; col_w?: number[]; row_h?: number[] }) {
  const cols = Math.min(LIMITS.cols, Math.max(1, card.cols ?? (card.col_w?.length || 1)))
  const rows = Math.min(LIMITS.tracks, Math.max(1, card.rows ?? (card.row_h?.length || 1)))
  const gap = card.gap ?? 0
  return {
    display: 'grid',
    width: '100%',
    height: '100%',
    gap: `${gap}px`,
    gridTemplateColumns: trackSizes(card.w, cols, gap, card.col_w).map((n) => `${n}px`).join(' '),
    gridTemplateRows: trackSizes(card.h, rows, gap, card.row_h).map((n) => `${n}px`).join(' '),
  }
}

function cellStyle(item: { col?: number; row?: number; colspan?: number; rowspan?: number; align?: 'start' | 'center' | 'end'; pad_x?: number }): Record<string, string | number> {
  return {
    gridColumn: `${(item.col ?? 0) + 1} / span ${item.colspan ?? 1}`,
    gridRow: `${(item.row ?? 0) + 1} / span ${item.rowspan ?? 1}`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: item.align === 'start' ? 'flex-start' : item.align === 'end' ? 'flex-end' : 'center',
    paddingLeft: `${item.pad_x ?? 0}px`,
    minWidth: '0',
    overflow: 'hidden',
    outline: 'none',
  }
}

/** 格子底纹。只有配了 bg 才画，未配置时保持透明，露出卡片底色。 */
function cellBoxStyle(item: HmiItem): Record<string, string | number> {
  const style: Record<string, string | number> = {}
  const bg = paintColor(item.bg, props.doc)
  if (bg) style.background = bg
  // split 的 radius 作用在内部每一块上，外层再加会重复
  if (item.type !== 'split' && (item.radius ?? 0) > 0) style.borderRadius = `${item.radius}px`
  return style
}

function fontStyle(item: { font?: string; bold?: number; color?: string; align?: 'start' | 'center' | 'end' }) {
  return {
    fontSize: `${fontPx(item.font)}px`,
    fontWeight: item.bold === 1 ? '700' : '400',
    color: paintColor(item.color, props.doc, '#222'),
    textAlign: textAlign(item.align),
    lineHeight: '1.15',
    width: '100%',
  }
}

function shapeRotation(shape: HmiShape): number | undefined {
  return shape.type === 'rect' || shape.type === 'circle' ? shape.rotate : undefined
}

function dragStyle(key: string, locked = false, rotation?: number): Record<string, string> {
  const transforms: string[] = []
  const translate = dragTransform(key, locked)
  if (translate) transforms.push(translate)
  if (rotation) transforms.push(`rotate(${rotation}deg)`)
  return transforms.length ? { transform: transforms.join(' ') } : {}
}
function onTarget(event: PointerEvent, key: string) {
  if (event.button !== 0) return
  event.preventDefault()
  event.stopPropagation()
  emit('targetDown', event, key)
}
function onItem(event: PointerEvent, cardIndex: number, itemIndex: number) {
  if (event.button !== 0) return
  event.stopPropagation()
  const startX = event.clientX
  const startY = event.clientY
  emit('targetDown', event, cardKey(cardIndex))
  const up = (ev: PointerEvent) => {
    window.removeEventListener('pointerup', up)
    if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 4 && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
      emit('select', { kind: 'item', card: cardIndex, index: itemIndex })
    }
  }
  window.addEventListener('pointerup', up)
}

function onMenu(event: MouseEvent, key: string) {
  event.preventDefault()
  event.stopPropagation()
  emit('targetMenu', event, key)
}

function linkShowsLast(text: string | undefined): boolean {
  const raw = text?.trim()
  if (!raw) return false
  try {
    const parsed = JSON.parse(raw) as { show_last_comm?: unknown }
    return parsed?.show_last_comm === true
  } catch {
    return false
  }
}

/** 估算文本的等宽字符数（宽字符按 1，ASCII 按 0.62），用于功能块预览自适应字号。 */
function textUnits(text: string): number {
  let units = 0
  for (const ch of text) units += ch.charCodeAt(0) > 0x7f ? 1 : 0.62
  return Math.max(1, units)
}

/**
 * 功能块预览占位标签字号：不跟随设备端配置字号 shape.font，
 * 仅按当前矩形尺寸与文本长度自适应缩放，确保在允许自动换行时也不超出矩形范围。
 */
function blockPreviewFontPx(shape: HmiBlock): number {
  const padX = shape.w < 24 ? 1 : 4
  const padY = shape.h < 20 ? 1 : 2
  const innerW = Math.max(4, shape.w - padX * 2)
  const innerH = Math.max(4, shape.h - padY * 2)
  const title = (shape.key ?? '').trim() || '功能块'
  const hasSub = title.toUpperCase() === 'LINK' && linkShowsLast(shape.params)
  const titleUnits = textUnits(title)
  const subUnits = hasSub ? textUnits('上次通信 14:32') : 0
  const maxFs = Math.min(20, Math.max(6, Math.floor(innerH * 0.65)))
  const minFs = Math.min(8, Math.max(6, Math.floor(innerH * 0.65)))

  for (let fs = maxFs; fs >= minFs; fs -= 1) {
    const charsPerLine = Math.max(1, Math.floor(innerW / fs))
    const titleLines = Math.max(1, Math.ceil(titleUnits / charsPerLine))
    let totalH = titleLines * fs * 1.2
    if (hasSub) {
      const subFs = Math.max(6, fs * 0.72)
      const subCharsPerLine = Math.max(1, Math.floor(innerW / subFs))
      const subLines = Math.max(1, Math.ceil(subUnits / subCharsPerLine))
      totalH += 2 + subLines * subFs * 1.2
    }
    if (totalH <= innerH && fs <= innerW) return fs
  }
  return minFs
}

function imageMaskStyle(shape: HmiImage): Record<string, string> {
  const color = paintColor(shape.color, props.doc)
  if (!color) return {}
  const url = `url("${imageSrc(shape).replace(/"/g, '%22')}")`
  return {
    backgroundColor: color,
    WebkitMaskImage: url,
    maskImage: url,
    WebkitMaskSize: '100% 100%',
    maskSize: '100% 100%',
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
    WebkitMaskPosition: 'center',
    maskPosition: 'center',
  }
}
function imageOpacity(shape: HmiImage): number {
  const opa = shape.opa
  if (opa == null || !Number.isFinite(opa)) return 1
  return Math.max(0, Math.min(100, opa)) / 100
}
function mediaUrl(path: string | undefined) {
  const url = path?.trim()
  if (!url) return ''
  if (url.startsWith('/')) return `${getApiBase()}${url}`
  return url
}

/** 网页预览优先用 url。src / 图片路径留给设备端下载到本地。 */
function previewSrc(local: string | undefined, remote: string | undefined) {
  return mediaUrl(remote) || mediaUrl(local)
}

function imageSrc(shape: HmiImage) {
  return previewSrc(shape.src, shape.url)
}

function pageBgSrc() {
  return previewSrc(page.value.bgImage, page.value.bgUrl)
}

function valueText(prop: string | undefined, format?: string) {
  void now.value
  if (prop === 'CLOCK') return formatClock(new Date(), format)
  return String(sampleValue(props.doc, prop) ?? '')
}

/**
 * 数值卡里最终显示的文字：先按配置做字符替换，再套遮罩。
 * 顺序固定为「替换 → 遮罩」，设备端 LVGL 重绘需保持一致。
 */
function maskedValue(item: HmiItem) {
  const raw = valueText(item.prop, item.format)
  if (item.type !== 'value') return raw
  return applyMask(applyReplace(raw, item.replace), item.mask, item.mask_at, item.mask_n)
}

/**
 * 拆分块的每一块文字。先按分隔符切开，再对每块做字符替换，
 * 否则把分隔符本身替换掉会导致切不开。
 */
function splitParts(item: HmiItem): string[] {
  const sep = item.split?.[0] || ','
  return valueText(item.prop)
    .split(sep)
    .map((part) => applyReplace(part.trim(), item.replace))
    .filter(Boolean)
}

function splitIsRow(item: HmiItem): boolean {
  return item.flow === 'row'
}

function splitVertical(item: HmiItem): boolean {
  return splitTextDir(item) === 'vertical'
}

/** 横向且水平文字：块宽至少为 min_w，文字更宽则撑开，超出格子后换行。 */
function splitWrap(item: HmiItem): boolean {
  return splitIsRow(item) && !splitVertical(item)
}

function splitBoxClass(item: HmiItem): string {
  if (splitWrap(item)) return 'flex-row flex-wrap content-start'
  if (splitIsRow(item)) return 'flex-row items-stretch'
  return 'flex-col'
}

function splitPartIcon(item: HmiItem, part: string): string {
  if (!splitIconOn(item)) return ''
  const svg = resolveIcon(props.doc.icons?.[part], props.doc.library)
  if (!svg) return ''
  const color = paintColor(item.icon_color, props.doc) || paintColor(item.color, props.doc, '#FFFFFF')
  return paintSvg(svg, color)
}

/** 打开图标后，按文字方向和 start/end 排列图标与文字。 */
function splitChipIconLayout(item: HmiItem): Record<string, string> {
  if (!splitIconOn(item)) return {}
  const end = splitIconPos(item) === 'end'
  if (splitVertical(item)) {
    return { flexDirection: end ? 'column-reverse' : 'column', gap: `${SPLIT_ICON_GAP}px` }
  }
  return { flexDirection: end ? 'row-reverse' : 'row', gap: `${SPLIT_ICON_GAP}px` }
}

function splitChipStyle(item: HmiItem): Record<string, string> {
  const size = `${item.item_h ?? 73}px`
  const pad = `${item.pad ?? 0}px`
  if (splitWrap(item)) {
    return {
      width: 'max-content',
      minWidth: `min(${item.min_w ?? 73}px, 100%)`,
      maxWidth: '100%',
      height: size,
      flex: 'none',
      paddingLeft: pad,
      paddingRight: pad,
      whiteSpace: 'nowrap',
    }
  }
  if (splitIsRow(item)) {
    return {
      flexDirection: 'column',
      width: size,
      maxWidth: size,
      height: '100%',
      flex: 'none',
      paddingTop: pad,
      paddingBottom: pad,
    }
  }
  if (splitVertical(item)) {
    return {
      height: size,
      width: '100%',
      paddingTop: pad,
      paddingBottom: pad,
    }
  }
  return {
    height: size,
    width: '100%',
    paddingLeft: pad,
    paddingRight: pad,
  }
}
</script>

<template>
  <div class="relative" :style="{ width: doc.screen.w + 'px', height: doc.screen.h + 'px' }">
    <div
      class="pointer-events-none absolute inset-0"
      :style="{ background: page.bg || '#0b1220', opacity: Math.max(0, Math.min(100, page.bgOpa ?? 100)) / 100 }"
    />
    <img
      v-if="pageBgSrc()"
      :src="pageBgSrc()"
      alt=""
      draggable="false"
      class="pointer-events-none absolute inset-0 h-full w-full object-fill"
      :style="{ opacity: Math.max(0, Math.min(100, page.bgOpa ?? 100)) / 100 }"
    />
    <template v-for="(shape, index) in page.shapes" :key="'s' + index">
      <div
        v-if="shape.type === 'line'"
        data-node
        :style="{ ...lineStyle(shape, shapeKey(index)), zIndex: shapeLayer(index), outline: selectedShape(index) ? '1px solid #38bdf8' : 'none', cursor: shape.locked ? 'default' : 'grab' }"
        @pointerdown="onTarget($event, shapeKey(index))"
        @contextmenu="onMenu($event, shapeKey(index))"
      />
      <img
        v-else-if="shape.type === 'image' && !paintColor(shape.color, doc)"
        :src="imageSrc(shape)"
        draggable="false"
        @dragstart.prevent
        alt=""
        data-node
        :style="{ ...boxStyle(shape), zIndex: shapeLayer(index), objectFit: 'fill', opacity: imageOpacity(shape), ...dragStyle(shapeKey(index), !!shape.locked), outline: selectedShape(index) ? '2px solid #38bdf8' : 'none', cursor: shape.locked ? 'default' : 'grab' }"
        @pointerdown="onTarget($event, shapeKey(index))"
        @contextmenu="onMenu($event, shapeKey(index))"
      />
      <div
        v-else-if="shape.type === 'image'"
        data-node
        :style="{ ...boxStyle(shape), zIndex: shapeLayer(index), ...imageMaskStyle(shape), opacity: imageOpacity(shape), ...dragStyle(shapeKey(index), !!shape.locked), outline: selectedShape(index) ? '2px solid #38bdf8' : 'none', cursor: shape.locked ? 'default' : 'grab' }"
        @pointerdown="onTarget($event, shapeKey(index))"
        @contextmenu="onMenu($event, shapeKey(index))"
      />
      <div
        v-else-if="shape.type === 'block'"
        data-node
        class="flex flex-col items-center justify-center overflow-hidden text-center leading-tight"
        :style="{ ...boxStyle(shape), zIndex: shapeLayer(index), padding: shape.w < 24 || shape.h < 20 ? '1px' : '2px 4px', color: paintColor(shape.color, doc, '#222222'), fontSize: blockPreviewFontPx(shape) + 'px', ...dragStyle(shapeKey(index), !!shape.locked), outline: selectedShape(index) ? '2px solid #38bdf8' : 'none', cursor: shape.locked ? 'default' : 'grab' }"
        @pointerdown="onTarget($event, shapeKey(index))"
        @contextmenu="onMenu($event, shapeKey(index))"
      >
        <span class="max-w-full break-all font-semibold">{{ shape.key || '功能块' }}</span>
        <span v-if="(shape.key ?? '').trim().toUpperCase() === 'LINK' && linkShowsLast(shape.params)" class="mt-0.5 max-w-full break-all text-[0.72em] opacity-80">上次通信 14:32</span>
      </div>
      <div
        v-else-if="shape.type === 'button'"
        data-node
        class="flex items-center justify-center gap-1 px-2"
        :class="shape.icon_pos === 'right' ? 'flex-row-reverse' : shape.icon_pos === 'top' ? 'flex-col' : shape.icon_pos === 'bottom' ? 'flex-col-reverse' : 'flex-row'"
        :style="{ ...boxStyle(shape), zIndex: shapeLayer(index), color: paintColor(shape.color, doc, '#FFFFFF'), fontSize: fontPx(shape.font) + 'px', ...dragStyle(shapeKey(index), !!shape.locked), outline: selectedShape(index) ? '2px solid #38bdf8' : 'none', cursor: shape.locked ? 'default' : 'grab' }"
        @pointerdown="onTarget($event, shapeKey(index))"
        @contextmenu="onMenu($event, shapeKey(index))"
      >
        <span class="flex shrink-0 items-center justify-center gap-1">
          <span
            v-if="lvglSymbolName(shape.symbol)"
            class="flex items-center justify-center overflow-hidden font-semibold leading-none"
            :style="{ width: symbolSize(shape) + 'px', height: symbolSize(shape) + 'px', fontSize: Math.max(8, symbolSize(shape) * 0.32) + 'px', color: buttonIconColor(shape) }"
          >{{ lvglSymbolName(shape.symbol) }}</span>
          <span
            v-if="buttonIcon(shape)"
            class="[&>svg]:h-full [&>svg]:w-full"
            :style="{ width: symbolSize(shape) + 'px', height: symbolSize(shape) + 'px' }"
            v-html="buttonIcon(shape)"
          />
        </span>
        <span class="truncate">{{ shape.text }}</span>
      </div>
      <div
        v-else-if="shape.type === 'icon'"
        data-node
        class="[&>svg]:h-full [&>svg]:w-full"
        :style="{ ...boxStyle(shape), zIndex: shapeLayer(index), ...dragStyle(shapeKey(index), !!shape.locked), outline: selectedShape(index) ? '2px solid #38bdf8' : 'none', cursor: shape.locked ? 'default' : 'grab' }"
        v-html="shapeIcon(shape)"
        @pointerdown="onTarget($event, shapeKey(index))"
        @contextmenu="onMenu($event, shapeKey(index))"
      />
      <div
        v-else
        data-node
        :style="{ ...boxStyle(shape, shape.type === 'circle'), zIndex: shapeLayer(index), ...dragStyle(shapeKey(index), !!shape.locked, shapeRotation(shape)), outline: selectedShape(index) ? '2px solid #38bdf8' : 'none', cursor: shape.locked ? 'default' : 'grab' }"
        @pointerdown="onTarget($event, shapeKey(index))"
        @contextmenu="onMenu($event, shapeKey(index))"
      />
    </template>

    <div
      v-for="(card, cardIndex) in page.cards"
      :key="'c' + cardIndex"
      data-node
      :style="{ ...boxStyle(card), zIndex: cardLayer(cardIndex), ...dragStyle(cardKey(cardIndex), !!card.locked), outline: selectedCard(cardIndex) ? '2px solid #38bdf8' : 'none', cursor: card.locked ? 'default' : 'grab' }"
      @pointerdown="onTarget($event, cardKey(cardIndex))"
      @contextmenu="onMenu($event, cardKey(cardIndex))"
    >
      <div :style="gridStyle(card)" class="h-full w-full">
        <div
          v-for="(item, itemIndex) in card.items"
          :key="itemIndex"
          :style="{ ...cellStyle(item), ...cellBoxStyle(item), outline: selectedItem(cardIndex, itemIndex) ? '1px dashed #0284c7' : 'none' }"
          @pointerdown.stop="onItem($event, cardIndex, itemIndex)"
        >
          <span v-if="item.type === 'label'" :style="fontStyle(item)">{{ item.text }}</span>
          <span v-else-if="item.type === 'value'" class="flex w-full min-w-0 items-center" :style="{ gap: item.title ? `${item.gap ?? 0}px` : '0' }">
            <span v-if="item.title" class="shrink-0 whitespace-nowrap" :style="{ fontSize: fontPx(item.title_font) + 'px', color: paintColor(item.title_color, doc, '#222') }">{{ item.title }}</span>
            <span :style="fontStyle(item)">{{ maskedValue(item) }}</span>
          </span>
          <div v-else-if="item.type === 'qrcode' && valueText(item.prop)" class="flex items-center justify-center">
            <QrPreview :text="valueText(item.prop)" :size="qrSide(card, item)" />
          </div>
          <div
            v-else-if="item.type === 'split'"
            class="flex h-full w-full"
            :class="splitBoxClass(item)"
            :style="{ gap: `${item.gap ?? 8}px`, alignSelf: 'stretch' }"
          >
            <div
              v-for="part in splitParts(item)"
              :key="part"
              class="flex"
              :style="{
                ...fontStyle(item),
                background: lookupColor(doc.colors, part, paintColor(item.default_color, doc, '#7C7C7C')),
                boxSizing: 'border-box',
                borderRadius: `${item.radius ?? 0}px`,
                overflow: 'hidden',
                ...splitChipStyle(item),
                ...splitChipIconLayout(item),
                alignItems: 'center',
                justifyContent: item.align === 'start' ? 'flex-start' : item.align === 'end' ? 'flex-end' : 'center',
              }"
            >
              <span
                v-if="splitPartIcon(item, part)"
                class="shrink-0 [&>svg]:h-full [&>svg]:w-full"
                :style="{ width: splitIconSize(item) + 'px', height: splitIconSize(item) + 'px' }"
                v-html="splitPartIcon(item, part)"
              />
              <span v-if="splitVertical(item)" :style="{ writingMode: 'vertical-rl', textOrientation: 'upright', lineHeight: '1' }">{{ part }}</span>
              <template v-else>{{ part }}</template>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
