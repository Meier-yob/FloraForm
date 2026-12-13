import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { Box3, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'

const vite = await createServer({
  appType: 'custom',
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true },
})

try {
  const { arrangeBouquet, bouquetPivot, foamRadius, plateCenter } = await vite.ssrLoadModule('/src/components/simulator/bouquetPlacement.ts')
  const { createPaperGeometry, paperStyles } = await vite.ssrLoadModule('/src/components/simulator/paperGeometry.ts')
  const { fitWrappedBouquet, profileRadius, projectSlab } = await vite.ssrLoadModule('/src/components/simulator/fitWrappedBouquet.ts')
  const { stemMatrix } = await vite.ssrLoadModule('/src/components/simulator/flowerTransform.ts')
  const { flowerCatalog, startingBouquet } = await vite.ssrLoadModule('/src/types/bouquet.ts')
  const hulls = JSON.parse(await readFile(new URL('../src/assets/flowers/collision-hulls.json', import.meta.url)))
  const allVariants = flowerCatalog.flatMap(({ variants }) => variants)
  const compositions = [
    startingBouquet.counts,
    ...allVariants.map(({ id }) => ({ [id]: 1 })),
    { 'rose:red': 3, 'carnation:peach': 2, 'statice:violet': 2 },
    { 'lily:stargazer': 5, 'rose:red': 12, 'gerbera:orange': 10, 'carnation:peach': 14, 'statice:violet': 10 },
    Object.fromEntries(flowerCatalog.map(({ variants }) => [variants[0].id, 40])),
    ...flowerCatalog.map(({ variants }) => ({ [variants.at(-1).id]: 40 })),
    ...allVariants.map(({ id }) => ({ [id]: 3 })),
  ]
  const settings = [
    [70, 0, 70, 65], [70, 100, 70, 135], [100, 0, 100, 100],
    [100, 50, 100, 100], [100, 100, 100, 100], [130, 100, 145, 135],
    [130, 50, 70, 135], [100, 100, 70, 65],
  ]

  let checked = 0
  for (const counts of compositions) {
    for (const [length, spread, size, height] of settings) {
      const initial = arrangeBouquet(counts, length, spread)
      assert.deepEqual(arrangeBouquet(counts, length, spread), initial, 'Placement must be deterministic')
      const { flowers, profile } = fitWrappedBouquet(initial, length, spread, size, height)
      assert.ok(profile.rimHigh >= profile.rimLow && profile.rimLow > profile.bindingHeight)
      for (const [index, flower] of flowers.entries()) {
        assert.equal(flower.stems.length, initial[index].stems.length)
        const collider = hulls[flower.variant.id]
        assert.ok(collider, `Missing ${flower.variant.id}`)
        for (const [i, stem] of flower.stems.entries()) {
          const stemLength = ({ tip, base }) => Math.hypot(...tip.map((value, axis) => value - base[axis]))
          assert.ok(Math.abs(stemLength(stem) - stemLength(initial[index].stems[i])) < 1e-8)
          assert.ok(Math.hypot(stem.base[0], stem.base[2]) < foamRadius / 3)
          const transform = stemMatrix(stem, flower.flowerId)
          const crown = collider.blooms.map((bloom) => projectSlab(transform, bloom))
          const crownBottom = Math.min(...crown.map(({ minY }) => minY))
          for (const leaf of collider.slabs) {
            const { minY, maxY, radius } = projectSlab(transform, leaf)
            const label = JSON.stringify({ count: flower.stems.length, id: flower.variant.id, length, spread, size, height, minY, maxY, radius })
            assert.ok(minY >= profile.bottom + 0.012, `Stem through wrapper floor: ${label}`)
            if (maxY >= crownBottom - 0.045) continue // Petals sit outside the paper collar.
            if (minY > profile.rimHigh) continue
            const end = Math.min(profile.rimHigh, maxY)
            const samples = [minY, end]
            for (let i = 0; i < profile.radii.length; i += 1) {
              const y = profile.bottom + (profile.rimHigh - profile.bottom) * i / (profile.radii.length - 1)
              if (y > minY && y < end) samples.push(y)
            }
            assert.ok(samples.every((y) => profileRadius(profile, y) >= radius + 0.035), `Flower outside wrapper clearance: ${label}`)
          }
          assert.ok(Math.max(...crown.map(({ maxY }) => maxY)) >= profile.rimHigh + 0.19, `Backing folds hide the crown of ${flower.variant.id}`)
        }
      }
      checked += 1
    }
  }
  console.log(`Verified foliage and bloom clearance in ${checked} bouquet configurations across all 29 flower variants.`)

  const { profile } = fitWrappedBouquet(arrangeBouquet(startingBouquet.counts, 100, 85), 100, 85, 110, 110)
  const empty = fitWrappedBouquet([], 100, 50, 100, 100)
  assert.ok(empty.profile.rimHigh > empty.profile.bindingHeight)
  for (const kind of Object.keys(paperStyles)) {
    const material = new MeshBasicMaterial({ side: DoubleSide })
    {
      const geometry = createPaperGeometry(profile, kind)
      assert.ok(geometry.groups.length === 3 && geometry.attributes.normal.count === geometry.attributes.position.count)
      const mesh = new Mesh(geometry, material)
      mesh.position.set(...bouquetPivot)
      assert.equal(mesh.position.x, plateCenter[0])
      assert.equal(mesh.position.z, plateCenter[2])
      const ray = new Raycaster()
      for (let rotation = 0; rotation < 360; rotation += 30) {
        mesh.rotation.y = rotation * Math.PI / 180
        mesh.updateMatrixWorld()
        const box = new Box3().setFromObject(mesh)
        assert.ok(box.min.y >= plateCenter[1] + 0.07)
        // Individual pointed sheets intentionally have an irregular open rim.
        // The gathered lower portion must still overlap through every orbit.
        for (const height of [profile.bottom + 0.05, profile.bindingHeight]) {
          for (const angle of [0.02, Math.PI / 3, Math.PI, 1.5 * Math.PI]) {
            ray.set(new Vector3(bouquetPivot[0], bouquetPivot[1] + height, bouquetPivot[2]), new Vector3(Math.sin(angle), 0, Math.cos(angle)))
            const nearest = ray.intersectObject(mesh)[0]
            assert.ok(nearest && nearest.distance >= profileRadius(profile, height) - 0.009, `${kind} shell gap or inward fold at ${rotation}°`)
          }
        }
      }
      geometry.dispose()
    }
    material.dispose()
  }
  console.log('Verified the actual paper meshes across 360° for all five automatic wrapper presets.')
} finally {
  await vite.close()
}
