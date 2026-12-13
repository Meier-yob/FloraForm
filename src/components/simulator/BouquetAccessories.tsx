import { useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo } from 'react'
import { BufferGeometry, CatmullRomCurve3, Color, DataTexture, DoubleSide, Float32BufferAttribute, LinearMipmapLinearFilter, MathUtils, MeshPhysicalMaterial, RepeatWrapping, RGBAFormat, Vector3 } from 'three'
import type { RibbonSettings, RibbonStyle, WrapperKind, WrapperSettings } from '../../types/accessories'
import { useBouquetStore } from '../../stores/useBouquetStore'
import type { WrapProfile } from './fitWrappedBouquet'
import { createPaperGeometry, paperStyles, ribbonBindingRadius } from './paperGeometry'

function paperGrain() {
  const size = 128
  const pixels = new Uint8Array(size * size * 4)
  let seed = 199
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0xffffffff
  }
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = (y * size + x) * 4
      const fiber = Math.cos(x * 0.82 + Math.sin(y * 0.14) * 1.5) * 0.23
      const shade = 225 + (noise() - 0.5 + fiber) * 27
      pixels.set([shade, shade, shade, 255], index)
    }
  }
  const texture = new DataTexture(pixels, size, size, RGBAFormat)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.repeat.set(3, 2)
  texture.generateMipmaps = true
  texture.minFilter = LinearMipmapLinearFilter
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

const grain = paperGrain()
const ivory = new Color('#fff4e3')

function PaperWrap({ kind, settings, profile }: { kind: WrapperKind; settings: WrapperSettings; profile: WrapProfile }) {
  const invalidate = useThree((state) => state.invalidate)
  const { color } = settings
  const geometry = useMemo(() => createPaperGeometry(profile, kind, settings.rotation), [profile, kind, settings.rotation])
  const materials = useMemo(() => {
    const style = paperStyles[kind]
    return [style.opacity, style.opacity * 0.9, Math.min(1, style.opacity * 2.4)].map((opacity, index) => new MeshPhysicalMaterial({
      opacity,
      transparent: opacity < 1 && style.opacity < 1,
      depthWrite: style.opacity === 1,
      side: DoubleSide,
      roughness: Math.min(1, style.roughness + index * 0.035),
      metalness: 0,
      transmission: kind === 'transparent' ? 0.30 : kind === 'tissue' ? 0.04 : 0,
      thickness: kind === 'transparent' ? 0.012 : kind === 'tissue' ? 0.004 : style.thickness,
      ior: kind === 'transparent' ? 1.45 : 1.46,
      clearcoat: kind === 'transparent' ? 0.22 : 0,
      clearcoatRoughness: 0.28,
      vertexColors: true,
      map: kind === 'transparent' ? null : grain,
      bumpMap: grain,
      bumpScale: style.fiber,
    }))
  }, [kind])

  useEffect(() => () => geometry.dispose(), [geometry])

  useEffect(() => () => {
    materials.forEach((material) => material.dispose())
  }, [materials])

  useLayoutEffect(() => {
    materials[0].color.set(color).lerp(ivory, kind === 'transparent' ? 0.38 : kind === 'tissue' ? 0.12 : 0)
    materials[1].color.copy(materials[0].color).lerp(ivory, 0.33)
    materials[2].color.copy(materials[0].color).lerp(ivory, 0.51)
    invalidate()
  }, [invalidate, materials, kind, color])

  return (
    <mesh geometry={geometry} material={materials} dispose={null} rotation-y={MathUtils.degToRad(settings.rotation)}
      castShadow={paperStyles[kind].opacity === 1} receiveShadow />
  )
}

type Point = [number, number, number]

