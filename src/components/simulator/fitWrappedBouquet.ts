import { MathUtils, type Matrix4 } from 'three'
import hulls from '../../assets/flowers/collision-hulls.json'
import type { FlowerGroup, StemPlacement } from './bouquetPlacement'
import { stemMatrix } from './flowerTransform'

const colliders: Record<string, { slabs: number[][]; blooms: number[][] }> = hulls
const bottom = -0.145 // Directly above the display plate, in bouquet-local coordinates.
const rings = 32
const leanFractions = [1, 0.86, 0.7, 0.54, 0.38, 0.22, 0.08, 0]

export interface WrapProfile {
  bottom: number
  bindingHeight: number
  rimHigh: number
  rimLow: number
  radii: number[]
  flowerTop: number
  flowerRadius: number
  rimCeilings: number[]
}

type SlabBounds = ReturnType<typeof projectSlab>

export function profileRadius(profile: WrapProfile, y: number) {
  const index = MathUtils.clamp((y - profile.bottom) / (profile.rimHigh - profile.bottom), 0, 1) * (profile.radii.length - 1)
  const low = Math.floor(index)
  return MathUtils.lerp(profile.radii[low], profile.radii[Math.min(low + 1, profile.radii.length - 1)], index - low)
}

/**
 * Transform a clipped triangle slab's enclosing box. Radius is convex, so its
 * maximum over the entire transformed box is attained at one of the corners.
 */
export function projectSlab({ elements: m }: Matrix4, [x0, y0, z0, x1, y1, z1]: number[]) {
  let radiusSquared = 0
  const minY = m[13] + Math.min(m[1] * x0, m[1] * x1) + Math.min(m[5] * y0, m[5] * y1) + Math.min(m[9] * z0, m[9] * z1)
  const maxY = m[13] + Math.max(m[1] * x0, m[1] * x1) + Math.max(m[5] * y0, m[5] * y1) + Math.max(m[9] * z0, m[9] * z1)

  for (let corner = 0; corner < 8; corner += 1) {
    const x = corner & 1 ? x1 : x0
    const y = corner & 2 ? y1 : y0
    const z = corner & 4 ? z1 : z0
    const worldX = m[12] + m[0] * x + m[4] * y + m[8] * z
    const worldZ = m[14] + m[2] * x + m[6] * y + m[10] * z
    radiusSquared = Math.max(radiusSquared, worldX * worldX + worldZ * worldZ)
  }
  return { minY, maxY, radius: Math.sqrt(radiusSquared) }
}

function crownFootprint({ elements: m }: Matrix4, blooms: number[][]) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
  for (const [x0, y0, z0, x1, y1, z1] of blooms) {
    for (let corner = 0; corner < 8; corner += 1) {
      const x = corner & 1 ? x1 : x0
      const y = corner & 2 ? y1 : y0
      const z = corner & 4 ? z1 : z0
      const worldX = m[12] + m[0] * x + m[4] * y + m[8] * z
      const worldZ = m[14] + m[2] * x + m[6] * y + m[10] * z
      minX = Math.min(minX, worldX); maxX = Math.max(maxX, worldX)
      minZ = Math.min(minZ, worldZ); maxZ = Math.max(maxZ, worldZ)
    }
  }
  return { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2,
    radius: Math.hypot(maxX - minX, maxZ - minZ) / 2 }
}

