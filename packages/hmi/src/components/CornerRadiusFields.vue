<script setup lang="ts">
import { computed } from 'vue'
import { cornersEqual, resolveCornerRadii, type CornerRadii } from '../resolve'
import type { CornerRadiusFields } from '../types'
import NumberField from './NumberField.vue'

const props = defineProps<{
  node: CornerRadiusFields
}>()

const emit = defineEmits<{
  patch: [patch: CornerRadiusFields]
}>()

const corners = computed(() => resolveCornerRadii(props.node))

const unified = computed(() => (cornersEqual(corners.value) ? corners.value.tl : ''))

function clamp(value: string): number {
  const n = Number(value)
  return Number.isFinite(n) ? Math.max(0, n) : 0
}

function setUnified(value: string) {
  const n = clamp(value)
  emit('patch', {
    radius: n,
    radius_tl: undefined,
    radius_tr: undefined,
    radius_br: undefined,
    radius_bl: undefined,
  })
}

function setCorner(key: keyof Pick<CornerRadiusFields, 'radius_tl' | 'radius_tr' | 'radius_br' | 'radius_bl'>, value: string) {
  const current: CornerRadii = corners.value
  emit('patch', {
    radius: props.node.radius ?? current.tl,
    radius_tl: current.tl,
    radius_tr: current.tr,
    radius_br: current.br,
    radius_bl: current.bl,
    [key]: clamp(value),
  })
}
</script>

<template>
  <label class="block">圆角
    <NumberField min="0" :placeholder="unified === '' ? '混合' : undefined" :value="unified" @input="setUnified(($event.target as HTMLInputElement).value)" />
  </label>
  <div class="grid grid-cols-2 gap-2">
    <label>左上<NumberField min="0" :value="corners.tl" @input="setCorner('radius_tl', ($event.target as HTMLInputElement).value)" /></label>
    <label>右上<NumberField min="0" :value="corners.tr" @input="setCorner('radius_tr', ($event.target as HTMLInputElement).value)" /></label>
    <label>左下<NumberField min="0" :value="corners.bl" @input="setCorner('radius_bl', ($event.target as HTMLInputElement).value)" /></label>
    <label>右下<NumberField min="0" :value="corners.br" @input="setCorner('radius_br', ($event.target as HTMLInputElement).value)" /></label>
  </div>
  <p class="text-xs text-slate-500">默认四角相同。改统一圆角会同步四角；也可单独改某一角。</p>
</template>
