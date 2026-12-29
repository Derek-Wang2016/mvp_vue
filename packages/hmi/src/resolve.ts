import { resolveIcon } from './icons/lvglSvg'
import { lvglSymbolName } from './icons/lvglSymbols'
import { currentPage, FONT_PX, LIMITS, type CornerRadiusFields, type HmiCard, type HmiDocument, type HmiItem, type HmiPage, type HmiReplaceRule, type HmiShape } from './types'

export interface CornerRadii {
  tl: number
  tr: number
  br: number
  bl: number
}

function cornerPx(value: number | undefined, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.max(0, value)
  return fallback
}

/** 解析四角圆角。未单独配置的角回退到 radius，再回退到 0。 */
export function resolveCornerRadii(node: CornerRadiusFields | undefined): CornerRadii {
  const fallback = cornerPx(node?.radius, 0)
  return {
    tl: cornerPx(node?.radius_tl, fallback),
    tr: cornerPx(node?.radius_tr, fallback),
    br: cornerPx(node?.radius_br, fallback),
    bl: cornerPx(node?.radius_bl, fallback),
  }
}

export function cornersEqual(corners: CornerRadii): boolean {
  return corners.tl === corners.tr && corners.tr === corners.br && corners.br === corners.bl
}

/** CSS border-radius：左上 右上 右下 左下。 */
export function formatCornerRadiusCss(corners: CornerRadii): string {
  return `${corners.tl}px ${corners.tr}px ${corners.br}px ${corners.bl}px`
}

export function hasCornerRadius(node: CornerRadiusFields | undefined): boolean {
  const corners = resolveCornerRadii(node)
  return corners.tl > 0 || corners.tr > 0 || corners.br > 0 || corners.bl > 0
}

/**
 * 导出四角圆角。四角相等时只写 radius，旧设备 JSON 外观不变。
 * 四角不等时写出四个角，并保留 radius 作为缺角回退。
 */
export function exportCornerRadii(node: CornerRadiusFields): CornerRadiusFields {
  const corners = resolveCornerRadii(node)
  if (cornersEqual(corners)) {
    return { radius: corners.tl }
  }
  return {
    radius: cornerPx(node.radius, corners.tl),
    radius_tl: corners.tl,
    radius_tr: corners.tr,
    radius_br: corners.br,
    radius_bl: corners.bl,
  }
}

function applyExportedRadii<T extends CornerRadiusFields>(node: T): T {
  const next = { ...node, ...exportCornerRadii(node) }
  if (cornersEqual(resolveCornerRadii(node))) {
    delete next.radius_tl
    delete next.radius_tr
    delete next.radius_br
    delete next.radius_bl
  }
  return next
}

export function fontPx(name: string | undefined, fallback = 28): number {
  if (!name) return fallback
  if (FONT_PX[name] != null) return FONT_PX[name]
  const n = Number(name)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

export function sampleValue(doc: HmiDocument, prop: string | undefined): unknown {
  if (!prop) return ''
  if (prop === 'CLOCK') return formatClock(new Date())
  return doc.sample[prop] ?? ''
}

export function formatClock(date: Date, format?: string): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const week = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
  const pattern = format && format.length > 0 ? format : '%Y年%m月%d日 %H:%M:%S %A'
  return pattern.replace(/%Y|%m|%d|%H|%M|%S|%A/g, (token) => {
    if (token === '%Y') return String(date.getFullYear())
    if (token === '%m') return pad(date.getMonth() + 1)
    if (token === '%d') return pad(date.getDate())
    if (token === '%H') return pad(date.getHours())
    if (token === '%M') return pad(date.getMinutes())
    if (token === '%S') return pad(date.getSeconds())
    return week[date.getDay()] ?? ''
  })
}

/** 按字符遮罩。未配置符号时原样返回。下标从 1 开始，缺省遮第 2 个字符。 */
export function applyMask(text: string, symbol?: string, at?: number, count?: number): string {
  const mark = (symbol ?? '').trim()
  if (!mark) return text
  const chars = Array.from(text)
  const start = Math.max(0, (at != null && at > 0 ? Math.floor(at) : 2) - 1)
  const n = Math.max(1, count != null && count > 0 ? Math.floor(count) : 1)
  if (start >= chars.length) return text
  const end = Math.min(chars.length, start + n)
  for (let i = start; i < end; i++) chars[i] = mark
  return chars.join('')
}

