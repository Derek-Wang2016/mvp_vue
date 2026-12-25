export type Align = 'start' | 'center' | 'end'

export interface Shadow {
  width?: number
  color?: string
  ofs_x?: number
  ofs_y?: number
}

/** 四角圆角。未单独配置时回退到 radius。 */
export interface CornerRadiusFields {
  /** 统一圆角，像素。四角未单独设置时作为回退值。 */
  radius?: number
  /** 左上圆角，像素。缺省回退到 radius。 */
  radius_tl?: number
  /** 右上圆角，像素。缺省回退到 radius。 */
  radius_tr?: number
  /** 右下圆角，像素。缺省回退到 radius。 */
  radius_br?: number
  /** 左下圆角，像素。缺省回退到 radius。 */
  radius_bl?: number
}

export interface HmiRect extends CornerRadiusFields {
  type: 'rect' | 'circle'
  x: number
  y: number
  w: number
  h: number
  /** 绕中心旋转的角度，单位度；仅矩形和圆形使用 */
  rotate?: number
  bg?: string
  border_w?: number
  border_color?: string
  shadow?: Shadow
  locked?: boolean
  /** 叠放顺序。数字越大越靠上。缺省时按「先形状、后卡片」补齐。 */
  z?: number
}

export interface HmiLine {
  type: 'line'
  x1: number
  y1: number
  x2: number
  y2: number
  width?: number
  color?: string
  locked?: boolean
  /** 叠放顺序。数字越大越靠上。缺省时按「先形状、后卡片」补齐。 */
  z?: number
}

export interface HmiImage {
  type: 'image'
  x: number
  y: number
  w: number
  h: number
  src: string
  url?: string
  /** 整图染色。`#RRGGBB` 或 `color.字段`。留空则按原图显示。 */
  color?: string
  /** 不透明度，0–100。缺省 100。 */
  opa?: number
  locked?: boolean
  /** 叠放顺序。数字越大越靠上。缺省时按「先形状、后卡片」补齐。 */
  z?: number
}

/** 绝对定位的图标。field 用字段文本查字典；static 直接指定图标和颜色。 */
export interface HmiIconShape {
  type: 'icon'
  x: number
  y: number
  w: number
  h: number
  mode?: 'field' | 'static'
  prop?: string
  /** 静态图标：图标库 id，或一段 SVG。 */
  icon?: string
  color?: string
  locked?: boolean
  /** 叠放顺序。数字越大越靠上。缺省时按「先形状、后卡片」补齐。 */
  z?: number
}

/** 占位按钮。设备按 action 接线：page 切页，function 用 key 绑定功能。 */
export interface HmiButton {
  type: 'button'
  x: number
  y: number
  w: number
  h: number
  text?: string
  /** 图标库 id，或一段 SVG。设备 JSON 只保留展开后的 svg。 */
  icon?: string
  /** 功能按钮的 LVGL 内置图标，取 LV_SYMBOL_ 后面的名字，例如 CALL。与 svg 同时保留。 */
  symbol?: string
  color?: string
  font?: string
  /**
   * 图标独立尺寸，像素。留空时跟随文字字号（LVGL 图标也是字体，默认与文字同号）。
   * 设备端按这个值单独设置图标字号。
   */
  icon_size?: number
  /**
   * 图标独立颜色。`#RRGGBB` 或 `color.字段`。留空时跟随文字颜色 `color`。
   * 用于图标与文字需要不同色的场景。
   */
  icon_color?: string
  /** 图标相对文字的位置。left 左右，right 右左，top 上下，bottom 下上。 */
  icon_pos?: 'left' | 'right' | 'top' | 'bottom'
  bg?: string
  radius?: number
  border_w?: number
  border_color?: string
  shadow?: Shadow
  action: 'page' | 'function'
  /** action 为 page 时，跳转到的页面名。 */
  page?: string
  /** action 为 function 时，设备端用来接线的功能键。 */
  key?: string
  /** action 为 function 时的参数 JSON 文本。设备 JSON 里写成 params 对象。 */
  params?: string
  locked?: boolean
  /** 叠放顺序。数字越大越靠上。缺省时按「先形状、后卡片」补齐。 */
  z?: number
}

/** 功能块占位。设备按 key 和 params 自己完成这块区域里的功能。 */
export interface HmiBlock {
  type: 'block'
  x: number
  y: number
  w: number
  h: number
  bg?: string
  color?: string
  font?: string
  radius?: number
  border_w?: number
  border_color?: string
  shadow?: Shadow
  /** 设备用来识别功能的键。 */
  key?: string
  /** 参数 JSON 文本。设备 JSON 里写成对象。 */
  params?: string
  locked?: boolean
  /** 叠放顺序。数字越大越靠上。缺省时按「先形状、后卡片」补齐。 */
  z?: number
}

export type HmiShape = HmiRect | HmiLine | HmiImage | HmiIconShape | HmiButton | HmiBlock

