<script setup lang="ts">
import { computed, ref } from 'vue'
import { ICON_OPTIONS } from '../icons/catalog'
import { LVGL_SYMBOLS, lvglSymbolName } from '../icons/lvglSymbols'
import TablerImport from './TablerImport.vue'
import { fontPx, iconId, qrSide, splitIconOn, splitIconPos, splitTextDir } from '../resolve'
import { resolveIcon } from '../icons/lvglSvg'
import type { HmiButton, HmiCard, HmiItem, HmiPage, HmiReplaceRule, HmiShape, Selection } from '../types'
import { getApiBase } from '../config'
import ColorField from './ColorField.vue'
import NumberField from './NumberField.vue'

const props = defineProps<{
  selection: Selection | null
  shape?: HmiShape
  card?: HmiCard
  item?: HmiItem
  screen: { w: number; h: number }
  page: HmiPage
  colors?: Record<string, string>
  icons?: Record<string, string>
  library?: Record<string, string>
  pages?: string[]
}>()
const emit = defineEmits<{
  patchShape: [patch: Partial<HmiShape>]
  rotateShape: [rotation: number]
  patchCard: [patch: Partial<HmiCard>]
  patchItem: [patch: Partial<HmiItem>]
  patchScreen: [w: number, h: number]
  patchPage: [patch: Partial<Pick<HmiPage, 'bg' | 'bgImage' | 'bgUrl' | 'bgOpa'>>]
  patchColors: [colors: Record<string, string>]
  patchIcons: [icons: Record<string, string>]
  patchLibrary: [library: Record<string, string>]
}>()

const uploadMsg = ref('')
const iconName = ref('')
const iconImport = ref('')
const iconImportMsg = ref('')
const tablerOpen = ref(false)
const iconChoices = computed(() => [
  ...ICON_OPTIONS,
  ...Object.keys(props.library ?? {}).map((id) => ({ id, name: id.replace(/^tabler:/, '') })),
])
const colorName = ref('')
const colorImport = ref('')
const colorImportMsg = ref('')
const dictTab = ref<'color' | 'icon'>('color')
const pageTab = ref<'size' | 'page' | 'dict'>('page')

async function uploadImage(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  uploadMsg.value = ''
  const body = new FormData()
  body.append('file', file)
  try {
    const res = await fetch(`${getApiBase()}/api/hmi/files`, { method: 'POST', body })
    const json = await res.json() as { url?: string; error?: string }
    if (!res.ok || !json.url) throw new Error(json.error || '上传失败')
    emit('patchShape', { url: json.url })
    uploadMsg.value = '已写入 url'
  } catch (err) {
    uploadMsg.value = err instanceof Error ? err.message : '上传失败'
  }
}