export function textAlign(align: HmiItem['align']): 'left' | 'center' | 'right' {
  if (align === 'start') return 'left'
  if (align === 'end') return 'right'
  return 'center'
}

/** 格子对齐。缺省或非法值按 center 写出，保证设备 JSON 始终带 align。 */
export function itemAlign(align: HmiItem['align']): NonNullable<HmiItem['align']> {
  return align === 'start' || align === 'end' ? align : 'center'
}

function finiteOr(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function clampOpa(value: number | undefined, fallback = 100): number {
  return Math.max(0, Math.min(100, Math.round(finiteOr(value, fallback))))
}

/** 未单独配置四角时，缺省圆角写成 0。已有分角时不改 radius，避免改写回退值。 */
function fillMissingRadius<T extends CornerRadiusFields>(node: T): T {
  if (typeof node.radius === 'number' && Number.isFinite(node.radius)) return node
  if (node.radius_tl != null || node.radius_tr != null || node.radius_br != null || node.radius_bl != null) return node
  return { ...node, radius: 0 }
}

/** 格子缺省字段。缺省值也写入，避免设备 JSON 漏字段。 */
export function fillItemDefaults(item: HmiItem): HmiItem {
  const next: HmiItem = {
    ...item,
    col: finiteOr(item.col, 0),
    row: finiteOr(item.row, 0),
    colspan: finiteOr(item.colspan, 1),
    rowspan: finiteOr(item.rowspan, 1),
    align: itemAlign(item.align),
  }
  if (item.type === 'label' || item.type === 'value' || item.type === 'split') {
    next.radius = finiteOr(item.radius, 0)
  }
  if (item.type === 'label' || item.type === 'value') {
    next.bold = item.bold === 1 ? 1 : 0
  }
  if (item.type === 'value') {
    next.pad_x = finiteOr(item.pad_x, 0)
    next.gap = finiteOr(item.gap, 0)
  }
  if (item.type === 'split') {
    next.split = item.split || ','
    next.flow = item.flow === 'row' ? 'row' : 'column'
    next.text_dir = splitTextDir({ ...item, flow: next.flow })
    next.item_h = finiteOr(item.item_h, 73)
    next.gap = finiteOr(item.gap, 8)
    next.pad = finiteOr(item.pad, 0)
    next.default_color = item.default_color?.trim() || '#7C7C7C'
    next.icon = item.icon === true
    if (next.icon) next.icon_pos = splitIconPos(item)
    if (next.flow === 'row' && next.text_dir === 'horizontal') {
      next.min_w = finiteOr(item.min_w, 73)
    }
  }
  return next
}

/** 卡片缺省字段。 */
export function fillCardDefaults(card: HmiCard): HmiCard {
  return fillMissingRadius({
    ...card,
    cols: finiteOr(card.cols, card.col_w?.length || 1),
    rows: finiteOr(card.rows, card.row_h?.length || 1),
    gap: finiteOr(card.gap, 0),
    border_w: finiteOr(card.border_w, 0),
    items: (card.items ?? []).map(fillItemDefaults),
  })
}

/** 形状缺省字段。 */
export function fillShapeDefaults(shape: HmiShape): HmiShape {
  if (shape.type === 'rect' || shape.type === 'circle') {
    return fillMissingRadius({
      ...shape,
      rotate: finiteOr(shape.rotate, 0),
      border_w: finiteOr(shape.border_w, 0),
    })
  }
  if (shape.type === 'line') {
    return { ...shape, width: finiteOr(shape.width, 1) }
  }
  if (shape.type === 'image') {
    return { ...shape, opa: clampOpa(shape.opa) }
  }
  if (shape.type === 'icon') {
    const mode = shape.mode === 'static' ? 'static' : 'field'
    return {
      ...shape,
      mode,
      color: mode === 'static' ? (shape.color || '#FFFFFF') : shape.color,
    }
  }
  if (shape.type === 'button') {
    return {
      ...shape,
      font: shape.font || 'default',
      color: shape.color || '#FFFFFF',
      icon_pos: shape.icon_pos === 'right' || shape.icon_pos === 'top' || shape.icon_pos === 'bottom' ? shape.icon_pos : 'left',
      radius: finiteOr(shape.radius, 0),
      border_w: finiteOr(shape.border_w, 0),
    }
  }
  if (shape.type === 'block') {
    return {
      ...shape,
      font: shape.font || 'default',
      radius: finiteOr(shape.radius, 0),
      border_w: finiteOr(shape.border_w, 0),
    }
  }
  return shape
}

/** 页面缺省字段。 */
export function fillPageDefaults(page: HmiPage): HmiPage {
  return {
    ...page,
    bgOpa: clampOpa(page.bgOpa),
    shapes: page.shapes.map(fillShapeDefaults),
    cards: page.cards.map(fillCardDefaults),
  }
}

/** 拆分块文字方向。未写 `text_dir` 时，横向旧工程视为竖直，其余视为水平。 */
export function splitTextDir(item: HmiItem): 'horizontal' | 'vertical' {
  if (item.text_dir === 'horizontal' || item.text_dir === 'vertical') return item.text_dir
  return item.flow === 'row' ? 'vertical' : 'horizontal'
}

/** 拆分块是否打开图标。只有显式 `true` 才查字典。 */
export function splitIconOn(item: HmiItem): boolean {
  return item.type === 'split' && item.icon === true
}

/** 拆分块图标位置。缺省 start。 */
export function splitIconPos(item: HmiItem): 'start' | 'end' {
  return item.icon_pos === 'end' ? 'end' : 'start'
}

/** 拆分块图标边长。未配置时跟随字号。 */
export function splitIconSize(item: HmiItem): number {
  if (item.icon_size != null && item.icon_size > 0) return item.icon_size
  return fontPx(item.font)
}

/** 图标与文字间距，像素。 */
export const SPLIT_ICON_GAP = 4

/**
 * 把替换值里的转义写法还原成真实字符。
 * `\s` 是一个空格，`\t` 是制表符，`\n` 是换行，`\\` 是反斜杠本身。
 * 其余 `\x` 原样保留，避免把路径里的反斜杠吃掉。
 */
export function unescapeReplaceValue(text: string): string {
  return text.replace(/\\(s|t|n|\\)/g, (_, ch: string) => {
    if (ch === 's') return ' '
    if (ch === 't') return '\t'
    if (ch === 'n') return '\n'
    return '\\'
  })
}

/**
 * 按配置逐条替换文本。顺序执行，前一条的结果会进入后一条。
 * `from` 为空或 `to` 未定义时跳过该条。
 */
export function applyReplace(text: string, rules: HmiReplaceRule[] | undefined): string {
  if (!rules?.length) return text
  let out = text
  for (const rule of rules) {
    const from = rule?.from
    if (!from) continue
    const to = unescapeReplaceValue(rule.to ?? '')
    out = out.split(from).join(to)
  }
  return out
}

/** 大于 0 的轨道用指定像素。列宽合计正好为 12 时，按 12 份把卡片宽度等分。其余未指定的轨道平分剩余空间。 */
export function trackSizes(total: number, count: number, gap: number, specified?: number[]): number[] {
  const n = Math.max(1, count)
  const specs = Array.from({ length: n }, (_, i) => {
    const value = specified?.[i]
    return value != null && value > 0 ? value : 0
  })
  const fixed = specs.reduce((sum, value) => sum + value, 0)
  const flexCount = specs.filter((value) => value <= 0).length
  const gaps = Math.max(0, n - 1) * gap
  if (flexCount === 0 && fixed === LIMITS.cols) {
    const inner = Math.max(0, total - gaps)
    return specs.map((value) => (inner * value) / LIMITS.cols)
  }
  const rest = Math.max(0, total - fixed - gaps)
  const each = flexCount > 0 ? rest / flexCount : 0
  return specs.map((value) => (value > 0 ? value : each))
}

function spanLength(tracks: number[], start: number, span: number, gap: number) {
  const slice = tracks.slice(Math.max(0, start), Math.max(0, start) + Math.max(1, span))
  if (slice.length === 0) return 0
  return slice.reduce((sum, value) => sum + value, 0) + gap * (slice.length - 1)
}

/** 二维码边长取所在格子短边的 90%，避免贴满格子。 */
export function qrSide(card: HmiCard, item: HmiItem): number {
  const cols = Math.min(LIMITS.cols, Math.max(1, card.cols ?? (card.col_w?.length || 1)))
  const rows = Math.min(LIMITS.tracks, Math.max(1, card.rows ?? (card.row_h?.length || 1)))
  const gap = card.gap ?? 0
  const width = spanLength(trackSizes(card.w, cols, gap, card.col_w), item.col ?? 0, item.colspan ?? 1, gap)
  const height = spanLength(trackSizes(card.h, rows, gap, card.row_h), item.row ?? 0, item.rowspan ?? 1, gap)
  return Math.max(16, Math.round(Math.min(width, height) * 0.9))
}

/** 病人接口用 COLORRED/GREEN/BLUE 表示当前护理等级的颜色。 */
export function careColorFromPatient(row: Record<string, unknown>): { name: string; color: string } | null {
  const name = String(row.TEND_NAME ?? '').trim()
  const channels = [row.COLORRED, row.COLORGREEN, row.COLORBLUE].map((value) => Number(value))
  if (!name || channels.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null
  const hex = channels.map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase()
  return { name, color: `#${hex}` }
}

export function withCareColor(colors: Record<string, string>, row: Record<string, unknown>): Record<string, string> {
  const care = careColorFromPatient(row)
  if (!care) return colors
  return { ...colors, [care.name]: care.color }
}

/** `#RRGGBB` 原样使用。`color.字段` 用样例里该字段的文本查颜色字典。 */
export function paintColor(
  expr: string | undefined,
  doc: { sample: Record<string, unknown>; colors?: Record<string, string> },
  fallback = '',
): string {
  const text = expr?.trim() ?? ''
  if (!text) return fallback
  const ref = /^color\.([A-Za-z_][A-Za-z0-9_]*)$/.exec(text)
  if (!ref) return text
  const key = String(doc.sample[ref[1]!] ?? '').trim()
  return doc.colors?.[key]?.trim() || fallback
}

export function lookupColor(colors: Record<string, string> | undefined, key: string, fallback = '#7C7C7C'): string {
  const value = colors?.[key]?.trim()
  return value || fallback
}

export function iconId(entry: unknown): string {
  if (typeof entry === 'string') return entry
  if (entry && typeof entry === 'object' && 'icon' in entry && typeof entry.icon === 'string') return entry.icon
  return ''
}

export function exportIcons(icons: Record<string, string> | undefined, docLibrary?: Record<string, string>): Record<string, { svg: string }> {
  const out: Record<string, { svg: string }> = {}
  for (const [label, entry] of Object.entries(icons ?? {})) {
    const svg = resolveIcon(typeof entry === 'string' ? entry : iconId(entry), docLibrary)
    if (!svg) continue
    out[label] = { svg }
  }
  return out
}

function exportParams(text: string | undefined): unknown {
  const raw = text?.trim()
  if (!raw) return undefined
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return undefined
  }
}

function exportShape(shape: HmiShape, docLibrary?: Record<string, string>): Record<string, unknown> {
  const filled = fillShapeDefaults(shape)
  if (filled.type === 'block') {
    return {
      type: 'block',
      x: filled.x,
      y: filled.y,
      w: filled.w,
      h: filled.h,
      bg: filled.bg,
      color: filled.color,
      font: filled.font,
      radius: filled.radius,
      border_w: filled.border_w,
      border_color: filled.border_color,
      shadow: (filled.shadow?.width ?? 0) > 0 ? filled.shadow : undefined,
      key: filled.key,
      params: exportParams(filled.params),
      z: filled.z,
    }
  }
  if (filled.type === 'button') {
    const svg = resolveIcon(filled.icon, docLibrary)
    return {
      type: 'button',
      x: filled.x,
      y: filled.y,
      w: filled.w,
      h: filled.h,
      text: filled.text ?? '',
      svg: svg || undefined,
      symbol: lvglSymbolName(filled.symbol) || undefined,
      color: filled.color,
      font: filled.font,
      // 图标独立样式。未配置时不写，设备端回落到 font / color
      icon_size: filled.icon_size != null && filled.icon_size > 0 ? filled.icon_size : undefined,
      icon_color: filled.icon_color?.trim() ? filled.icon_color : undefined,
      icon_pos: filled.icon_pos,
      bg: filled.bg,
      radius: filled.radius,
      border_w: filled.border_w,
      border_color: filled.border_color,
      shadow: (filled.shadow?.width ?? 0) > 0 ? filled.shadow : undefined,
      action: filled.action,
      page: filled.action === 'page' ? filled.page : undefined,
      key: filled.action === 'function' ? filled.key : undefined,
      params: filled.action === 'function' ? exportParams(filled.params) : undefined,
      z: filled.z,
    }
  }
  if (filled.type === 'image') return { ...filled }
  if (filled.type === 'rect' || filled.type === 'circle') return applyExportedRadii({ ...filled })
  if (filled.type !== 'icon' || filled.mode !== 'static') return { ...filled }
  const svg = resolveIcon(filled.icon, docLibrary)
  return {
    type: 'icon',
    x: filled.x,
    y: filled.y,
    w: filled.w,
    h: filled.h,
    mode: 'static',
    svg,
    color: filled.color || '#FFFFFF',
    z: filled.z,
  }
}

function exportItem(item: HmiItem, card: HmiCard): Record<string, unknown> {
  const filled = fillItemDefaults(item)
  const next: Record<string, unknown> = { ...filled }
  delete next.colors
  delete next.icons
  if (filled.type === 'qrcode') next.size = qrSide(card, filled)
  if (!String(next.mask ?? '').trim()) {
    delete next.mask
    delete next.mask_at
    delete next.mask_n
  }
  // 字符替换：丢掉 from 为空的规则；全空时整字段不写，保持设备 JSON 干净
  const rules = (filled.replace ?? [])
    .filter((rule) => String(rule?.from ?? '') !== '')
    .map((rule) => ({ from: rule.from, to: rule.to ?? '' }))
  if (rules.length > 0) next.replace = rules
  else delete next.replace
  if (filled.type === 'split') {
    if (!(filled.flow === 'row' && filled.text_dir === 'horizontal')) delete next.min_w
    if (filled.icon === true) {
      next.icon = true
      next.icon_pos = splitIconPos(filled)
      if (filled.icon_size != null && filled.icon_size > 0) next.icon_size = filled.icon_size
      else delete next.icon_size
      if (filled.icon_color?.trim()) next.icon_color = filled.icon_color.trim()
      else delete next.icon_color
    } else {
      next.icon = false
      delete next.icon_pos
      delete next.icon_size
      delete next.icon_color
    }
  } else {
    delete next.icon
    delete next.icon_pos
    delete next.icon_size
    delete next.icon_color
  }
  return next
}

function omitEmpty<T extends Record<string, unknown>>(input: T): T {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(input)) {
    if (key === 'locked' || value == null || value === '') continue
    out[key] = value
  }
  return out as T
}