export interface HmiItem {
  type: 'label' | 'value' | 'qrcode' | 'split'
  text?: string
  prop?: string
  title?: string
  title_font?: string
  title_color?: string
  font?: string
  bold?: number
  color?: string
  align?: Align
  format?: string
  /** 有值时，从 mask_at 起把 mask_n 个字符换成这个符号。 */
  mask?: string
  /** 从第几个字符开始遮罩，从 1 计，缺省 2。 */
  mask_at?: number
  /** 遮罩字符个数，缺省 1。 */
  mask_n?: number
  pad_x?: number
  gap?: number
  /** 格子底色。`#RRGGBB` 或 `color.字段`。留空透明，露出卡片底色。 */
  bg?: string
  col?: number
  row?: number
  colspan?: number
  rowspan?: number
  size?: number
  split?: string
  /** column 为纵向，row 为从左往右。缺省 column。 */
  flow?: 'column' | 'row'
  /**
   * 文字方向。缺省时：`flow` 为 `row` 视为竖直，其余视为水平。
   * `row` + `horizontal` 时块宽至少为 `min_w`，文字更宽则撑开，超出格子宽度后换行。
   */
  text_dir?: 'horizontal' | 'vertical'
  item_h?: number
  /** 横向且水平文字时的最小块宽，像素。缺省 73。文字更宽时块宽跟随文字。 */
  min_w?: number
  /** 块内沿对齐方向的内边距。竖直文字作用在上下，水平文字作用在左右。 */
  pad?: number
  /** 格子圆角，像素。缺省 0。split 时作用于内部每一块。 */
  radius?: number
  default_color?: string
  /** 为 true 时，每一块按替换后的文字查页面 icons 字典并显示图标。缺省关闭。 */
  icon?: boolean
  /** 图标相对文字的位置。start 在前，end 在后。水平文字对应左右，竖直文字对应上下。缺省 start。 */
  icon_pos?: 'start' | 'end'
  /** 图标边长，像素。留空跟随该格字号。 */
  icon_size?: number
  /** 图标颜色。`#RRGGBB`。留空跟随该格文字颜色。 */
  icon_color?: string
  /**
   * 字符替换表，按数组顺序逐条执行（前一条的结果进入后一条），设备端 LVGL 重绘时同样执行。
   * `from` 是待替换的字面文本，`to` 是替换结果，支持转义：`\s` 一个空格、`\t` 制表符、
   * `\n` 换行、`\\` 反斜杠本身。`to` 留空表示删除。`from` 为空则忽略该条。
   * 例：`[{ from: ',', to: '\\s\\s' }]` 把逗号换成两个空格。
   */
  replace?: HmiReplaceRule[]
}

/** 一条字符替换规则。`from` 为空则忽略。 */
export interface HmiReplaceRule {
  from: string
  /** 替换成什么。留空表示删除。 */
  to: string
}

export interface HmiCard extends CornerRadiusFields {
  x: number
  y: number
  w: number
  h: number
  bg?: string
  border_w?: number
  border_color?: string
  shadow?: Shadow
  cols?: number
  rows?: number
  gap?: number
  col_w?: number[]
  row_h?: number[]
  items: HmiItem[]
  locked?: boolean
  /** 叠放顺序。数字越大越靠上。缺省时按「先形状、后卡片」补齐。 */
  z?: number
}

/** 一屏画面。屏幕尺寸在文档根上，各页可有自己的背景。 */
export interface HmiPage {
  shapes: HmiShape[]
  cards: HmiCard[]
  /** 页面底色。`#RRGGBB`。 */
  bg?: string
  /** 铺满页面的本地路径，供设备端下载。网页预览在没有 url 时才用它。 */
  bgImage?: string
  /** 网页预览优先使用的图片地址。 */
  bgUrl?: string
  /** 背景图不透明度，0–100。缺省 100。 */
  bgOpa?: number
}

/** 编辑器文档。设备 JSON 保留 version、screen、colors、icons、pages。index 为启动页。 */
export interface HmiDocument {
  version: 3
  screen: { w: number; h: number }
  sample: Record<string, unknown>
  /** 按文字查颜色。图标和拆分块都用这份字典。 */
  colors: Record<string, string>
  /** 按文字查图标。值为图标库 id，或一段 LVGL SVG。 */
  icons: Record<string, string>
  /** 从开源库导入的系统图标。id → LVGL SVG。 */
  library: Record<string, string>
  /** 正在编辑的页面名。不写入设备 JSON。 */
  active: string
  pages: Record<string, HmiPage>
}

export function currentPage(doc: HmiDocument): HmiPage {
  const pages = doc.pages ?? {}
  return pages[doc.active] ?? pages.index ?? { shapes: [], cards: [] }
}

export type Selection =
  | { kind: 'shape'; index: number }
  | { kind: 'card'; index: number }
  | { kind: 'item'; card: number; index: number }

export const FONT_PX: Record<string, number> = {
  default: 28,
  status: 30,
  num_large: 47,
  num_huge: 84,
}

export const LIMITS = {
  lines: 16,
  tracks: 24,
  cols: 12,
  bindings: 40,
}