function paramsError(text: string | undefined): string {
  const raw = text?.trim() ?? ''
  if (!raw) return ''
  try {
    JSON.parse(raw)
    return ''
  } catch {
    return '参数 JSON 无法解析，发布时不会带上 params'
  }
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

function setLinkShowsLast(text: string | undefined, on: boolean) {
  let parsed: Record<string, unknown> = {}
  const raw = text?.trim()
  if (raw) {
    try {
      const value = JSON.parse(raw) as unknown
      if (value && typeof value === 'object' && !Array.isArray(value)) parsed = value as Record<string, unknown>
      else return
    } catch {
      return
    }
  }
  if (on) parsed.show_last_comm = true
  else delete parsed.show_last_comm
  emit('patchShape', { params: Object.keys(parsed).length ? JSON.stringify(parsed) : '' })
}

function num(value: string) {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

/** 图标尺寸留空时实际会用到的值，作为输入框 placeholder 提示。 */
function symbolSizeHint(shape: HmiButton): string {
  if (shape.font) return String(fontPx(shape.font))
  return String(Math.min(48, Math.max(8, shape.h - 16)))
}
function shapeRotation(shape: HmiShape): number {
  if (shape.type === 'line') {
    return Math.round(Math.atan2(shape.y2 - shape.y1, shape.x2 - shape.x1) * 180 / Math.PI)
  }
  if (shape.type === 'rect' || shape.type === 'circle') return shape.rotate ?? 0
  return 0
}
function list(value: string): number[] {
  return value.split(',').map((part) => Number(part.trim())).filter((n) => Number.isFinite(n))
}

/** 字符替换规则。patchItem 是整体合并，所以每次传完整数组。 */
function addReplaceRule() {  if (!props.item) return
  emit('patchItem', { replace: [...(props.item.replace ?? []), { from: '', to: '' }] })
}

function patchReplaceRule(index: number, patch: Partial<HmiReplaceRule>) {
  if (!props.item) return
  const rules = (props.item.replace ?? []).map((rule, i) => (i === index ? { ...rule, ...patch } : rule))
  emit('patchItem', { replace: rules })
}

function removeReplaceRule(index: number) {
  if (!props.item) return
  const rules = (props.item.replace ?? []).filter((_, i) => i !== index)
  emit('patchItem', { replace: rules.length ? rules : undefined })
}

function splitItemHLabel(item: HmiItem): string {
  return item.flow === 'row' && splitTextDir(item) === 'vertical' ? '列宽' : '块高'
}

/** 切到横向时，旧工程没有 text_dir，写入 vertical 以保持竖排。切回纵向时，水平文字是缺省，可删掉该字段。 */
function patchSplitFlow(value: string) {
  if (!props.item) return
  if (value === 'row') {
    const patch: Partial<HmiItem> = { flow: 'row' }
    if (props.item.text_dir !== 'horizontal' && props.item.text_dir !== 'vertical') patch.text_dir = 'vertical'
    emit('patchItem', patch)
    return
  }
  const patch: Partial<HmiItem> = { flow: undefined }
  if (splitTextDir(props.item) === 'horizontal') patch.text_dir = undefined
  emit('patchItem', patch)
}

function patchSplitTextDir(value: string) {
  if (!props.item) return
  const dir = value === 'vertical' ? 'vertical' : 'horizontal'
  if (props.item.flow === 'row') {
    emit('patchItem', { text_dir: dir === 'horizontal' ? 'horizontal' : undefined })
    return
  }
  emit('patchItem', { text_dir: dir === 'vertical' ? 'vertical' : undefined })
}
function addLibraryIcon(icon: { id: string; svg: string }) {
  emit('patchLibrary', { ...props.library, [icon.id]: icon.svg })
}
function removeLibraryIcon(id: string) {
  const library = { ...props.library }
  delete library[id]
  emit('patchLibrary', library)
}
function writeIcons(icons: Record<string, string>) {
  emit('patchIcons', icons)
}
function addIcon() {
  const name = iconName.value.trim()
  if (!name) return
  writeIcons({ ...props.icons, [name]: iconId(props.icons?.[name]) || 'care-1' })
  iconName.value = ''
}
function patchIcon(name: string, icon: string) {
  writeIcons({ ...props.icons, [name]: icon })
}
function removeIcon(name: string) {
  const icons = { ...props.icons }
  delete icons[name]
  writeIcons(icons)
}
function iconEntry(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (value && typeof value === 'object' && 'svg' in value && typeof (value as { svg: unknown }).svg === 'string') {
    return (value as { svg: string }).svg.trim()
  }
  return iconId(value)
}
function importIcons() {
  iconImportMsg.value = ''
  let parsed: unknown
  try {
    parsed = JSON.parse(iconImport.value)
  } catch {
    iconImportMsg.value = '不是合法 JSON'
    return
  }
  const source = parsed && typeof parsed === 'object' && !Array.isArray(parsed) && 'icons' in parsed
    ? (parsed as { icons: unknown }).icons
    : parsed
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    iconImportMsg.value = '需要 {"名称":"care-1"} 这样的对象'
    return
  }
  const next = { ...props.icons }
  let count = 0
  for (const [name, value] of Object.entries(source)) {
    const key = name.trim()
    const icon = iconEntry(value)
    if (!key || !resolveIcon(icon, props.library)) continue
    next[key] = icon.startsWith('<svg') ? icon : iconId(value) || icon
    count += 1
  }
  if (!count) {
    iconImportMsg.value = '没有可导入的图标'
    return
  }
  writeIcons(next)
  iconImport.value = ''
  iconImportMsg.value = `已导入 ${count} 条`
}

function writeColors(colors: Record<string, string>) {
  emit('patchColors', colors)
}
function addColor() {
  const name = colorName.value.trim()
  if (!name) return
  writeColors({ ...props.colors, [name]: props.colors?.[name] || '#7C7C7C' })
  colorName.value = ''
}
function patchColor(name: string, color: string) {
  writeColors({ ...props.colors, [name]: color })
}
function removeColor(name: string) {
  const colors = { ...props.colors }
  delete colors[name]
  writeColors(colors)
}
function importColors() {
  colorImportMsg.value = ''
  let parsed: unknown
  try {
    parsed = JSON.parse(colorImport.value)
  } catch {
    colorImportMsg.value = '不是合法 JSON'
    return
  }
  const table = colorTable(parsed)
  if (!table) {
    colorImportMsg.value = '需要 {"名称":"#RRGGBB"} 这样的对象'
    return
  }
  const next = { ...props.colors }
  let count = 0
  for (const [name, color] of Object.entries(table)) {
    const key = name.trim()
    if (!key || !color) continue
    next[key] = color
    count += 1
  }
  if (!count) {
    colorImportMsg.value = '没有可导入的颜色'
    return
  }
  writeColors(next)
  colorImport.value = ''
  colorImportMsg.value = `已导入 ${count} 条`
}
function colorTable(parsed: unknown): Record<string, string> | null {  const source = parsed && typeof parsed === 'object' && !Array.isArray(parsed) && 'colors' in parsed
    ? (parsed as { colors: unknown }).colors
    : parsed
  if (Array.isArray(source)) {
    const out: Record<string, string> = {}
    for (const entry of source) {
      if (!entry || typeof entry !== 'object') return null
      const row = entry as { key?: unknown; matchColor?: unknown }
      if (typeof row.key !== 'string' || typeof row.matchColor !== 'string') return null
      out[row.key] = row.matchColor.trim()
    }
    return out
  }
  if (!source || typeof source !== 'object' || Array.isArray(source)) return null
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(source)) {
    if (typeof value !== 'string') return null
    out[key] = value.trim()
  }
  return out
}
</script>

