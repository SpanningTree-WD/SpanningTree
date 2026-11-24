/**
 * Render-ready model of a presentation. All inheritance (theme, master,
 * layout, placeholders, list styles, shape styles) is resolved by the parser,
 * so the renderer only draws what is described here.
 *
 * Coordinates and sizes are in points (1 pt = 12700 EMU). The slide is drawn
 * in a box of `deck.width × deck.height` points and scaled to the screen.
 */

/** CSS color string, e.g. `rgba(12, 34, 56, 0.5)` */
export type Color = string

/** Reference to a binary part inside the package (image, video, audio, font). */
export interface MediaRef {
  part: string
  contentType: string
}

export interface Rect {
  l: number
  t: number
  r: number
  b: number
}

export interface GradientStop {
  pos: number // 0..1
  color: Color
}

export interface ImageEffects {
  alpha?: number
  grayscale?: boolean
  /** brightness/contrast in -1..1 */
  bright?: number
  contrast?: number
  duotone?: [Color, Color]
  /** remove pixels close to this color (a:clrChange to transparent) */
  colorKey?: Color
  biLevel?: number
}

export type Fill =
  | { type: 'none' }
  | { type: 'solid'; color: Color }
  | {
      type: 'gradient'
      kind: 'linear'
      stops: GradientStop[]
      /** degrees, clockwise from the positive x axis (DrawingML convention) */
      angle: number
      scaled: boolean
      rotWithShape: boolean
    }
  | {
      type: 'gradient'
      kind: 'circle' | 'rect' | 'shape'
      stops: GradientStop[]
      /** focus rectangle as fractions of the shape box (fillToRect) */
      focus: Rect
      rotWithShape: boolean
    }
  | {
      type: 'image'
      src: MediaRef
      /** source crop as fractions (positive crops in, negative extends) */
      crop: Rect
      mode: 'stretch' | 'tile'
      /** stretch target rect as fractions of the box (a:fillRect) */
      fillRect: Rect
      tile?: { tx: number; ty: number; sx: number; sy: number; flip: string; align: string }
      effects: ImageEffects
      rotWithShape: boolean
    }
  | { type: 'pattern'; preset: string; fg: Color; bg: Color }
  /** use the fill of the nearest group ancestor */
  | { type: 'group' }

export interface LineEnd {
  type: 'triangle' | 'stealth' | 'diamond' | 'oval' | 'arrow'
  w: 'sm' | 'med' | 'lg'
  len: 'sm' | 'med' | 'lg'
}

export interface Line {
  fill: Fill
  width: number // pt
  /** preset dash name or custom dash pattern as multiples of the line width */
  dash: string | number[]
  cap: 'flat' | 'round' | 'square'
  join: 'round' | 'bevel' | 'miter'
  compound: 'sng' | 'dbl' | 'thickThin' | 'thinThick' | 'tri'
  head?: LineEnd
  tail?: LineEnd
}

export interface Shadow {
  color: Color
  blur: number // pt
  dist: number // pt
  dir: number // degrees
  sx: number
  sy: number
  inner?: boolean
}

export interface Effects {
  shadow?: Shadow
  innerShadow?: Shadow
  glow?: { radius: number; color: Color }
  softEdge?: number
  reflection?: { blur: number; startA: number; endA: number; endPos: number; dist: number }
}

export interface GeoPath {
  /** SVG path data in shape-local points */
  d: string
  fill: 'norm' | 'none' | 'lighten' | 'lightenLess' | 'darken' | 'darkenLess'
  stroke: boolean
}

export interface Geometry {
  paths: GeoPath[]
  /** text rectangle in shape-local points */
  textRect: Rect
  preset?: string
}

export type Action =
  | { kind: 'url'; url: string }
  | { kind: 'slide'; index: number }
  | { kind: 'jump'; to: 'next' | 'prev' | 'first' | 'last' | 'end' | 'lastViewed' }
  | { kind: 'media' }
  | { kind: 'none' }

export interface TextFont {
  latin?: string
  ea?: string
  cs?: string
  sym?: string
}

export interface RunProps {
  size: number // pt
  bold: boolean
  italic: boolean
  underline: string // 'none' | 'sng' | 'dbl' | 'heavy' | 'dotted' | 'dash' | 'wavy' | ...
  underlineColor?: Color
  strike: 'noStrike' | 'sngStrike' | 'dblStrike'
  baseline: number // percent, positive = superscript
  caps: 'none' | 'all' | 'small'
  spacing: number // pt, letter spacing
  fill: Fill
  highlight?: Color
  font: TextFont
  outline?: Line
  shadow?: Shadow
  glow?: { radius: number; color: Color }
  lang?: string
  rtl?: boolean
}

export type TextRun =
  | { kind: 'text'; text: string; props: RunProps; action?: Action }
  | { kind: 'break'; props: RunProps }
  | { kind: 'field'; field: string; text: string; props: RunProps; action?: Action }

