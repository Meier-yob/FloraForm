import catalog from '../assets/flowers/catalog.json'
import { defaultRibbon, defaultWrapper, type RibbonSettings, type WrapperSettings } from './accessories'

export type FlowerId = 'rose' | 'gerbera' | 'lily' | 'carnation' | 'statice'
export type FlowerVariantId = `${FlowerId}:${string}`
export type FlowerCounts = Partial<Record<FlowerVariantId, number>>

export const retiredFlowerIds = ['tulip', 'daisy', 'sunflower', 'filler'] as const
export type RetiredFlowerId = (typeof retiredFlowerIds)[number]

export interface FlowerVariant {
  id: FlowerVariantId
  name: string
  color: string
  modelUrl: string
  thumbnailUrl: string
}

export interface FlowerDefinition {
  id: FlowerId
  name: string
  botanicalName: string
  maxCount: number
  variants: FlowerVariant[]
}

const models = import.meta.glob<string>('../assets/flowers/*.glb', { eager: true, query: '?url', import: 'default' })
const thumbnails = import.meta.glob<string>('../assets/flowers/*.png', { eager: true, query: '?url', import: 'default' })
export const maxStemsPerFlower = 40

export const flowerCatalog: FlowerDefinition[] = catalog.map((flower) => {
  const id = flower.id as FlowerId
  return {
    id,
    name: flower.name,
    botanicalName: flower.botanicalName,
    maxCount: maxStemsPerFlower,
    variants: flower.variants.map((variant) => {
      const asset = variant.asset ?? `${id}-${variant.id}`
      return {
        id: `${id}:${variant.id}`,
        name: variant.name,
        color: variant.color,
        modelUrl: models[`../assets/flowers/${asset}.glb`],
        thumbnailUrl: thumbnails[`../assets/flowers/${asset}.png`],
      }
    }),
  }
})

export function getFlowerCount(counts: FlowerCounts, { variants }: FlowerDefinition) {
  return variants.reduce((total, variant) => total + (counts[variant.id] ?? 0), 0)
}

export function getStemCount(counts: FlowerCounts) {
  return Object.values(counts).reduce<number>((total, count) => total + (count ?? 0), 0)
}

export function getSelectedFlowers(counts: FlowerCounts) {
  return flowerCatalog.flatMap((flower) => flower.variants.flatMap((variant) => {
    const count = counts[variant.id] ?? 0
    return count > 0 ? [{ flower, variant, count }] : []
  }))
}

export const stemLengthRange = { min: 70, max: 130, step: 5 } as const
export const flowerSpreadRange = { min: 0, max: 100, step: 1 } as const

export interface BouquetDesign {
  name: string
  counts: FlowerCounts
  wrapper: WrapperSettings
  ribbon: RibbonSettings
  stemLength: number
  flowerSpread: number
  rotation: number
}

export interface SavedBouquet extends BouquetDesign {
  id: string
  createdAt: string
  updatedAt: string
  retiredCounts?: Partial<Record<RetiredFlowerId, number>>
}

export const startingBouquet: BouquetDesign = {
  name: '',
  counts: Object.fromEntries(flowerCatalog.map(({ variants }) => [variants[0].id, 1])),
  wrapper: defaultWrapper,
  ribbon: defaultRibbon,
  stemLength: 100,
  flowerSpread: 50,
  rotation: 0,
}