<template>
  <div v-if="!selection" class="space-y-2 p-2.5 text-[11px]">
    <div class="mb-3 grid grid-cols-3 gap-1 rounded border border-slate-700 p-1">
      <button type="button" class="rounded py-1 text-xs" :class="pageTab === 'size' ? 'bg-slate-700 text-slate-100' : 'text-slate-400'" @click="pageTab = 'size'">尺寸</button>
      <button type="button" class="rounded py-1 text-xs" :class="pageTab === 'page' ? 'bg-slate-700 text-slate-100' : 'text-slate-400'" @click="pageTab = 'page'">页面</button>
      <button type="button" class="rounded py-1 text-xs" :class="pageTab === 'dict' ? 'bg-slate-700 text-slate-100' : 'text-slate-400'" @click="pageTab = 'dict'">字典</button>
    </div>
    <div v-if="pageTab === 'size'" class="space-y-2">
      <p class="text-xs text-slate-500">整个屏幕共用这一组宽高。</p>
      <label class="block">宽<NumberField :value="screen.w" @change="emit('patchScreen', num(($event.target as HTMLInputElement).value), screen.h)" /></label>
      <label class="block">高<NumberField :value="screen.h" @change="emit('patchScreen', screen.w, num(($event.target as HTMLInputElement).value))" /></label>
    </div>
    <div v-else-if="pageTab === 'page'" class="space-y-2">
      <p class="text-xs text-slate-500">当前页的底色和铺满图片。不用再放一张满屏矩形。</p>
      <ColorField plain label="背景色" :model-value="page.bg ?? ''" @update="emit('patchPage', { bg: $event || undefined })" />
      <label class="block">图片路径
        <input class="field" :value="page.bgImage ?? ''" placeholder="assets/bg.png" @change="emit('patchPage', { bgImage: ($event.target as HTMLInputElement).value.trim() || undefined })" />
      </label>
      <label class="block">url
        <input class="field" :value="page.bgUrl ?? ''" placeholder="http://主机:3002/api/hmi/files/1" @change="emit('patchPage', { bgUrl: ($event.target as HTMLInputElement).value.trim() || undefined })" />
      </label>
      <p class="text-xs text-slate-500">网页预览优先用 url。图片路径留给设备端下载。透明度同时作用于底色和底图，上面的形状会盖住它们。</p>
      <label class="block">透明度 0–100
        <NumberField min="0" max="100" :value="page.bgOpa ?? 100" @input="emit('patchPage', { bgOpa: Math.max(0, Math.min(100, num(($event.target as HTMLInputElement).value))) })" />
      </label>
    </div>
    <template v-else>
    <div class="mb-3 grid grid-cols-2 gap-1 rounded border border-slate-700 p-1">
      <button type="button" class="rounded py-1 text-xs" :class="dictTab === 'color' ? 'bg-slate-700 text-slate-100' : 'text-slate-400'" @click="dictTab = 'color'">颜色</button>
      <button type="button" class="rounded py-1 text-xs" :class="dictTab === 'icon' ? 'bg-slate-700 text-slate-100' : 'text-slate-400'" @click="dictTab = 'icon'">图标</button>
    </div>
    <div v-if="dictTab === 'color'" class="space-y-2">
    <p class="text-xs text-slate-500">图标和拆分块按文字查这里。</p>
    <div v-for="(color, name) in colors ?? {}" :key="name" class="rounded border border-slate-700 p-2">
      <div class="mb-1 flex items-center justify-between gap-2">
        <span class="truncate">{{ name }}</span>
        <button type="button" class="text-xs text-rose-300" @click="removeColor(name)">删除</button>
      </div>
      <ColorField plain label="颜色" :model-value="color" @update="patchColor(name, $event)" />
    </div>
    <label class="block">名称<input class="field" v-model="colorName" maxlength="39" placeholder="例如 一级护理" @keydown.enter.prevent="addColor" /></label>
    <button type="button" class="rounded border border-slate-600 px-2 py-1 text-xs" @click="addColor">添加颜色</button>
    <label class="block">导入 JSON
      <textarea class="field editor-scrollbar h-28 font-mono" v-model="colorImport" placeholder='{"三级护理":"#18E718"}' />
    </label>
    <button type="button" class="rounded border border-slate-600 px-2 py-1 text-xs" @click="importColors">导入</button>
    <p v-if="colorImportMsg" class="text-xs text-slate-400">{{ colorImportMsg }}</p>
    </div>
    <div v-else class="space-y-2">
      <p class="text-xs text-slate-500">图标组件按字段文本查这里。颜色在「颜色」页。</p>
      <div v-for="(entry, name) in icons ?? {}" :key="name" class="rounded border border-slate-700 p-2">
        <div class="mb-1 flex items-center justify-between gap-2">
          <span class="truncate">{{ name }}</span>
          <button type="button" class="text-xs text-rose-300" @click="removeIcon(name)">删除</button>
        </div>
        <select class="field" :value="iconId(entry) || entry" @change="patchIcon(name, ($event.target as HTMLSelectElement).value)">
          <option v-for="opt in iconChoices" :key="opt.id" :value="opt.id">{{ opt.name }}</option>
        </select>
      </div>
      <label class="block">名称<input class="field" v-model="iconName" maxlength="39" placeholder="例如 一级护理" @keydown.enter.prevent="addIcon" /></label>
      <button type="button" class="rounded border border-slate-600 px-2 py-1 text-xs" @click="addIcon">添加图标</button>
      <label class="block">导入 JSON
        <textarea class="field editor-scrollbar h-28 font-mono" v-model="iconImport" placeholder='{"三级护理":"care-3"}' />
      </label>
      <button type="button" class="rounded border border-slate-600 px-2 py-1 text-xs" @click="importIcons">导入</button>
      <p v-if="iconImportMsg" class="text-xs text-slate-400">{{ iconImportMsg }}</p>
      <div class="border-t border-slate-700 pt-2">
        <div class="mb-1 text-slate-300">系统图标</div>
        <p class="mb-2 text-xs text-slate-500">内置圆标之外，可从编辑器同一套 Tabler 开源库加入。加入后可在上面的字典和静态图标里选用。</p>
        <div v-for="id in Object.keys(library ?? {})" :key="id" class="mb-1 flex items-center justify-between gap-2">
          <span class="truncate">{{ id }}</span>
          <button type="button" class="text-xs text-rose-300" @click="removeLibraryIcon(id)">删除</button>
        </div>
        <button type="button" class="rounded border border-slate-600 px-2 py-1 text-xs" @click="tablerOpen = true">从开源库导入</button>
      </div>
      <TablerImport v-if="tablerOpen" @add="addLibraryIcon" @close="tablerOpen = false" />
    </div>
    </template>
  </div>
  <div v-else-if="shape" class="space-y-2 p-2.5 text-[11px]">
    <label class="flex items-center gap-2">锁定
      <input type="checkbox" :checked="!!shape.locked" @change="emit('patchShape', { locked: ($event.target as HTMLInputElement).checked })" />
    </label>
    <div class="text-slate-400">{{ shape.type }}</div>
    <template v-if="shape.type === 'line'">
      <label class="block">旋转角度
        <NumberField min="-180" max="180" step="1" :value="shapeRotation(shape)" @input="emit('rotateShape', num(($event.target as HTMLInputElement).value))" />
      </label>
      <div class="grid grid-cols-2 gap-2">
        <label>x1<NumberField :value="shape.x1" @input="emit('patchShape', { x1: num(($event.target as HTMLInputElement).value) })" /></label>
        <label>y1<NumberField :value="shape.y1" @input="emit('patchShape', { y1: num(($event.target as HTMLInputElement).value) })" /></label>
        <label>x2<NumberField :value="shape.x2" @input="emit('patchShape', { x2: num(($event.target as HTMLInputElement).value) })" /></label>
        <label>y2<NumberField :value="shape.y2" @input="emit('patchShape', { y2: num(($event.target as HTMLInputElement).value) })" /></label>
      </div>
      <label class="block">线宽<NumberField :value="shape.width ?? 1" @input="emit('patchShape', { width: num(($event.target as HTMLInputElement).value) })" /></label>
      <ColorField label="颜色" :model-value="shape.color ?? ''" @update="emit('patchShape', { color: $event })" />
    </template>
    <template v-else-if="shape.type === 'icon'">
      <div class="grid grid-cols-2 gap-2">
        <label>x<NumberField :value="shape.x" @input="emit('patchShape', { x: num(($event.target as HTMLInputElement).value) })" /></label>
        <label>y<NumberField :value="shape.y" @input="emit('patchShape', { y: num(($event.target as HTMLInputElement).value) })" /></label>
        <label>宽<NumberField :value="shape.w" @input="emit('patchShape', { w: num(($event.target as HTMLInputElement).value) })" /></label>
        <label>高<NumberField :value="shape.h" @input="emit('patchShape', { h: num(($event.target as HTMLInputElement).value) })" /></label>
      </div>
      <label class="block">来源
        <select class="field" :value="shape.mode === 'static' ? 'static' : 'field'" @change="emit('patchShape', ($event.target as HTMLSelectElement).value === 'static' ? { mode: 'static', icon: shape.icon || 'care-1', color: shape.color || '#FFFFFF' } : { mode: 'field' })">
          <option value="field">字段</option>
          <option value="static">静态</option>
        </select>
      </label>
      <template v-if="shape.mode === 'static'">
        <label class="block">图标
          <select class="field" :value="shape.icon || 'care-1'" @change="emit('patchShape', { icon: ($event.target as HTMLSelectElement).value })">
            <option v-for="opt in iconChoices" :key="opt.id" :value="opt.id">{{ opt.name }}</option>
          </select>
        </label>
        <ColorField label="颜色" :model-value="shape.color ?? '#FFFFFF'" @update="emit('patchShape', { color: $event })" />
      </template>
      <template v-else>
        <label class="block">字段<input class="field" maxlength="39" :value="shape.prop ?? ''" @input="emit('patchShape', { prop: ($event.target as HTMLInputElement).value })" /></label>
        <p class="text-xs text-slate-500">用这个字段的文本查页面图标字典和颜色字典。</p>
      </template>
    </template>
    <template v-else-if="shape.type === 'block'">
      <div class="grid grid-cols-2 gap-2">
        <label>x<NumberField :value="shape.x" @input="emit('patchShape', { x: num(($event.target as HTMLInputElement).value) })" /></label>
        <label>y<NumberField :value="shape.y" @input="emit('patchShape', { y: num(($event.target as HTMLInputElement).value) })" /></label>
        <label>宽<NumberField :value="shape.w" @input="emit('patchShape', { w: num(($event.target as HTMLInputElement).value) })" /></label>
        <label>高<NumberField :value="shape.h" @input="emit('patchShape', { h: num(($event.target as HTMLInputElement).value) })" /></label>
      </div>
      <ColorField label="底色" :model-value="shape.bg ?? ''" @update="emit('patchShape', { bg: $event })" />
      <ColorField label="文字颜色" :model-value="shape.color ?? ''" @update="emit('patchShape', { color: $event })" />
      <label class="block">字号<input class="field" :value="shape.font ?? 'default'" @input="emit('patchShape', { font: ($event.target as HTMLInputElement).value })" /></label>
      <label class="block">圆角<NumberField :value="shape.radius ?? 0" @input="emit('patchShape', { radius: num(($event.target as HTMLInputElement).value) })" /></label>
      <label class="block">边框宽<NumberField :value="shape.border_w ?? 0" @input="emit('patchShape', { border_w: num(($event.target as HTMLInputElement).value) })" /></label>
      <ColorField label="边框色" :model-value="shape.border_color ?? ''" @update="emit('patchShape', { border_color: $event })" />
      <label class="block">阴影宽<NumberField :value="shape.shadow?.width ?? 0" @input="emit('patchShape', { shadow: { ...shape.shadow, width: num(($event.target as HTMLInputElement).value) } })" /></label>
      <ColorField label="阴影色" :model-value="shape.shadow?.color ?? ''" @update="emit('patchShape', { shadow: { ...shape.shadow, color: $event } })" />
      <div class="grid grid-cols-2 gap-2">
        <label>阴影 ofs_x<NumberField :value="shape.shadow?.ofs_x ?? 0" @input="emit('patchShape', { shadow: { ...shape.shadow, ofs_x: num(($event.target as HTMLInputElement).value) } })" /></label>
        <label>阴影 ofs_y<NumberField :value="shape.shadow?.ofs_y ?? 0" @input="emit('patchShape', { shadow: { ...shape.shadow, ofs_y: num(($event.target as HTMLInputElement).value) } })" /></label>
      </div>
      <label class="block">功能 KEY
        <input class="field" maxlength="39" :value="shape.key ?? ''" placeholder="例如 PATIENT_LIST" @input="emit('patchShape', { key: ($event.target as HTMLInputElement).value })" />
      </label>
      <label v-if="(shape.key ?? '').trim().toUpperCase() === 'LINK'" class="flex items-center gap-2">显示上次通信时间
        <input type="checkbox" :checked="linkShowsLast(shape.params)" @change="setLinkShowsLast(shape.params, ($event.target as HTMLInputElement).checked)" />
      </label>
      <p v-if="(shape.key ?? '').trim().toUpperCase() === 'LINK'" class="text-xs text-slate-500">默认不显示。打开后参数为 show_last_comm: true。</p>
      <label class="block">参数 JSON
        <textarea class="field editor-scrollbar h-28 font-mono" :value="shape.params ?? ''" @input="emit('patchShape', { params: ($event.target as HTMLTextAreaElement).value })" />
      </label>
      <p v-if="paramsError(shape.params)" class="text-xs text-rose-300">{{ paramsError(shape.params) }}</p>
      <p class="text-xs text-slate-500">这里只画区域。设备按功能 KEY 和参数 JSON 在这块区域里实现功能。</p>
    </template>
    <template v-else-if="shape.type === 'button'">
      <div class="grid grid-cols-2 gap-2">
        <label>x<NumberField :value="shape.x" @input="emit('patchShape', { x: num(($event.target as HTMLInputElement).value) })" /></label>
        <label>y<NumberField :value="shape.y" @input="emit('patchShape', { y: num(($event.target as HTMLInputElement).value) })" /></label>
        <label>宽<NumberField :value="shape.w" @input="emit('patchShape', { w: num(($event.target as HTMLInputElement).value) })" /></label>
        <label>高<NumberField :value="shape.h" @input="emit('patchShape', { h: num(($event.target as HTMLInputElement).value) })" /></label>
      </div>
      <label class="block">文字<input class="field" maxlength="39" :value="shape.text ?? ''" @input="emit('patchShape', { text: ($event.target as HTMLInputElement).value })" /></label>
      <label class="block">SVG 图标
        <select class="field" :value="shape.icon ?? ''" @change="emit('patchShape', { icon: ($event.target as HTMLSelectElement).value })">
          <option value="">无</option>
          <option v-for="opt in iconChoices" :key="opt.id" :value="opt.id">{{ opt.name }}</option>
        </select>
      </label>
      <label class="block">LVGL 图标
        <select class="field" :value="lvglSymbolName(shape.symbol)" @change="emit('patchShape', { symbol: ($event.target as HTMLSelectElement).value })">
          <option value="">无</option>
          <option v-for="opt in LVGL_SYMBOLS" :key="opt.id" :value="opt.id">{{ opt.name }} {{ opt.id }}</option>
        </select>
      </label>
      <label class="block">字号<input class="field" :value="shape.font ?? 'default'" @input="emit('patchShape', { font: ($event.target as HTMLInputElement).value })" /></label>
      <label class="block">图标位置
        <select class="field" :value="shape.icon_pos ?? 'left'" @change="emit('patchShape', { icon_pos: ($event.target as HTMLSelectElement).value as 'left' | 'right' | 'top' | 'bottom' })">
          <option value="left">左右</option>
          <option value="right">右左</option>
          <option value="top">上下</option>
          <option value="bottom">下上</option>
        </select>
      </label>
      <div class="rounded border border-slate-700 p-2">
        <div class="mb-1 flex items-center justify-between gap-2">
          <span class="text-slate-300">图标样式</span>
          <span class="text-[10px] text-slate-500">留空跟随文字</span>
        </div>
        <label class="block">图标尺寸 px
          <NumberField
            min="0"
            :placeholder="symbolSizeHint(shape)"
            :value="shape.icon_size ?? ''"
            @input="emit('patchShape', { icon_size: ($event.target as HTMLInputElement).value === '' ? undefined : Math.max(0, num(($event.target as HTMLInputElement).value)) })"
          />
        </label>
        <ColorField label="图标颜色" :model-value="shape.icon_color ?? ''" @update="emit('patchShape', { icon_color: $event || undefined })" />
        <p class="mt-1 text-[11px] leading-relaxed text-slate-500">不填尺寸时跟随字号，不填颜色时跟随文字颜色。LVGL 里图标也是字体，这两个值分别映射到图标部分的字号与颜色。</p>
      </div>
      <ColorField label="文字颜色" :model-value="shape.color ?? '#FFFFFF'" @update="emit('patchShape', { color: $event })" />
      <ColorField label="底色" :model-value="shape.bg ?? ''" @update="emit('patchShape', { bg: $event })" />
      <label class="block">圆角<NumberField :value="shape.radius ?? 0" @input="emit('patchShape', { radius: num(($event.target as HTMLInputElement).value) })" /></label>
      <label class="block">边框宽<NumberField :value="shape.border_w ?? 0" @input="emit('patchShape', { border_w: num(($event.target as HTMLInputElement).value) })" /></label>
      <ColorField label="边框色" :model-value="shape.border_color ?? ''" @update="emit('patchShape', { border_color: $event })" />
      <label class="block">阴影宽<NumberField :value="shape.shadow?.width ?? 0" @input="emit('patchShape', { shadow: { ...shape.shadow, width: num(($event.target as HTMLInputElement).value) } })" /></label>
      <ColorField label="阴影色" :model-value="shape.shadow?.color ?? ''" @update="emit('patchShape', { shadow: { ...shape.shadow, color: $event } })" />
      <div class="grid grid-cols-2 gap-2">
        <label>阴影 ofs_x<NumberField :value="shape.shadow?.ofs_x ?? 0" @input="emit('patchShape', { shadow: { ...shape.shadow, ofs_x: num(($event.target as HTMLInputElement).value) } })" /></label>
        <label>阴影 ofs_y<NumberField :value="shape.shadow?.ofs_y ?? 0" @input="emit('patchShape', { shadow: { ...shape.shadow, ofs_y: num(($event.target as HTMLInputElement).value) } })" /></label>
      </div>
      <label class="block">类型
        <select class="field" :value="shape.action" @change="emit('patchShape', { action: ($event.target as HTMLSelectElement).value as 'page' | 'function' })">
          <option value="page">页面导航</option>
          <option value="function">功能</option>
        </select>
      </label>
      <label v-if="shape.action !== 'function'" class="block">跳转页面
        <select class="field" :value="shape.page ?? 'index'" @change="emit('patchShape', { page: ($event.target as HTMLSelectElement).value })">
          <option v-for="name in pages ?? []" :key="name" :value="name">{{ name }}</option>
        </select>
      </label>
      <label v-else class="block">功能 KEY
        <input class="field" maxlength="39" :value="shape.key ?? ''" placeholder="例如 CALL_NURSE" @input="emit('patchShape', { key: ($event.target as HTMLInputElement).value })" />
      </label>
      <label v-if="shape.action === 'function'" class="block">参数 JSON
        <textarea
          class="field editor-scrollbar h-28 font-mono"
          :value="shape.params ?? ''"
          placeholder='例如 {"floor":"3F","bed":"08"}'
          @input="emit('patchShape', { params: ($event.target as HTMLTextAreaElement).value })"
        />
      </label>
      <p v-if="shape.action === 'function' && paramsError(shape.params)" class="text-xs text-rose-300">{{ paramsError(shape.params) }}</p>
      <p class="text-xs text-slate-500">这里只占位。功能 KEY 和参数 JSON 由设备接线；参数以对象写入设备 JSON 的 params。</p>
    </template>
    <template v-else>
      <div class="grid grid-cols-2 gap-2">
        <label>x<NumberField :value="shape.x" @input="emit('patchShape', { x: num(($event.target as HTMLInputElement).value) })" /></label>
        <label>y<NumberField :value="shape.y" @input="emit('patchShape', { y: num(($event.target as HTMLInputElement).value) })" /></label>
        <label>宽<NumberField :value="shape.w" @input="emit('patchShape', { w: num(($event.target as HTMLInputElement).value) })" /></label>
        <label>高<NumberField :value="shape.h" @input="emit('patchShape', { h: num(($event.target as HTMLInputElement).value) })" /></label>
      </div>
      <ColorField v-if="shape.type !== 'image'" label="底色" :model-value="shape.bg ?? ''" @update="emit('patchShape', { bg: $event })" />
      <label v-if="shape.type === 'rect'" class="block">圆角<NumberField :value="shape.radius ?? 0" @input="emit('patchShape', { radius: num(($event.target as HTMLInputElement).value) })" /></label>
      <template v-if="shape.type !== 'image'">
        <label class="block">边框宽<NumberField :value="shape.border_w ?? 0" @input="emit('patchShape', { border_w: num(($event.target as HTMLInputElement).value) })" /></label>
        <ColorField label="边框色" :model-value="shape.border_color ?? ''" @update="emit('patchShape', { border_color: $event })" />
        <label class="block">阴影宽<NumberField :value="shape.shadow?.width ?? 0" @input="emit('patchShape', { shadow: { ...shape.shadow, width: num(($event.target as HTMLInputElement).value) } })" /></label>
        <ColorField label="阴影色" :model-value="shape.shadow?.color ?? ''" @update="emit('patchShape', { shadow: { ...shape.shadow, color: $event } })" />
        <div class="grid grid-cols-2 gap-2">
          <label>阴影 ofs_x<NumberField :value="shape.shadow?.ofs_x ?? 0" @input="emit('patchShape', { shadow: { ...shape.shadow, ofs_x: num(($event.target as HTMLInputElement).value) } })" /></label>
          <label>阴影 ofs_y<NumberField :value="shape.shadow?.ofs_y ?? 0" @input="emit('patchShape', { shadow: { ...shape.shadow, ofs_y: num(($event.target as HTMLInputElement).value) } })" /></label>
        </div>
      </template>
      <template v-else>
        <label class="block">src<input class="field" :value="shape.src" @input="emit('patchShape', { src: ($event.target as HTMLInputElement).value })" /></label>
        <label class="block">url<input class="field" :value="shape.url ?? ''" @input="emit('patchShape', { url: ($event.target as HTMLInputElement).value })" /></label>
        <ColorField label="染色" :model-value="shape.color ?? ''" @update="emit('patchShape', { color: $event })" />
        <label class="block">不透明度 0–100<NumberField min="0" max="100" placeholder="100" :value="shape.opa ?? ''" @input="emit('patchShape', { opa: ($event.target as HTMLInputElement).value === '' ? undefined : Math.max(0, Math.min(100, num(($event.target as HTMLInputElement).value))) })" /></label>
        <p class="text-xs text-slate-500">留空按原图显示。填写颜色后整张 PNG 染成这一种颜色，透明像素保持不动。不透明度缺省 100，0 为完全透明。可写 #RRGGBB 或 color.字段名。</p>
        <label class="btn inline-flex cursor-pointer">
          上传图片
          <input class="hidden" type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" @change="uploadImage" />
        </label>
        <div v-if="uploadMsg" class="text-xs text-slate-400">{{ uploadMsg }}</div>
      </template>
    </template>
    <label v-if="shape.type === 'rect' || shape.type === 'circle'" class="block">旋转角度
      <NumberField min="-180" max="180" step="1" :value="shape.rotate ?? 0" @input="emit('rotateShape', num(($event.target as HTMLInputElement).value))" />
    </label>
  </div>
  <div v-else-if="card && selection?.kind === 'card'" class="space-y-2 p-2.5 text-[11px]">
    <label class="flex items-center gap-2">锁定
      <input type="checkbox" :checked="!!card.locked" @change="emit('patchCard', { locked: ($event.target as HTMLInputElement).checked })" />
    </label>
    <div class="text-slate-400">卡片</div>
    <div class="grid grid-cols-2 gap-2">
      <label>x<NumberField :value="card.x" @input="emit('patchCard', { x: num(($event.target as HTMLInputElement).value) })" /></label>
      <label>y<NumberField :value="card.y" @input="emit('patchCard', { y: num(($event.target as HTMLInputElement).value) })" /></label>
      <label>宽<NumberField :value="card.w" @input="emit('patchCard', { w: num(($event.target as HTMLInputElement).value) })" /></label>
      <label>高<NumberField :value="card.h" @input="emit('patchCard', { h: num(($event.target as HTMLInputElement).value) })" /></label>
      <label>列<NumberField min="1" max="12" :value="card.cols ?? 1" @input="emit('patchCard', { cols: num(($event.target as HTMLInputElement).value) })" /></label>
      <label>行<NumberField min="1" max="24" :value="card.rows ?? 1" @input="emit('patchCard', { rows: num(($event.target as HTMLInputElement).value) })" /></label>
    </div>
    <label class="block">间距<NumberField :value="card.gap ?? 0" @input="emit('patchCard', { gap: num(($event.target as HTMLInputElement).value) })" /></label>
    <label class="block">列宽，逗号分隔，0 表示平分<input class="field" :value="(card.col_w ?? []).join(',')" @input="emit('patchCard', { col_w: list(($event.target as HTMLInputElement).value) })" /></label>
    <label class="block">行高，逗号分隔，0 表示平分<input class="field" :value="(card.row_h ?? []).join(',')" @input="emit('patchCard', { row_h: list(($event.target as HTMLInputElement).value) })" /></label>
    <ColorField label="底色，留空透明" :model-value="card.bg ?? ''" @update="emit('patchCard', { bg: $event })" />
    <label class="block">圆角<NumberField :value="card.radius ?? 0" @input="emit('patchCard', { radius: num(($event.target as HTMLInputElement).value) })" /></label>
    <label class="block">边框宽<NumberField :value="card.border_w ?? 0" @input="emit('patchCard', { border_w: num(($event.target as HTMLInputElement).value) })" /></label>
    <ColorField label="边框色" :model-value="card.border_color ?? ''" @update="emit('patchCard', { border_color: $event })" />
    <label class="block">阴影宽<NumberField :value="card.shadow?.width ?? 0" @input="emit('patchCard', { shadow: { ...card.shadow, width: num(($event.target as HTMLInputElement).value) } })" /></label>
    <ColorField label="阴影色" :model-value="card.shadow?.color ?? ''" @update="emit('patchCard', { shadow: { ...card.shadow, color: $event } })" />
    <div class="grid grid-cols-2 gap-2">
      <label>阴影 ofs_x<NumberField :value="card.shadow?.ofs_x ?? 0" @input="emit('patchCard', { shadow: { ...card.shadow, ofs_x: num(($event.target as HTMLInputElement).value) } })" /></label>
      <label>阴影 ofs_y<NumberField :value="card.shadow?.ofs_y ?? 0" @input="emit('patchCard', { shadow: { ...card.shadow, ofs_y: num(($event.target as HTMLInputElement).value) } })" /></label>
    </div>
  </div>
  <div v-else-if="item" class="space-y-2 p-2.5 text-[11px]">
    <div class="text-slate-400">{{ item.type }}</div>
    <div class="grid grid-cols-2 gap-2">
      <label>列<NumberField :value="item.col ?? 0" @input="emit('patchItem', { col: num(($event.target as HTMLInputElement).value) })" /></label>
      <label>行<NumberField :value="item.row ?? 0" @input="emit('patchItem', { row: num(($event.target as HTMLInputElement).value) })" /></label>
      <label>跨列<NumberField :value="item.colspan ?? 1" @input="emit('patchItem', { colspan: num(($event.target as HTMLInputElement).value) })" /></label>
      <label>跨行<NumberField :value="item.rowspan ?? 1" @input="emit('patchItem', { rowspan: num(($event.target as HTMLInputElement).value) })" /></label>
    </div>
    <label v-if="item.type === 'label'" class="block">文字<input class="field" maxlength="127" :value="item.text ?? ''" @input="emit('patchItem', { text: ($event.target as HTMLInputElement).value })" /></label>
    <template v-if="item.type !== 'label'">
      <label class="block">字段<input class="field" maxlength="39" :value="item.prop ?? ''" @input="emit('patchItem', { prop: ($event.target as HTMLInputElement).value })" /></label>
    </template>
    <template v-if="item.type === 'value'">
      <label class="block">标题<input class="field" maxlength="47" :value="item.title ?? ''" @input="emit('patchItem', { title: ($event.target as HTMLInputElement).value })" /></label>
      <label class="block">标题字体<input class="field" :value="item.title_font ?? ''" @input="emit('patchItem', { title_font: ($event.target as HTMLInputElement).value })" /></label>
      <ColorField label="标题颜色" :model-value="item.title_color ?? ''" @update="emit('patchItem', { title_color: $event })" />
      <label class="block">format<input class="field" :value="item.format ?? ''" @input="emit('patchItem', { format: ($event.target as HTMLInputElement).value })" /></label>
      <label class="block">遮罩符号<input class="field" maxlength="4" placeholder="如 *" :value="item.mask ?? ''" @input="emit('patchItem', { mask: ($event.target as HTMLInputElement).value })" /></label>
      <div class="grid grid-cols-2 gap-2">
        <label>从第几个字<NumberField min="1" placeholder="2" :value="item.mask_at ?? ''" @input="emit('patchItem', { mask_at: num(($event.target as HTMLInputElement).value) || undefined })" /></label>
        <label>遮罩字数<NumberField min="1" placeholder="1" :value="item.mask_n ?? ''" @input="emit('patchItem', { mask_n: num(($event.target as HTMLInputElement).value) || undefined })" /></label>
      </div>
      <p class="text-xs text-slate-500">填写符号后生效。缺省从第 2 个字起遮 1 个，例如赵一鸣显示为赵*鸣。</p>
      <div class="rounded border border-slate-700 p-2">
        <div class="mb-1 flex items-center justify-between gap-2">
          <span class="text-slate-300">字符替换</span>
          <button type="button" class="text-xs text-sky-300" @click="addReplaceRule()">+ 添加</button>
        </div>
        <p class="mb-2 text-[11px] leading-relaxed text-slate-500">按顺序逐条替换，先替换再遮罩。`\s` 表示一个空格，`\t` 表示制表符；替换值留空则删除该字符。</p>
        <div v-for="(rule, index) in item.replace ?? []" :key="index" class="mb-1.5 flex items-center gap-1">
          <input
            class="field mt-0 min-w-0 flex-1 font-mono"
            maxlength="16"
            placeholder="原文，如 ,"
            :value="rule.from"
            @input="patchReplaceRule(index, { from: ($event.target as HTMLInputElement).value })"
          />
          <span class="shrink-0 text-slate-500">→</span>
          <input
            class="field mt-0 min-w-0 flex-1 font-mono"
            maxlength="32"
            placeholder="替换为，如 \s"
            :value="rule.to"
            @input="patchReplaceRule(index, { to: ($event.target as HTMLInputElement).value })"
          />
          <button type="button" class="shrink-0 px-1 text-xs text-rose-300" title="删除这条" @click="removeReplaceRule(index)">×</button>
        </div>
        <p v-if="!(item.replace ?? []).length" class="text-[11px] text-slate-500">还没有规则。点「+ 添加」加一条。</p>
      </div>      <label class="block">左侧内边距<NumberField :value="item.pad_x ?? 0" @input="emit('patchItem', { pad_x: num(($event.target as HTMLInputElement).value) })" /></label>
      <label class="block">标题间距<NumberField :value="item.gap ?? 0" @input="emit('patchItem', { gap: num(($event.target as HTMLInputElement).value) })" /></label>
    </template>
    <template v-if="item.type === 'label' || item.type === 'value' || item.type === 'split'">
      <label class="block">字体<input class="field" :value="item.font ?? ''" @input="emit('patchItem', { font: ($event.target as HTMLInputElement).value })" /></label>
      <ColorField label="颜色" :model-value="item.color ?? ''" @update="emit('patchItem', { color: $event })" />
      <ColorField label="底色，留空透明" :model-value="item.bg ?? ''" @update="emit('patchItem', { bg: $event || undefined })" />
      <label class="block">{{ item.type === 'split' ? '块圆角' : '格子圆角' }}<NumberField :value="item.radius ?? 0" @input="emit('patchItem', { radius: num(($event.target as HTMLInputElement).value) || undefined })" /></label>
      <label v-if="item.type !== 'split'" class="flex items-center gap-2">粗体
        <input type="checkbox" :checked="item.bold === 1" @input="emit('patchItem', { bold: ($event.target as HTMLInputElement).checked ? 1 : 0 })" />
      </label>
    </template>
    <label v-if="item.type !== 'qrcode'" class="block">对齐
      <select class="field" :value="item.align ?? 'center'" @input="emit('patchItem', { align: ($event.target as HTMLSelectElement).value as HmiItem['align'] })">
        <option value="start">start</option>
        <option value="center">center</option>
        <option value="end">end</option>
      </select>
    </label>
    <template v-if="item.type === 'qrcode' && card">
      <p class="text-xs text-slate-500">边长 {{ qrSide(card, item) }}，取格子短边的 90%。</p>
    </template>
    <template v-if="item.type === 'split'">
      <label class="block">方向
        <select class="field" :value="item.flow === 'row' ? 'row' : 'column'" @input="patchSplitFlow(($event.target as HTMLSelectElement).value)">
          <option value="column">纵向</option>
          <option value="row">横向</option>
        </select>
      </label>
      <label class="block">文字方向
        <select class="field" :value="splitTextDir(item)" @input="patchSplitTextDir(($event.target as HTMLSelectElement).value)">
          <option value="horizontal">水平</option>
          <option value="vertical">竖直</option>
        </select>
      </label>
      <label class="block">分隔符<input class="field" maxlength="1" :value="item.split ?? ','" @input="emit('patchItem', { split: ($event.target as HTMLInputElement).value })" /></label>
      <label class="block">{{ splitItemHLabel(item) }}<NumberField :value="item.item_h ?? 73" @input="emit('patchItem', { item_h: num(($event.target as HTMLInputElement).value) })" /></label>
      <label v-if="item.flow === 'row' && splitTextDir(item) === 'horizontal'" class="block">最小宽度<NumberField :value="item.min_w ?? 73" @input="emit('patchItem', { min_w: num(($event.target as HTMLInputElement).value) })" /></label>
      <label class="block">块间距<NumberField :value="item.gap ?? 8" @input="emit('patchItem', { gap: num(($event.target as HTMLInputElement).value) })" /></label>
      <label class="block">块内边距<NumberField :value="item.pad ?? 0" @input="emit('patchItem', { pad: num(($event.target as HTMLInputElement).value) })" /></label>
      <ColorField label="默认底色" :model-value="item.default_color ?? '#7C7C7C'" @update="emit('patchItem', { default_color: $event })" />
      <p class="text-xs text-slate-500">每块底色按文字查页面颜色字典，没有则用默认底色。</p>
      <label class="flex items-center gap-2">显示图标
        <input type="checkbox" :checked="splitIconOn(item)" @change="emit('patchItem', { icon: ($event.target as HTMLInputElement).checked ? true : undefined })" />
      </label>
      <template v-if="splitIconOn(item)">
        <p class="text-xs text-slate-500">每块按替换后的文字查页面图标字典。没有对应图标时只显示文字。</p>
        <label class="block">图标位置
          <select class="field" :value="splitIconPos(item)" @change="emit('patchItem', { icon_pos: ($event.target as HTMLSelectElement).value === 'end' ? 'end' : undefined })">
            <option value="start">start</option>
            <option value="end">end</option>
          </select>
        </label>
        <label class="block">图标尺寸 px
          <NumberField
            min="0"
            :placeholder="String(fontPx(item.font))"
            :value="item.icon_size ?? ''"
            @input="emit('patchItem', { icon_size: ($event.target as HTMLInputElement).value === '' ? undefined : Math.max(0, num(($event.target as HTMLInputElement).value)) || undefined })"
          />
        </label>
        <ColorField label="图标颜色，留空跟随文字" :model-value="item.icon_color ?? ''" @update="emit('patchItem', { icon_color: $event || undefined })" />
      </template>
      <div class="rounded border border-slate-700 p-2">
        <div class="mb-1 flex items-center justify-between gap-2">
          <span class="text-slate-300">字符替换</span>
          <button type="button" class="text-xs text-sky-300" @click="addReplaceRule()">+ 添加</button>
        </div>
        <p class="mb-2 text-[11px] leading-relaxed text-slate-500">先按分隔符切分，再对每一块替换。`\s` 表示一个空格，`\t` 表示制表符；替换值留空则删除该字符。</p>
        <div v-for="(rule, index) in item.replace ?? []" :key="index" class="mb-1.5 flex items-center gap-1">
          <input
            class="field mt-0 min-w-0 flex-1 font-mono"
            maxlength="16"
            placeholder="原文，如 症"
            :value="rule.from"
            @input="patchReplaceRule(index, { from: ($event.target as HTMLInputElement).value })"
          />
          <span class="shrink-0 text-slate-500">→</span>
          <input
            class="field mt-0 min-w-0 flex-1 font-mono"
            maxlength="32"
            placeholder="替换为，如 \s"
            :value="rule.to"
            @input="patchReplaceRule(index, { to: ($event.target as HTMLInputElement).value })"
          />
          <button type="button" class="shrink-0 px-1 text-xs text-rose-300" title="删除这条" @click="removeReplaceRule(index)">×</button>
        </div>
        <p v-if="!(item.replace ?? []).length" class="text-[11px] text-slate-500">还没有规则。点「+ 添加」加一条。</p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.field { margin-top: 4px; width: 100%; border-radius: 6px; border: 1px solid rgb(255 255 255 / 0.15); background: rgb(255 255 255 / 0.08); padding: 6px 10px; font-size: 12px; color: rgb(241 245 249); outline: none; }
.field:focus { border-color: rgb(129 140 248 / 0.5); box-shadow: 0 0 0 1px rgb(129 140 248 / 0.3); }
.field option { background: #0f172a; color: #e2e8f0; }
</style>
