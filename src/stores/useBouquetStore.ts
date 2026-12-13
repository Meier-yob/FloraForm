import { create } from 'zustand'
import { sameSettings, type RibbonSettings, type WrapperSettings } from '../types/accessories'
import { getFlowerCount, startingBouquet, type BouquetDesign, type FlowerDefinition, type FlowerVariant, type FlowerVariantId } from '../types/bouquet'

type EditGroup = 'name' | 'stemLength' | 'flowerSpread' | 'rotation' | `wrapper:${keyof WrapperSettings}` | `ribbon:${keyof RibbonSettings}`

interface BouquetStore {
  draft: BouquetDesign
  baseline: BouquetDesign
  past: BouquetDesign[]
  future: BouquetDesign[]
  editGroup: EditGroup | null
  loadBouquet: (design: BouquetDesign) => void
  updateBouquet: (patch: Partial<BouquetDesign>, group?: EditGroup) => void
  updateWrapper: (patch: Partial<WrapperSettings>, field?: keyof WrapperSettings) => void
  updateRibbon: (patch: Partial<RibbonSettings>, field?: keyof RibbonSettings) => void
  setStemCount: (flower: FlowerDefinition, variant: FlowerVariant, change: number | ((current: number) => number)) => void
  recolorStem: (flower: FlowerDefinition, from: FlowerVariantId, to: FlowerVariantId) => void
  finishEdit: () => void
  undo: () => void
  redo: () => void
  reset: () => void
}

function applyEdit(state: BouquetStore, patch: Partial<BouquetDesign>, group?: EditGroup) {
  const keys = Object.keys(patch) as Array<keyof BouquetDesign>
  if (keys.every((key) => patch[key] === state.draft[key])) return state

  return {
    draft: { ...state.draft, ...patch },
    past: group && state.editGroup === group ? state.past : [...state.past.slice(-59), state.draft],
    future: [],
    editGroup: group ?? null,
  }
}

export const useBouquetStore = create<BouquetStore>((set) => ({
  draft: startingBouquet,
  baseline: startingBouquet,
  past: [],
  future: [],
  editGroup: null,
  loadBouquet: (design) => set({ draft: design, baseline: design, past: [], future: [], editGroup: null }),
  updateBouquet: (patch, group) => set((state) => applyEdit(state, patch, group)),
  updateWrapper: (patch, field) => set((state) => {
    const wrapper = { ...state.draft.wrapper, ...patch }
    return sameSettings(wrapper, state.draft.wrapper) ? state : applyEdit(state, { wrapper }, field ? `wrapper:${field}` : undefined)
  }),
  updateRibbon: (patch, field) => set((state) => {
    const ribbon = { ...state.draft.ribbon, ...patch }
    return sameSettings(ribbon, state.draft.ribbon) ? state : applyEdit(state, { ribbon }, field ? `ribbon:${field}` : undefined)
  }),
  setStemCount: (flower, variant, change) => set((state) => {
    const current = state.draft.counts[variant.id] ?? 0
    const requested = typeof change === 'function' ? change(current) : change
    if (!Number.isFinite(requested)) return state

    const limit = flower.maxCount - getFlowerCount(state.draft.counts, flower) + current
    const next = Math.min(limit, Math.max(0, Math.floor(requested)))
    if (next === current) return state

    const counts = { ...state.draft.counts }
    if (next === 0) delete counts[variant.id]
    else counts[variant.id] = next
    return applyEdit(state, { counts })
  }),
  recolorStem: (flower, from, to) => set((state) => {
    const count = state.draft.counts[from] ?? 0
    if (from === to || count === 0 || !flower.variants.some(({ id }) => id === from) || !flower.variants.some(({ id }) => id === to)) return state

    const counts = { ...state.draft.counts }
    if (count === 1) delete counts[from]
    else counts[from] = count - 1
    counts[to] = (counts[to] ?? 0) + 1
    return applyEdit(state, { counts })
  }),
  finishEdit: () => set((state) => state.editGroup === null ? state : { editGroup: null }),
  undo: () => set((state) => {
    const previous = state.past.at(-1)
    if (!previous) return state

    return { draft: previous, past: state.past.slice(0, -1), future: [state.draft, ...state.future], editGroup: null }
  }),
  redo: () => set((state) => {
    const [next, ...remaining] = state.future
    if (!next) return state

    return { draft: next, past: [...state.past, state.draft], future: remaining, editGroup: null }
  }),
  reset: () => set((state) => {
    const { counts, wrapper, ribbon, stemLength, flowerSpread, rotation } = state.baseline
    return applyEdit(state, { counts, wrapper, ribbon, stemLength, flowerSpread, rotation })
  }),
}))