export type Bullet =
  | { type: 'none' }
  | { type: 'char'; char: string; font?: string; color?: Color; size?: { pct?: number; pts?: number } }
  | { type: 'num'; text: string; font?: string; color?: Color; size?: { pct?: number; pts?: number } }
  | { type: 'image'; src: MediaRef; size?: { pct?: number; pts?: number } }

export interface Spacing {
  pct?: number // 1 = 100 %
  pts?: number
}

export interface Paragraph {
  align: 'l' | 'ctr' | 'r' | 'just' | 'dist' | 'justLow' | 'thaiDist'
  level: number
  marL: number // pt
  indent: number // pt
  lineSpacing: Spacing
  spaceBefore: Spacing
  spaceAfter: Spacing
  bullet: Bullet
  rtl: boolean
  defTab: number // pt
  tabs: { pos: number; align: string }[]
  runs: TextRun[]
  /** properties of the paragraph end mark, which sets the height of empty lines */
  endProps: RunProps
  fontAlign: string
  /** paragraph index inside the text body; animation build targets use it */
  index: number
}

export interface TextBody {
  insets: Rect // pt
  anchor: 't' | 'ctr' | 'b' | 'just' | 'dist'
  anchorCtr: boolean
  wrap: boolean
  vert: 'horz' | 'vert' | 'vert270' | 'wordArtVert' | 'eaVert' | 'mongolianVert' | 'wordArtVertRtl'
  rot: number
  upright: boolean
  autofit: { type: 'none' | 'norm' | 'shape'; fontScale: number; lnSpcReduction: number }
  columns: { count: number; spacing: number }
  warp?: string
  paragraphs: Paragraph[]
}

interface ElementBase {
  /** shape id (cNvPr/@id); prefixed with `m:`/`l:` for master/layout shapes */
  id: string
  name: string
  descr?: string
  x: number
  y: number
  w: number
  h: number
  rot: number
  flipH: boolean
  flipV: boolean
  hidden: boolean
  action?: Action
  hoverAction?: Action
  placeholder?: { type: string; idx?: string }
  /** only shown when the presenter is in this orientation (slides added in code, e.g. intro slides) */
  orient?: 'portrait' | 'landscape'
}

export interface ShapeElement extends ElementBase {
  kind: 'shape'
  geometry?: Geometry
  fill: Fill
  line?: Line
  effects: Effects
  text?: TextBody
  connector: boolean
}

export interface MediaInfo {
  kind: 'video' | 'audio'
  src?: MediaRef
  /** linked media that lives outside the package (online video). Not played. */
  externalUrl?: string
  loop: boolean
  /** trim and fades in ms */
  trimStart: number
  trimEnd: number
  volume: number
  hideWhenStopped: boolean
  fullScreen: boolean
}

export interface PictureElement extends ElementBase {
  kind: 'picture'
  src?: MediaRef
  crop: Rect
  effects: Effects
  imageEffects: ImageEffects
  geometry?: Geometry
  line?: Line
  fill: Fill
  media?: MediaInfo
  tile?: Fill
}

export interface GroupElement extends ElementBase {
  kind: 'group'
  fill: Fill
  effects: Effects
  children: SlideElement[]
}

export interface TableCell {
  text?: TextBody
  fill: Fill
  borders: { l?: Line; r?: Line; t?: Line; b?: Line; tl2br?: Line; bl2tr?: Line }
  gridSpan: number
  rowSpan: number
  hMerge: boolean
  vMerge: boolean
  margins: Rect
  anchor: 't' | 'ctr' | 'b'
  vert: TextBody['vert']
}

export interface TableElement extends ElementBase {
  kind: 'table'
  columns: number[]
  rows: { h: number; cells: TableCell[] }[]
  effects: Effects
}

export interface ChartSeries {
  name: string
  color: Color
  line?: Line
  values: (number | null)[]
  xValues?: (number | null)[]
  /** per-point colors (pie slices, varyColors) */
  pointColors?: (Color | undefined)[]
  marker?: { symbol: string; size: number; color: Color }
  labels?: boolean
  bubbleSizes?: (number | null)[]
}

export interface ChartModel {
  type: 'bar' | 'line' | 'pie' | 'doughnut' | 'area' | 'scatter' | 'radar' | 'bubble' | 'unsupported'
  barDir: 'col' | 'bar'
  grouping: 'clustered' | 'stacked' | 'percentStacked' | 'standard'
  categories: string[]
  series: ChartSeries[]
  title?: TextBody
  legend?: { pos: 'r' | 'l' | 't' | 'b' | 'tr' }
  holeSize: number
  firstSliceAngle: number
  gapWidth: number
  overlap: number
  valueAxis: { min?: number; max?: number; gridlines: boolean; numFmt?: string; visible: boolean; color: Color; fontSize: number }
  categoryAxis: { visible: boolean; color: Color; fontSize: number }
  dataLabels: { show: boolean; showPercent: boolean; showValue: boolean; showCategory: boolean; fontSize: number; color: Color }
  plotFill: Fill
  chartFill: Fill
  textColor: Color
  fontFamily?: string
  smooth: boolean
  /** a chart type the renderer cannot draw; shows its cached fallback image if any */
  fallback?: MediaRef
}