function exportPage(page: HmiPage, library?: Record<string, string>) {
  const filled = fillPageDefaults(page)
  return omitEmpty({
    bg: filled.bg,
    bgImage: filled.bgImage,
    bgUrl: filled.bgUrl,
    bgOpa: filled.bgOpa,
    shapes: filled.shapes.map((shape) => omitEmpty(exportShape(shape, library))),
    cards: filled.cards.map((card) => omitEmpty({
      ...applyExportedRadii(card),
      items: card.items.map((item) => omitEmpty(exportItem(item, card))),
    })),
  })
}

export function deviceJson(doc: HmiDocument) {
  const names = ['index', ...Object.keys(doc.pages).filter((name) => name !== 'index')]
  const pages: Record<string, ReturnType<typeof exportPage>> = {}
  for (const name of names) {
    const page = doc.pages[name]
    if (page) pages[name] = exportPage(page, doc.library)
  }
  return {
    version: 3 as const,
    screen: doc.screen,
    colors: doc.colors ?? {},
    icons: exportIcons(doc.icons, doc.library),
    pages,
  }
}

export function bindingCount(doc: HmiDocument): number {
  const page = currentPage(doc)
  const icons = page.shapes.filter((shape) => shape.type === 'icon' && shape.mode !== 'static' && shape.prop).length
  return icons + page.cards.reduce((sum, card) => sum + card.items.filter((item) => {
    if (item.type === 'qrcode' || item.type === 'split') return true
    return item.type === 'value' && item.prop !== 'CLOCK'
  }).length, 0)
}