function satinStrip(path: Point[], width: number, widthAxis: Vector3, twist: number, notch = false) {
  const curve = new CatmullRomCurve3(path.map((point) => new Vector3(...point)))
  const segments = 28
  const positions: number[] = []
  const indices: number[] = []
  const normal = new Vector3()

  for (let index = 0; index <= segments; index += 1) {
    const t = index / segments
    const center = curve.getPoint(t)
    const tangent = curve.getTangent(t).normalize()
    const across = widthAxis.clone().addScaledVector(tangent, -widthAxis.dot(tangent)).normalize()
    across.applyAxisAngle(tangent, Math.sin(t * Math.PI * 1.2) * twist)
    normal.crossVectors(tangent, across)
    const halfWidth = (width / 2) * (0.60 + Math.sin(t * Math.PI * 0.85) * 0.46)

    for (const column of [-1, 0, 1]) {
      const edge = center.clone().addScaledVector(across, halfWidth * column)
      if (column === 0) {
        edge.addScaledVector(normal, width * 0.075)
        if (notch && index === segments) edge.addScaledVector(tangent, -width * 0.36)
      }
      positions.push(edge.x, edge.y, edge.z)
    }
    if (index === segments) continue
    const i = index * 3
    indices.push(i, i + 1, i + 3, i + 1, i + 4, i + 3, i + 1, i + 2, i + 4, i + 2, i + 5, i + 4)
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function ribbonStrips(style: RibbonStyle) {
  const vertical = new Vector3(0, 1, 0)
  const across = new Vector3(1, 0, 0)
  const geometries: BufferGeometry[] = []
  const twine = style === 'twine'

  for (const side of [-1, 1]) {
    if (twine) {
      geometries.push(satinStrip([
        [side * 0.03, 0.006, 0.01], [side * 0.12, 0.08, 0.02],
        [side * 0.20, 0.04, 0.03], [side * 0.16, -0.018, 0.04], [side * 0.035, -0.01, 0.015],
      ], 0.042, vertical, side * 0.22))
      geometries.push(satinStrip([
        [side * 0.035, -0.012, 0.018], [side * 0.09, -0.11, 0.04],
        [side * 0.18, -0.23, 0.06], [side * 0.24, -0.30, 0.08],
      ], 0.033, across, side * 0.28, true))
      continue
    }
    if (style !== 'knot') {
      geometries.push(satinStrip([
        [side * 0.035, 0.008, 0.008], [side * 0.25, 0.105, 0.025], [side * 0.43, 0.045, 0.061],
        [side * 0.37, -0.012, 0.145], [side * 0.20, -0.035, 0.115], [side * 0.042, -0.014, 0.036],
      ], 0.14, vertical, side * 0.54))
    }
    if (style === 'double') {
      geometries.push(satinStrip([
        [side * 0.024, 0.022, 0.053], [side * 0.15, 0.18, 0.092], [side * 0.28, 0.153, 0.155],
        [side * 0.22, 0.088, 0.191], [side * 0.035, 0.022, 0.080],
      ], 0.088, vertical, -side * 0.4))
    }
    const short = style === 'knot'
    geometries.push(satinStrip([
      [side * 0.04, -0.018, 0.04], [side * 0.11, -0.125, 0.105],
      [side * (short ? 0.15 : 0.16), short ? -0.17 : -0.27, 0.11],
      [side * (short ? 0.24 : 0.25), short ? -0.22 : -0.44 - side * 0.04, 0.17],
    ], short ? 0.092 : 0.115, across, side * 0.48, true))
  }
  return geometries
}

function RibbonTie({ style, settings, height, radius }: {
  style: RibbonStyle
  settings: RibbonSettings
  height: number
  radius: number
}) {
  const strips = useMemo(() => ribbonStrips(style), [style])
  const invalidate = useThree((state) => state.invalidate)
  const size = settings.size / 100
  const material = useMemo(() => new MeshPhysicalMaterial({
    roughness: style === 'twine' ? 0.86 : 0.43,
    metalness: 0,
    sheen: style === 'twine' ? 0.04 : 0.58,
    sheenRoughness: style === 'twine' ? 0.86 : 0.48,
    clearcoat: style === 'twine' ? 0 : 0.12,
    side: DoubleSide,
  }), [style])

  useLayoutEffect(() => {
    material.color.set(settings.color)
    invalidate()
  }, [invalidate, material, settings.color])

  useEffect(() => () => strips.forEach((strip) => strip.dispose()), [strips])
  useEffect(() => () => material.dispose(), [material])

  return (
    <group position-y={height}>
      <mesh material={material} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius, 0.085 * size, 48, 1, true]} />
      </mesh>
      <group position-z={radius - 0.008} scale={size}>
        <mesh material={material} scale={[0.105, 0.078, 0.069]} rotation-z={style === 'knot' ? -0.37 : -0.08} castShadow receiveShadow>
          <sphereGeometry args={[1, 22, 14]} />
        </mesh>
        {strips.map((geometry) => <mesh key={geometry.uuid} geometry={geometry} material={material} castShadow receiveShadow />)}
      </group>
    </group>
  )
}

export function BouquetAccessories({ profile }: { profile: WrapProfile | null }) {
  const wrapper = useBouquetStore((state) => state.draft.wrapper)
  const ribbon = useBouquetStore((state) => state.draft.ribbon)
  const stemScale = useBouquetStore((state) => state.draft.stemLength) / 100
  const radius = profile && wrapper.kind !== 'none' ? ribbonBindingRadius(profile, wrapper.kind) : 0.22

  return (
    <>
      {profile && wrapper.kind !== 'none' && <PaperWrap kind={wrapper.kind} settings={wrapper} profile={profile} />}
      {ribbon.style !== 'none' && <RibbonTie style={ribbon.style} settings={ribbon} height={profile?.bindingHeight ?? stemScale * 0.56} radius={radius} />}
    </>
  )
}
