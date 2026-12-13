import { BufferGeometry, Float32BufferAttribute, MathUtils } from 'three'
import type { WrapperKind } from '../../types/accessories'
import { profileRadius, type WrapProfile } from './fitWrappedBouquet'

const tau = 2 * Math.PI

export const paperStyles = {
  kraft: { leaves: 4, panels: 4, crease: 0.095, wave: 0.050, curl: 0.055, thickness: 0.018, roughness: 0.93, opacity: 1, fiber: 0.050 },
  korean: { leaves: 6, panels: 9, crease: 0.050, wave: 0.028, curl: 0.028, thickness: 0.012, roughness: 0.96, opacity: 1, fiber: 0.018 },
  transparent: { leaves: 4, panels: 4, crease: 0.075, wave: 0.055, curl: 0.080, thickness: 0.006, roughness: 0.20, opacity: 0.22, fiber: 0.004 },
  matte: { leaves: 5, panels: 7, crease: 0.062, wave: 0.032, curl: 0.040, thickness: 0.014, roughness: 0.98, opacity: 1, fiber: 0.025 },
  tissue: { leaves: 6, panels: 8, crease: 0.110, wave: 0.105, curl: 0.075, thickness: 0.008, roughness: 0.95, opacity: 0.72, fiber: 0.032 },
} as const

export interface PaperVertex {
  angle: number
  y: number
  radius: number
  shade: number
}

function openingHeight(profile: WrapProfile, angle: number) {
  const back = (1 - Math.cos(angle + 0.18)) / 2
  return MathUtils.lerp(profile.rimLow, profile.rimHigh, back ** 1.28 * 0.8 + 0.026 * (Math.sin(angle * 3 - 0.43) + 1))
}

function folds(profile: WrapProfile, kind: WrapperKind, angle: number, y: number) {
  const style = paperStyles[kind]
  const rise = MathUtils.clamp((y - profile.bindingHeight) / (profile.rimHigh - profile.bindingHeight), 0, 1)
  // The narrow folds continue below the tie, while broader creases open with the collar.
  const gather = (0.5 + 0.5 * Math.sin(angle * 12 + y * 2)) ** 2 * (1 - rise) ** 3
  const crease = (0.5 + 0.5 * Math.sin(angle * (style.leaves + 3) + y * 1.35)) ** 2.7
  return { relief: 0.016 * gather + style.crease * rise * crease, shade: 0.045 * gather + 0.115 * rise * (1 - crease) }
}

function makeBuilder() {
  const positions: number[] = []
  const colors: number[] = []
  const uvs: number[] = []
  const faces: number[][] = [[], [], []]

  function vertex({ angle, y, radius, shade }: PaperVertex, u: number, v: number) {
    const index = positions.length / 3
    positions.push(Math.sin(angle) * radius, y, Math.cos(angle) * radius)
    colors.push(shade, shade, shade)
    uvs.push(u, v)
    return index
  }

  function edge(a: PaperVertex, b: PaperVertex, thickness: number, reverse: boolean) {
    if (a.angle === b.angle && a.y === b.y) return
    const i = vertex(a, 0, a.y)
    vertex(b, 1, b.y)
    vertex({ ...a, radius: a.radius + thickness }, 0, a.y + 0.05)
    vertex({ ...b, radius: b.radius + thickness }, 1, b.y + 0.05)
    if (reverse) faces[2].push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
    else faces[2].push(i, i + 2, i + 1, i + 1, i + 2, i + 3)
  }

  function sheet(columns: number, rows: number, thickness: number, sample: (column: number, row: number) => PaperVertex, closed = false) {
    const points = Array.from({ length: (columns + 1) * (rows + 1) }, (_, i) => sample(i % (columns + 1), Math.floor(i / (columns + 1))))
    const offset = positions.length / 3
    const side = columns + 1
    const surfaces = points.length
    for (let face = 0; face <= 1; face += 1) {
      for (let index = 0; index < points.length; index += 1) {
        const point = points[index]
        vertex({ ...point, radius: point.radius + face * thickness }, (index % side) / columns, point.y / 2)
      }
    }
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const a = row * side + column
        const b = a + 1
        const c = a + side
        const d = c + 1
        if (points[a].y === points[c].y && points[b].y === points[d].y) continue
        faces[1].push(offset + a, offset + c, offset + b, offset + b, offset + c, offset + d)
        const outside = offset + surfaces
        faces[0].push(outside + a, outside + b, outside + c, outside + b, outside + d, outside + c)
      }
    }
    for (let column = 0; column < columns; column += 1) {
      edge(points[column], points[column + 1], thickness, true)
      edge(points[rows * side + column], points[rows * side + column + 1], thickness, false)
    }
    if (!closed) {
      for (let row = 0; row < rows; row += 1) {
        edge(points[row * side], points[(row + 1) * side], thickness, false)
        edge(points[row * side + columns], points[(row + 1) * side + columns], thickness, true)
      }
    }
  }

  function geometry() {
    const mesh = new BufferGeometry()
    mesh.setAttribute('position', new Float32BufferAttribute(positions, 3))
    mesh.setAttribute('color', new Float32BufferAttribute(colors, 3))
    mesh.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
    mesh.setIndex(faces.flat())
    let start = 0
    for (const [index, group] of faces.entries()) {
      if (group.length) mesh.addGroup(start, group.length, index)
      start += group.length
    }
    mesh.computeVertexNormals()
    mesh.computeBoundingSphere()
    return mesh
  }

  return { sheet, geometry }
}

