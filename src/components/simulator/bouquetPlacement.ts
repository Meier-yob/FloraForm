import { getSelectedFlowers, type FlowerCounts, type FlowerId, type FlowerVariant } from '../../types/bouquet'
import hulls from '../../assets/flowers/collision-hulls.json'

export type BouquetPoint = [number, number, number]
export interface StemPlacement { base: BouquetPoint; tip: BouquetPoint; turn: number }
export interface FlowerGroup { flowerId: FlowerId; variant: FlowerVariant; stems: StemPlacement[] }

export const plateCenter: BouquetPoint = [0, -1.55, 0]
export const plateHeight = 0.17
export const foamHeight = 0.16
export const foamRadius = 0.29
export const bouquetPivot: BouquetPoint = [plateCenter[0], plateCenter[1] + plateHeight / 2 + foamHeight, plateCenter[2]]

const goldenAngle = Math.PI * (3 - Math.sqrt(5))
const collision = hulls as Record<string, { blooms: number[][] }>
const roleOrder: Record<FlowerId, number> = { lily: 0, rose: 1, gerbera: 2, carnation: 3, statice: 4 }
const modelWidth: Record<FlowerId, number> = { lily: 1, rose: 2.35, gerbera: 2.35, carnation: 2.35, statice: 1.78 }

function bloomSize(id: FlowerId, variant: FlowerVariant, length: number) {
  const blooms = collision[variant.id].blooms
  const width = id === 'lily' ? length : modelWidth[id]
  const radius = Math.max(...blooms.map(([x0, , z0, x1, , z1]) => Math.hypot(Math.max(Math.abs(x0), Math.abs(x1)), Math.max(Math.abs(z0), Math.abs(z1))))) * width
  const low = Math.min(...blooms.map((box) => box[1]))
  const high = Math.max(...blooms.map((box) => box[4]))
  return { radius: Math.max(0.12, radius * 0.8), center: (low + high) * 0.5 * length, depth: (high - low) * length * 0.43 }
}

/** Stable phyllotaxis, separated with species-sized bloom volumes. */
export function arrangeBouquet(counts: FlowerCounts, stemLength: number, flowerSpread: number): FlowerGroup[] {
  const groups = getSelectedFlowers(counts).map(({ flower, variant, count }) => ({ flowerId: flower.id, variant, count, stems: [] as StemPlacement[] }))
  const ordered = groups.flatMap((group) => Array.from({ length: group.count }, (_, ordinal) => ({ group, ordinal })))
    .sort((a, b) => roleOrder[a.group.flowerId] - roleOrder[b.group.flowerId] || a.ordinal - b.ordinal || a.group.variant.id.localeCompare(b.group.variant.id))
  const occupied: Array<{ x: number; y: number; z: number; radius: number; depth: number }> = []
  const scale = stemLength / 100
  const spread = 0.74 + flowerSpread / 100 * 0.72
  let area = 0

  for (const [index, { group, ordinal }] of ordered.entries()) {
    const role = group.flowerId
    const seed = index * goldenAngle + 0.37
    const variation = Math.sin((ordinal + 1) * 9.17 + roleOrder[role] * 4.63)
    const length = scale * (role === 'lily' ? 3.04 : role === 'statice' ? 2.58 : 2.76) * (1 + variation * 0.035)
    const bloom = bloomSize(role, group.variant, length)
    area += Math.PI * (bloom.radius * 0.82 + 0.13) ** 2
    const naturalRadius = index === 0 ? 0 : Math.min(length * 0.58, Math.sqrt(area / Math.PI) * 0.72 * spread)
    let best: { x: number; y: number; z: number; angle: number; score: number } | undefined

    for (let attempt = 0; attempt < 28; attempt += 1) {
      const angle = seed + attempt * goldenAngle * 0.43
      const radius = Math.min(length * 0.64, Math.max(0, naturalRadius + (attempt % 7 - 2) * bloom.radius * 0.23))
      const x = Math.sin(angle) * radius
      const z = Math.cos(angle) * radius
      const lean = Math.atan2(radius, length * 0.91)
      const centerY = Math.cos(lean) * bloom.center - radius * 0.08 + variation * 0.09
      let overlap = 0
      for (const other of occupied) {
        const horizontal = Math.hypot(x - other.x, z - other.z)
        const vertical = Math.abs(centerY - other.y)
        const horizontalNeed = (bloom.radius + other.radius) * 0.87
        const verticalNeed = bloom.depth + other.depth
        if (horizontal < horizontalNeed && vertical < verticalNeed) overlap += (horizontalNeed - horizontal) * (1 - vertical / verticalNeed)
      }
      const score = overlap * 5 + Math.abs(radius - naturalRadius) * 0.25 + attempt * 0.003
      if (!best || score < best.score) best = { x, y: centerY, z, angle, score }
      if (overlap < 0.006) break
    }

    const chosen = best!
    const radius = Math.hypot(chosen.x, chosen.z)
    const base: BouquetPoint = [Math.sin(chosen.angle + 0.5) * 0.025, 0, Math.cos(chosen.angle + 0.5) * 0.025]
    const rise = Math.sqrt(Math.max(0.5, length * length - radius * radius))
    group.stems.push({ base, tip: [chosen.x, rise, chosen.z], turn: chosen.angle + variation * 0.23 })
    occupied.push({ x: chosen.x, y: chosen.y, z: chosen.z, radius: bloom.radius, depth: bloom.depth })
  }

  return groups.map(({ count: _count, ...group }) => group)
}
