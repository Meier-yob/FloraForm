export const wrapperKinds = {
  kraft: { label: 'Kraft paper', color: '#c5a180' },
  korean: { label: 'Korean-style wrapping paper', color: '#e8b9aa' },
  transparent: { label: 'Transparent wrapping', color: '#eff6f4' },
  matte: { label: 'Matte wrapping paper', color: '#96a994' },
  tissue: { label: 'Tissue paper', color: '#d7c7e5' },
} as const

export const ribbonStyles = {
  classic: 'Classic bow',
  double: 'Double bow',
  knot: 'Simple knot',
  twine: 'Natural twine',
} as const

export type WrapperKind = keyof typeof wrapperKinds
export type RibbonStyle = keyof typeof ribbonStyles

export interface WrapperSettings {
  kind: WrapperKind | 'none'
  color: string
  size: number
  height: number
  rotation: number
}

export interface RibbonSettings {
  style: RibbonStyle | 'none'
  color: string
  size: number
}

export const wrapperRanges = {
  size: { min: 70, max: 145, step: 1 },
  height: { min: 65, max: 135, step: 1 },
  rotation: { min: 0, max: 360, step: 1 },
} as const

export const ribbonSizeRange = { min: 55, max: 160, step: 1 } as const

export const defaultWrapper: WrapperSettings = {
  kind: 'korean',
  color: wrapperKinds.korean.color,
  size: 100,
  height: 100,
  rotation: 0,
}

export const defaultRibbon: RibbonSettings = { style: 'classic', color: '#e6afa7', size: 100 }

export const accessoryColors = [
  { label: 'Ivory', color: '#eee5ce' },
  { label: 'Blush', color: '#e6afa7' },
  { label: 'Sage', color: '#9aac8e' },
  { label: 'Kraft', color: '#c5a180' },
  { label: 'Lilac', color: '#d7c7e5' },
  { label: 'Forest', color: '#395445' },
] as const

export function applyWrapperPreset(kind: WrapperKind): Pick<WrapperSettings, 'kind' | 'color'> {
  const { color } = wrapperKinds[kind]
  return { kind, color }
}

export function sameSettings<T extends object>(left: T, right: T) {
  return left === right || (Object.keys(left) as (keyof T)[]).every((key) => left[key] === right[key])
}

function readColor(value: unknown, fallback: string) {
  return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value) ? value.toLowerCase() : fallback
}

function readNumber(value: unknown, range: { min: number; max: number }, fallback: number) {
  return typeof value === 'number' && Number.isInteger(value) && value >= range.min && value <= range.max ? value : fallback
}

export function readWrapper(value: unknown): WrapperSettings {
  // Older bouquets stored a single wrapper color as the whole accessory.
  if (value === 'kraft') return { ...defaultWrapper, ...applyWrapperPreset('kraft') }
  if (value === 'blush') return { ...defaultWrapper, ...applyWrapperPreset('korean'), color: '#ebc5c0' }
  if (value === 'sage') return { ...defaultWrapper, ...applyWrapperPreset('matte'), color: '#a4b494' }
  if (!value || typeof value !== 'object') return defaultWrapper

  const settings = value as Partial<WrapperSettings>
  const kind = typeof settings.kind === 'string' && Object.hasOwn(wrapperKinds, settings.kind) ? settings.kind as WrapperKind : 'none'
  const defaults = kind === 'none' ? defaultWrapper : { ...defaultWrapper, ...applyWrapperPreset(kind) }
  return {
    kind,
    color: readColor(settings.color, defaults.color),
    size: readNumber(settings.size, wrapperRanges.size, defaults.size),
    height: readNumber(settings.height, wrapperRanges.height, defaults.height),
    rotation: readNumber(settings.rotation, wrapperRanges.rotation, defaults.rotation),
  }
}

export function readRibbon(value: unknown): RibbonSettings {
  if (value === 'none') return { ...defaultRibbon, style: 'none' }
  if (value === 'cream') return { ...defaultRibbon, color: '#eee5ce' }
  if (value === 'sage') return { ...defaultRibbon, color: '#9aac8e' }
  if (!value || typeof value !== 'object') return defaultRibbon

  const settings = value as Partial<RibbonSettings>
  const style = settings.style === 'none' || (typeof settings.style === 'string' && Object.hasOwn(ribbonStyles, settings.style)) ? settings.style : defaultRibbon.style
  return {
    style,
    color: readColor(settings.color, defaultRibbon.color),
    size: readNumber(settings.size, ribbonSizeRange, defaultRibbon.size),
  }
}