export function createPaperGeometry(profile: WrapProfile, kind: WrapperKind, rotation = 0) {
  const style = paperStyles[kind]
  const mesh = makeBuilder()
  const rows = profile.radii.length - 1
  const rotationRadians = MathUtils.degToRad(rotation)
  // Every visible surface is a separate, thick paper sheet. Their angular spans
  // overlap; fixed radial steps keep neighboring sheets from sharing a plane.
  for (let panel = 0; panel < style.panels; panel += 1) {
    const layer = panel >= style.leaves ? 1 : 0
    const count = style.leaves
    const panelIndex = panel % count
    const columns = 12
    const center = tau * panelIndex / count + (panel >= count ? 0.17 + panel * 0.09 : 0.13)
    const halfWidth = (tau / style.leaves) * ((layer === 0 ? 0.70 : 0.82) + 0.025 * Math.sin(panel * 2.27 + layer))
    const root = profile.bottom + layer * 0.008
    mesh.sheet(columns, rows, style.thickness, (column, row) => {
        const u = column / columns
        const rise = row / rows
        // The gathered lower edges overlap, while the upper corners separate
        // into recognizable sheets instead of tracing a continuous pot rim.
        const fan = 1 - 0.38 * rise ** 0.8
        const angle = center + halfWidth * fan * (u * 2 - 1) + (u - 0.5) * 0.09 * rise
        const leftPoint = Math.max(0, 1 - u * 5)
        const rightPoint = Math.max(0, 1 - (1 - u) * 5)
        const shoulder = Math.max(0, 1 - Math.abs(u - 0.52) * 2.8)
        const desiredRim = MathUtils.clamp(
          openingHeight(profile, angle) + leftPoint * (0.18 + (panelIndex % 3) * 0.05)
            + rightPoint * (0.23 + (panelIndex % 2) * 0.06) - shoulder * 0.20
            - layer * 0.075 + style.wave * Math.sin(panel * 3.1 + u * 9),
          profile.bindingHeight + 0.19, profile.rimHigh,
        )
        const ceilingIndex = MathUtils.euclideanModulo(Math.round((angle + rotationRadians) * profile.rimCeilings.length / tau), profile.rimCeilings.length)
        const rim = Math.max(profile.bindingHeight + 0.19, Math.min(desiredRim, profile.rimCeilings[ceilingIndex]))
        const y = MathUtils.lerp(root, rim, rise)
        const { shade } = folds(profile, kind, angle, y)
        const crease = Math.abs(u - 0.32) < 0.09 ? (1 - Math.abs(u - 0.32) / 0.09) : 0
        const radialStep = 0.025 + panel * (0.013 + 0.004 * rise)
        const sector = tau / style.leaves
        const facetCenter = 0.13 + Math.round((angle - 0.13) / sector) * sector
        const facet = 1 / Math.cos(angle - facetCenter)
        const pleat = Math.cos(angle * 16 + y * 1.6) * 0.005 * Math.max(0, 1 - Math.abs(y - profile.bindingHeight) / 0.38)
        const relief = (Math.abs(u - 0.32) < 0.04 ? crease * 0.004 : 0) * rise + pleat
        const curl = Math.min(style.curl, 0.006) * rise ** 3 * (leftPoint + rightPoint)
        return { angle, y, radius: profileRadius(profile, y) * facet + radialStep + relief + curl,
          shade: 1.08 - shade - crease * 0.09 * rise - layer * 0.06 - (panelIndex % 3) * 0.02 }
    })
  }

  return mesh.geometry()
}

export function ribbonBindingRadius(profile: WrapProfile, kind: WrapperKind) {
  const y = profile.bindingHeight
  const rise = (y - profile.bottom) / (profile.rimHigh - profile.bottom)
  const lastPanel = paperStyles[kind].panels - 1
  return Math.max(profileRadius(profile, y - 0.042), profileRadius(profile, y + 0.042))
    + 0.039 + lastPanel * (0.013 + 0.004 * rise)
}
