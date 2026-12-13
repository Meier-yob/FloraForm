// Run after replacing or re-exporting the flower GLBs.
import { readFile, writeFile } from 'node:fs/promises'
import { Mesh, MeshBasicMaterial, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const directory = new URL('../src/assets/flowers/', import.meta.url)
const catalog = JSON.parse(await readFile(new URL('catalog.json', directory), 'utf8'))
const slabHeight = 1 / 24
const precision = 1e5
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
globalThis.ProgressEvent ??= class extends Event {}

// Bounds depend on geometry only. Skip decompressing embedded color textures.
loader.register((parser) => ({
  name: 'floraform-collision-materials',
  loadMaterial: async (index) => new MeshBasicMaterial({ name: parser.json.materials[index].name }),
}))

const bloomMaterials = {
  rose: /petal/i,
  gerbera: /floret|disk/i,
  lily: /bud|bloom|tepal|pistil|stamen|anther/i,
  carnation: /petal|floret/i,
  statice: /calyx [1-5]|corolla/i,
}

function expand(map, index, x, y, z) {
  const box = map.get(index)
  if (!box) {
    map.set(index, [x, y, z, x, y, z])
    return
  }
  box[0] = Math.min(box[0], x)
  box[1] = Math.min(box[1], y)
  box[2] = Math.min(box[2], z)
  box[3] = Math.max(box[3], x)
  box[4] = Math.max(box[4], y)
  box[5] = Math.max(box[5], z)
}

function clipIntoSlabs(triangle, map) {
  const min = Math.floor(Math.min(...triangle.map(({ y }) => y)) / slabHeight)
  const max = Math.floor(Math.max(...triangle.map(({ y }) => y)) / slabHeight)

  for (let slab = min; slab <= max; slab += 1) {
    const lower = slab * slabHeight
    const upper = lower + slabHeight
    for (let vertex = 0; vertex < 3; vertex += 1) {
      const a = triangle[vertex]
      const b = triangle[(vertex + 1) % 3]
      if (a.y >= lower && a.y <= upper) expand(map, slab, a.x, a.y, a.z)
      for (const plane of [lower, upper]) {
        if (!((a.y < plane && b.y > plane) || (b.y < plane && a.y > plane))) continue
        const t = (plane - a.y) / (b.y - a.y)
        expand(map, slab, a.x + (b.x - a.x) * t, plane, a.z + (b.z - a.z) * t)
      }
    }
  }
}

function boxes(map) {
  return [...map.entries()].sort(([a], [b]) => a - b).map(([, bounds]) =>
    bounds.map((value, index) => (index < 3 ? Math.floor : Math.ceil)(value * precision) / precision),
  )
}

const entries = []
for (const flower of catalog) {
  for (const variant of flower.variants) {
    const asset = variant.asset ?? `${flower.id}-${variant.id}`
    const file = await readFile(new URL(`${asset}.glb`, directory))
    const { scene } = await loader.parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '')
    scene.updateMatrixWorld(true)
    const whole = new Map()
    const blooms = new Map()
    const points = [new Vector3(), new Vector3(), new Vector3()]
    scene.traverse((object) => {
      if (!(object instanceof Mesh)) return
      const { geometry, material, matrixWorld } = object
      const positions = geometry.getAttribute('position')
      const indices = geometry.getIndex()
      const isBloom = bloomMaterials[flower.id].test(material.name)
      for (let i = 0, count = indices?.count ?? positions.count; i < count; i += 3) {
        for (let offset = 0; offset < 3; offset += 1) {
          points[offset].fromBufferAttribute(positions, indices ? indices.getX(i + offset) : i + offset).applyMatrix4(matrixWorld)
        }
        clipIntoSlabs(points, whole)
        // Statice has tiny florets along its lower sprays. Expose the crown, while fitting the entire spray.
        if (isBloom && (flower.id !== 'statice' || points.every(({ y }) => y >= 0.72))) clipIntoSlabs(points, blooms)
      }
    })
    if (!whole.size || !blooms.size) throw new Error(`Missing collision or bloom geometry for ${asset}`)
    entries.push(`  "${flower.id}:${variant.id}": ${JSON.stringify({ slabs: boxes(whole), blooms: boxes(blooms) })}`)
  }
}

await writeFile(new URL('collision-hulls.json', directory), `{\n${entries.join(',\n')}\n}\n`)
console.log(`Baked collision slices from ${entries.length} flower GLBs.`)