export function fitWrappedBouquet(flowers: FlowerGroup[], stemLength: number, spread: number, size: number, height: number) {
  const count = flowers.reduce((total, flower) => total + flower.stems.length, 0)
  const density = Math.sqrt(count)
  const scale = stemLength / 100
  const widthScale = size / 100
  const requestedRise = height / 100
  const spreadRatio = spread / 100
  const tie = 0.40 * scale
  const waistGoal = (0.21 + Math.min(0.12, density * 0.009) + spreadRatio * 0.03) * widthScale
  const flareGoal = (0.75 + Math.min(0.55, density * 0.055) + spreadRatio * 0.22) * widthScale
  const targetRim = tie + (1.55 * scale + Math.min(0.30, density * 0.04)) * requestedRise
  const windows: SlabBounds[] = []
  const crownWindows: Array<{ angle: number; halfAngle: number; floor: number }> = []
  let shortestBloomTop = Infinity
  let flowerTop = 0
  let flowerRadius = 0

  function guideRadius(y: number) {
    if (y < tie) return waistGoal + (1 - Math.max(0, y) / tie) * 0.065
    const t = MathUtils.clamp((y - tie) / (targetRim - tie), 0, 1)
    return MathUtils.lerp(waistGoal, flareGoal, t ** 1.25)
  }

  const fitted = flowers.map((group) => ({
    ...group,
    stems: group.stems.map((stem) => {
      const dx = stem.tip[0] - stem.base[0]
      const dz = stem.tip[2] - stem.base[2]
      const outward = Math.hypot(dx, dz)
      const length = Math.hypot(outward, stem.tip[1] - stem.base[1])
      const desiredLean = Math.min(Math.atan2(outward, stem.tip[1] - stem.base[1]), 0.48 + 0.19 * spreadRatio)
      const base: StemPlacement['base'] = [stem.base[0] * 0.28, 0, stem.base[2] * 0.28]
      const directionX = outward ? dx / outward : 0
      const directionZ = outward ? dz / outward : 0
      const { slabs, blooms } = colliders[group.variant.id]
      let best: { stem: StemPlacement; windows: SlabBounds[]; crownBottom: number; crownTop: number; score: number } | undefined

      for (const fraction of leanFractions) {
        const lean = desiredLean * fraction
        const radial = Math.sin(lean) * length
        const candidate: StemPlacement = {
          base,
          tip: [base[0] + directionX * radial, Math.cos(lean) * length, base[2] + directionZ * radial],
          turn: stem.turn,
        }
        const matrix = stemMatrix(candidate, group.flowerId)
        const bounds = slabs.map((slab) => projectSlab(matrix, slab))
        const crown = blooms.map((slab) => projectSlab(matrix, slab))
        const crownBottom = Math.min(...crown.map(({ minY }) => minY))
        const crownTop = Math.max(...crown.map(({ maxY }) => maxY))
        let penalty = Math.max(0, tie + 0.18 - crownBottom) * 6

        for (const { minY, radius } of bounds) {
          // Don't penalize natural foliage emerging above the intended opening.
          if (minY > Math.min(targetRim, crownBottom - 0.055)) continue
          const belowFloor = Math.max(0, bottom + 0.025 - minY) * 35
          const outsideGuide = Math.max(0, radius + 0.022 - guideRadius(minY))
          penalty += belowFloor + outsideGuide * (minY < tie + 0.1 ? 2 : 0.45)
        }
        const score = penalty + (1 - fraction) * 2.5
        if (!best || score < best.score) best = { stem: candidate, windows: bounds, crownBottom, crownTop, score }
        if (penalty < 0.002) break
      }

      const fit = best!
      const footprint = crownFootprint(stemMatrix(fit.stem, group.flowerId), blooms)
      const distance = Math.hypot(footprint.x, footprint.z)
      crownWindows.push({
        angle: Math.atan2(footprint.x, footprint.z),
        halfAngle: distance < footprint.radius ? Math.PI : Math.asin(Math.min(1, footprint.radius / distance)) + 0.07,
        // The first bloom slab includes the narrow receptacle. Paper may rise
        // beside it while the wider petals remain above the notch.
        floor: fit.crownBottom + 0.10,
      })
      shortestBloomTop = Math.min(shortestBloomTop, fit.crownTop)
      for (const window of fit.windows) {
        // Blossoms belong above and around the paper opening. Including their
        // wide petals in the wrap envelope creates the old bowl silhouette.
        if (window.maxY < fit.crownBottom - 0.045) windows.push(window)
        flowerTop = Math.max(flowerTop, window.maxY)
        flowerRadius = Math.max(flowerRadius, window.radius)
      }
      return fit.stem
    }),
  }))

  // The low lip exposes even the lowest crown. Taller backing folds can rise
  // beside the blooms, with their clearance included in the same fitted profile.
  const requestedTop = Math.min(targetRim + 0.26 * scale, count ? flowerTop * 0.79 + 0.22 * requestedRise : 2.25 * requestedRise)
  const rimHigh = Math.min(requestedTop, shortestBloomTop - 0.20)
  const bindingHeight = Math.max(0.19, Math.min(tie, rimHigh - 0.24))
  const rimLow = Math.max(bindingHeight + 0.16, rimHigh - (0.28 + 0.06 * requestedRise))
  const rimCeilings = Array.from({ length: 96 }, (_, index) => {
    const angle = index * Math.PI * 2 / 96
    let ceiling = Infinity
    for (const crown of crownWindows) {
      const separation = Math.abs(Math.atan2(Math.sin(angle - crown.angle), Math.cos(angle - crown.angle)))
      const shoulder = MathUtils.clamp((crown.halfAngle + 0.16 - separation) / 0.16, 0, 1)
      if (shoulder > 0) ceiling = Math.min(ceiling, MathUtils.lerp(rimHigh, crown.floor, shoulder * shoulder * (3 - 2 * shoulder)))
    }
    return ceiling
  })
  const step = (rimHigh - bottom) / rings
  const radii = Array.from({ length: rings + 1 }, (_, ring) => {
    const y = bottom + step * ring
    if (y < bindingHeight) {
      const t = (y - bottom) / (bindingHeight - bottom)
      return waistGoal + 0.05 * (1 - t) ** 1.1
    }
    return MathUtils.lerp(waistGoal, flareGoal, ((y - bindingHeight) / (rimHigh - bindingHeight)) ** 1.25)
  })

  for (const { minY, maxY, radius } of windows) {
    if (minY > rimHigh || maxY < bottom) continue
    // Both rings bounding a slice enclose the whole slice, including the
    // interpolation between those rings and the chord across adjacent angles.
    const start = Math.max(0, Math.floor((minY - bottom) / step))
    const end = Math.min(rings, Math.ceil((maxY - bottom) / step))
    const clearance = radius + Math.max(0.04, radius * 0.035)
    for (let ring = start; ring <= end; ring += 1) radii[ring] = Math.max(radii[ring], clearance)
  }

  // Only smooth outward. A fold can get roomier, but can never reenter the flower hull.
  for (let pass = 0; pass < 4; pass += 1) {
    const before = [...radii]
    for (let ring = 1; ring < rings; ring += 1) {
      radii[ring] = Math.max(before[ring], before[ring] * 0.48 + (before[ring - 1] + before[ring + 1]) * 0.26)
    }
  }
  for (let ring = Math.ceil((bindingHeight - bottom) / step) + 1; ring <= rings; ring += 1) {
    radii[ring] = Math.max(radii[ring], radii[ring - 1])
  }

  return { flowers: fitted, profile: { bottom, bindingHeight, rimHigh, rimLow, radii, flowerTop, flowerRadius, rimCeilings } }
}
