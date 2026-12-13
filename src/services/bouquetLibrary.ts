import { readRibbon, readWrapper } from '../types/accessories'
import { flowerCatalog, flowerSpreadRange, getFlowerCount, retiredFlowerIds, startingBouquet, stemLengthRange, type FlowerCounts, type SavedBouquet } from '../types/bouquet'

function userLibraryPrefix(userId: string) {
  return `floraform:bouquets:v1:${encodeURIComponent(userId)}:`
}

function readDesign(value: unknown, id: string): SavedBouquet | null {
  if (!value || typeof value !== 'object') return null

  const bouquet = value as Partial<SavedBouquet>
  if (
    bouquet.id !== id || typeof bouquet.name !== 'string' ||
    typeof bouquet.createdAt !== 'string' || !Number.isFinite(Date.parse(bouquet.createdAt)) ||
    typeof bouquet.updatedAt !== 'string' || !Number.isFinite(Date.parse(bouquet.updatedAt)) ||
    !bouquet.counts || typeof bouquet.counts !== 'object'
  ) return null

  const storedCounts: Partial<Record<string, unknown>> = bouquet.counts
  const counts: FlowerCounts = {}
  for (const flower of flowerCatalog) {
    const hasVariantCounts = flower.variants.some(({ id }) => Object.hasOwn(storedCounts, id))
    if (!hasVariantCounts) {
      const count = storedCounts[flower.id] ?? 0
      if (typeof count !== 'number' || !Number.isInteger(count) || count < 0 || count > flower.maxCount) return null
      if (count > 0) counts[flower.variants[0].id] = count
      continue
    }

    for (const { id } of flower.variants) {
      const count = storedCounts[id] ?? 0
      if (typeof count !== 'number' || !Number.isInteger(count) || count < 0 || count > flower.maxCount) return null
      if (count > 0) counts[id] = count
    }
    if (getFlowerCount(counts, flower) > flower.maxCount) return null
  }

  // Keep older flower selections in the saved record even though their models are retired.
  const retiredCounts: NonNullable<SavedBouquet['retiredCounts']> = {}
  for (const id of retiredFlowerIds) {
    const count = bouquet.retiredCounts?.[id] ?? storedCounts[id]
    if (typeof count === 'number' && Number.isInteger(count) && count > 0) retiredCounts[id] = count
  }

  const { wrapper, ribbon, stemLength, flowerSpread, rotation } = bouquet
  return {
    id,
    name: bouquet.name,
    createdAt: bouquet.createdAt,
    updatedAt: bouquet.updatedAt,
    counts,
    ...(Object.keys(retiredCounts).length > 0 ? { retiredCounts } : {}),
    wrapper: readWrapper(wrapper),
    ribbon: readRibbon(ribbon),
    stemLength: typeof stemLength === 'number' && stemLength >= stemLengthRange.min && stemLength <= stemLengthRange.max ? stemLength : startingBouquet.stemLength,
    flowerSpread: typeof flowerSpread === 'number' && flowerSpread >= flowerSpreadRange.min && flowerSpread <= flowerSpreadRange.max ? flowerSpread : startingBouquet.flowerSpread,
    rotation: typeof rotation === 'number' && rotation >= 0 && rotation <= 360 ? rotation : startingBouquet.rotation,
  }
}

export function listSavedBouquets(userId: string) {
  const prefix = userLibraryPrefix(userId)
  const bouquets: SavedBouquet[] = []

  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index)
    if (!key?.startsWith(prefix)) continue

    const bouquet = readSavedBouquet(userId, key.slice(prefix.length))
    if (bouquet) bouquets.push(bouquet)
  }

  return bouquets.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export function readSavedBouquet(userId: string, id: string) {
  const entry = localStorage.getItem(`${userLibraryPrefix(userId)}${id}`)
  if (!entry) return null

  try {
    return readDesign(JSON.parse(entry), id)
  } catch {
    return null
  }
}

export function saveBouquet(userId: string, bouquet: SavedBouquet) {
  localStorage.setItem(`${userLibraryPrefix(userId)}${bouquet.id}`, JSON.stringify(bouquet))
}