export interface ChartElement extends ElementBase {
  kind: 'chart'
  chart: ChartModel
}

export type SlideElement = ShapeElement | PictureElement | GroupElement | TableElement | ChartElement

// ---------- animation ----------

export interface AnimTarget {
  shapeId: string
  /** paragraph range for text builds */
  paragraphs?: [number, number]
  /** background of a shape only (bg build) */
  background?: boolean
}

export type AnimBehavior =
  | { type: 'set'; target: AnimTarget; attr: string; to: string; begin: number; dur: number }
  | {
      type: 'anim'
      target: AnimTarget
      attr: string
      /** keyframes: time 0..1, value formula string */
      keys: { t: number; v: string; fmla?: string }[]
      from?: string
      to?: string
      by?: string
      calcmode: 'lin' | 'discrete' | 'fmla'
      valueType: 'num' | 'clr' | 'str'
      additive: boolean
      begin: number
      dur: number
      accel: number
      decel: number
      autoRev: boolean
      repeat: number
      /** cTn time filter, e.g. "0,0; .5,1; 1,0" */
      tmFilter?: string
    }
  | {
      type: 'effect'
      target: AnimTarget
      transition: 'in' | 'out' | 'none'
      filter: string
      begin: number
      dur: number
      accel: number
      decel: number
      autoRev: boolean
      repeat: number
      /** cTn time filter, e.g. "0,0; .5,1; 1,0" */
      tmFilter?: string
    }
  | {
      type: 'motion'
      target: AnimTarget
      path: string
      origin: 'parent' | 'layout'
      pathEditMode: string
      relative: boolean
      begin: number
      dur: number
      accel: number
      decel: number
      autoRev: boolean
      repeat: number
    }
  | { type: 'rotate'; target: AnimTarget; by: number; from?: number; to?: number; begin: number; dur: number; accel: number; decel: number; autoRev: boolean; repeat: number }
  | {
      type: 'scale'
      target: AnimTarget
      by?: [number, number]
      from?: [number, number]
      to?: [number, number]
      begin: number
      dur: number
      accel: number
      decel: number
      autoRev: boolean
      repeat: number
      /** cTn time filter, e.g. "0,0; .5,1; 1,0" */
      tmFilter?: string
    }
  | {
      type: 'color'
      target: AnimTarget
      attr: string
      from?: Color
      to?: Color
      by?: { space: 'hsl' | 'rgb'; h?: number; s?: number; l?: number; r?: number; g?: number; b?: number }
      begin: number
      dur: number
      accel: number
      decel: number
      autoRev: boolean
      repeat: number
    }
  | { type: 'media'; target: AnimTarget; command: 'play' | 'pause' | 'stop' | 'togglePause'; begin: number }

/** One effect as shown in PowerPoint's animation pane. */
export interface AnimEffect {
  presetClass: 'entr' | 'exit' | 'emph' | 'path' | 'verb' | 'mediacall' | 'unknown'
  presetId: number
  /** start time relative to the start of its click step, ms */
  begin: number
  /** total duration including repeats, ms */
  dur: number
  behaviors: AnimBehavior[]
  targets: AnimTarget[]
}

/** Everything that happens on one click (or automatically). */
export interface AnimStep {
  /** step starts automatically after the previous one (After Previous / With Previous at the start) */
  auto: boolean
  /** delay before an auto step starts, ms */
  delay: number
  effects: AnimEffect[]
  duration: number
}

export interface InteractiveSequence {
  /** shape whose click starts this sequence */
  triggerShapeId: string
  steps: AnimStep[]
}

export interface SlideTiming {
  steps: AnimStep[]
  interactive: InteractiveSequence[]
  /** shapes that start hidden because their first effect is an entrance */
  initiallyHidden: AnimTarget[]
}

export interface Transition {
  type: string
  /** direction / variant, e.g. 'l', 'r', 'u', 'd', 'in', 'out', 'horz', 'vert' */
  dir?: string
  variant?: string
  dur: number // ms
  thruBlack?: boolean
}

export interface SlideModel {
  index: number
  /** 1-based number shown by slide number fields */
  number: number
  hidden: boolean
  background: Fill
  elements: SlideElement[]
  transition?: Transition
  timing: SlideTiming
  advanceOnClick: boolean
  advanceAfterMs?: number
  partName: string
}

export interface EmbeddedFont {
  typeface: string
  style: 'regular' | 'bold' | 'italic' | 'boldItalic'
  src: MediaRef
}

export interface DeckModel {
  width: number
  height: number
  slides: SlideModel[]
  show: { loop: boolean; kiosk: boolean; useTimings: boolean; showAnimation: boolean }
  /** typefaces referenced anywhere in the deck */
  fonts: string[]
  embeddedFonts: EmbeddedFont[]
  warnings: string[]
}
