import { useGLTF } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Color, DoubleSide, Matrix4, Mesh, MeshStandardMaterial, type InstancedMesh, type Material } from 'three'
import { maxStemsPerFlower } from '../../types/bouquet'
import type { FlowerGroup } from './bouquetPlacement'
import { stemMatrix } from './flowerTransform'

function FlowerInstances({ source, placements }: { source: Mesh; placements: Matrix4[] }) {
  const mesh = useRef<InstancedMesh>(null)
  const invalidate = useThree((state) => state.invalidate)
  const material = useMemo(() => {
    const tune = (original: Material) => {
      const copy = original.clone()
      if (copy instanceof MeshStandardMaterial) {
        copy.metalness = 0
        copy.roughness = Math.max(0.72, copy.roughness)
        copy.side = DoubleSide
      }
      return copy
    }
    return Array.isArray(source.material) ? source.material.map(tune) : tune(source.material)
  }, [source])

  useEffect(() => () => {
    if (Array.isArray(material)) material.forEach((part) => part.dispose())
    else material.dispose()
  }, [material])

  useLayoutEffect(() => {
    if (!mesh.current) return
    const instances = mesh.current
    const matrix = new Matrix4()
    placements.forEach((placement, index) => {
      instances.setMatrixAt(index, matrix.multiplyMatrices(placement, source.matrixWorld))
      const variation = 0.975 + 0.025 * Math.sin(index * 17.13 + source.name.length * 1.91)
      instances.setColorAt(index, new Color().setRGB(variation, variation * 0.99 + 0.01, variation * 0.985 + 0.015))
    })
    instances.count = placements.length
    instances.instanceMatrix.needsUpdate = true
    if (instances.instanceColor) instances.instanceColor.needsUpdate = true
    instances.computeBoundingSphere()
    invalidate()
  }, [placements, source, invalidate])

  return <instancedMesh ref={mesh} args={[source.geometry, material, maxStemsPerFlower]} castShadow receiveShadow />
}

export function FlowerModel({ group }: { group: FlowerGroup }) {
  const { scene } = useGLTF(group.variant.modelUrl, false, true)
  const meshes = useMemo(() => {
    const sources: Mesh[] = []
    scene.updateMatrixWorld(true)
    scene.traverse((object) => {
      if (object instanceof Mesh) sources.push(object)
    })
    return sources
  }, [scene])

  const placements = useMemo(() => group.stems.map((stem) => stemMatrix(stem, group.flowerId)), [group])

  return (
    <>{meshes.map((source) => <FlowerInstances key={source.uuid} source={source} placements={placements} />)}</>
  )
}
