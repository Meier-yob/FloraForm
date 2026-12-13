import { Canvas, useThree } from '@react-three/fiber'
import { ContactShadows, OrbitControls, useProgress } from '@react-three/drei'
import { Suspense, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type KeyboardEvent, type PointerEvent, type Ref } from 'react'
import { MathUtils, MOUSE, PerspectiveCamera, TOUCH, Vector3 } from 'three'
import { getStemCount, type FlowerVariantId } from '../../types/bouquet'
import { useBouquetStore } from '../../stores/useBouquetStore'
import { BouquetAccessories } from './BouquetAccessories'
import { CameraControls, type WorkspaceTool } from './EditorControls'
import { FlowerModel } from './FlowerModel'
import { arrangeBouquet, bouquetPivot, foamHeight, foamRadius, plateCenter, plateHeight } from './bouquetPlacement'
import { fitWrappedBouquet, type WrapProfile } from './fitWrappedBouquet'

const cameraOffset: [number, number, number] = [1.25, 0.9, 6.2]
const defaultDistance = new Vector3(...cameraOffset).length()
const minimumDistance = defaultDistance / 1.7
const maximumDistance = defaultDistance / 0.6
const cameraDefaults = { position: cameraOffset, fov: 44 }

interface CameraActions {
  zoom: (factor: number) => void
  reset: () => void
  orbit: (azimuth: number, polar: number) => void
}

function WorkspaceCamera({ count, tool, actionsRef, onZoom, profile }: {
  count: number
  tool: WorkspaceTool
  actionsRef: Ref<CameraActions>
  onZoom: (zoom: number) => void
  profile: WrapProfile | null
}) {
  const { camera, size, invalidate } = useThree()
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const previousCenter = useRef(0)
  const stemLength = useBouquetStore((state) => state.draft.stemLength)
  const flowerSpread = useBouquetStore((state) => state.draft.flowerSpread)
  const hasLily = useBouquetStore((state) => (state.draft.counts['lily:stargazer'] ?? 0) > 0)
  const scale = stemLength / 100
  // Fit the expected stem and blossom envelope without changing the user's orbit or zoom.
  const height = profile ? Math.max(profile.rimHigh + 0.08, profile.flowerTop) + 0.42 : (hasLily ? 3.9 : 3.25) * scale
  const spread = Math.min(2.15, 1.2 + Math.sqrt(count) * 0.1)
  const densePadding = Math.min(0.42, Math.max(0, count - 12) * 0.003)
  const openSpread = Math.max(0, flowerSpread - 50) / 50
  const flowerWidth = Math.min(5.75, (count > 10 ? 2 * spread : 1.9 + Math.sqrt(count) * 0.42) + (hasLily ? 0.55 * scale : 0.32))
    * (1 + openSpread * 0.4) + densePadding * 2
  const width = profile ? 2 * Math.max(profile.flowerRadius, Math.max(...profile.radii) + 0.5) : flowerWidth
  const center = bouquetPivot[1] + height * 0.41 - 0.04 - densePadding * openSpread * 0.4
  const halfHeight = height / (2 * 0.77) + densePadding * (1 + openSpread)
  const move = tool === 'move'
  const rotate = tool === 'rotate'

  useLayoutEffect(() => {
    const orbit = controls.current
    if (!orbit || !(camera instanceof PerspectiveCamera) || size.width === 0 || size.height === 0) return

    const aspect = size.width / size.height
    const halfWidth = width / (2 * 0.86 * aspect)
    camera.fov = MathUtils.radToDeg(2 * Math.atan(Math.max(halfHeight, halfWidth) / defaultDistance))
    const centerChange = center - previousCenter.current
    camera.position.y += centerChange
    orbit.target.y += centerChange
    previousCenter.current = center
    camera.updateProjectionMatrix()
    orbit.update()
    invalidate()
  }, [camera, size.width, size.height, center, halfHeight, width, invalidate])

  useImperativeHandle(actionsRef, () => ({
    zoom(factor) {
      const orbit = controls.current
      if (!orbit) return
      const offset = camera.position.clone().sub(orbit.target)
      offset.setLength(MathUtils.clamp(offset.length() * factor, minimumDistance, maximumDistance))
      camera.position.copy(orbit.target).add(offset)
      orbit.update()
      invalidate()
    },
    reset() {
      const orbit = controls.current
      if (!orbit) return
      orbit.target.set(0, center, 0)
      camera.position.set(...cameraOffset).add(orbit.target)
      orbit.update()
      invalidate()
    },
    orbit(azimuth, polar) {
      const orbit = controls.current
      if (!orbit) return
      if (azimuth) orbit.setAzimuthalAngle(orbit.getAzimuthalAngle() + azimuth)
      if (polar) orbit.setPolarAngle(orbit.getPolarAngle() + polar)
      invalidate()
    },
  }), [camera, center, invalidate])

  return (
    <OrbitControls
      ref={controls}
      enablePan={move}
      enableDamping={false}
      mouseButtons={{ LEFT: rotate ? undefined : move ? MOUSE.PAN : MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.ROTATE }}
      touches={{ ONE: rotate ? undefined : move ? TOUCH.PAN : TOUCH.ROTATE, TWO: move ? TOUCH.DOLLY_PAN : TOUCH.DOLLY_ROTATE }}
      minDistance={minimumDistance}
      maxDistance={maximumDistance}
      minPolarAngle={0.35}
      maxPolarAngle={Math.PI / 1.84}
      onChange={() => {
        const orbit = controls.current
        if (orbit) onZoom(Math.round(100 * defaultDistance / camera.position.distanceTo(orbit.target)))
      }}
    />
  )
}

function BouquetScene({ count, hasDesign, tool, actionsRef, onZoom, onSelect }: {
  count: number
  hasDesign: boolean
  tool: WorkspaceTool
  actionsRef: Ref<CameraActions>
  onZoom: (zoom: number) => void
  onSelect?: (id: FlowerVariantId) => void
}) {
  const counts = useBouquetStore((state) => state.draft.counts)
  const length = useBouquetStore((state) => state.draft.stemLength)
  const spread = useBouquetStore((state) => state.draft.flowerSpread)
  const rotation = useBouquetStore((state) => state.draft.rotation)
  const wrapped = useBouquetStore((state) => state.draft.wrapper.kind !== 'none')
  const wrapperWidth = useBouquetStore((state) => state.draft.wrapper.size)
  const wrapperHeight = useBouquetStore((state) => state.draft.wrapper.height)
  const arrangement = useMemo(() => arrangeBouquet(counts, length, spread), [counts, length, spread])
  const { flowers, profile } = useMemo(() => wrapped
    ? fitWrappedBouquet(arrangement, length, spread, wrapperWidth, wrapperHeight)
    : { flowers: arrangement, profile: null },
  [arrangement, wrapped, length, spread, wrapperWidth, wrapperHeight])

  return (
    <>
      <WorkspaceCamera count={count} tool={tool} actionsRef={actionsRef} onZoom={onZoom} profile={profile} />
      <color attach="background" args={['#e9ede5']} />
      <hemisphereLight args={['#fff8ef', '#a5b6a0', 1.3]} />
      <ambientLight intensity={0.32} />
      <directionalLight position={[3.5, 6, 4]} intensity={2.05} castShadow={count <= 55}
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0002} shadow-normalBias={0.019} shadow-radius={4}
        shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5}
        shadow-camera-far={20} />
      <directionalLight position={[-4, 2, -3]} intensity={0.67} color="#f7ddd0" />
      <group position={bouquetPivot} rotation={[0, MathUtils.degToRad(rotation), 0]}>
        {flowers.map((group) => (
          <Suspense key={group.variant.id} fallback={null}>
            <group onClick={onSelect ? (event) => {
              if (event.delta > 4) return
              event.stopPropagation()
              onSelect(group.variant.id)
            } : undefined}>
              <FlowerModel group={group} />
            </group>
          </Suspense>
        ))}
        <BouquetAccessories profile={profile} />
      </group>
      <BouquetStand count={count} hasDesign={hasDesign} />
    </>
  )
}

function BouquetStand({ count, hasDesign }: { count: number; hasDesign: boolean }) {
  return (
    <>
      <mesh position={plateCenter} receiveShadow>
        <cylinderGeometry args={[1.15, 1.18, plateHeight, 64]} />
        <meshStandardMaterial color="#cdd9c8" roughness={0.94} />
      </mesh>
      {hasDesign && (
        <mesh position={[bouquetPivot[0], bouquetPivot[1] - foamHeight / 2, bouquetPivot[2]]} receiveShadow>
          <cylinderGeometry args={[foamRadius, foamRadius, foamHeight, 48]} />
          <meshStandardMaterial color="#73906e" roughness={1} />
        </mesh>
      )}
      {count <= 45 && (
        <ContactShadows position={[plateCenter[0], plateCenter[1] + plateHeight / 2 + 0.005, plateCenter[2]]} opacity={0.22} scale={3.8} blur={2.4} far={3.6} resolution={256} />
      )}
    </>
  )
}

function rotateBouquet(degrees: number) {
  const store = useBouquetStore.getState()
  const rotation = MathUtils.euclideanModulo(store.draft.rotation + degrees, 360)
  store.updateBouquet({ rotation }, 'rotation')
}

export function BouquetCanvas({ tool, onSelectFlower, selectedLabel }: {
  tool: WorkspaceTool
  onSelectFlower: (id: FlowerVariantId | null) => void
  selectedLabel?: string
}) {
  const count = useBouquetStore((state) => getStemCount(state.draft.counts))
  const hasAccessories = useBouquetStore(({ draft }) => draft.wrapper.kind !== 'none' || draft.ribbon.style !== 'none')
  const hasDesign = count > 0 || hasAccessories
  const loading = useProgress((state) => state.active)
  const workspace = useRef<HTMLElement>(null)
  const actions = useRef<CameraActions>(null)
  const rotationDrag = useRef<{ pointerId: number; x: number; degreesPerPixel: number } | null>(null)
  const [zoom, setZoom] = useState(100)
  const [fullscreen, setFullscreen] = useState(false)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    function syncFullscreen() {
      setFullscreen(document.fullscreenElement === workspace.current)
    }
    document.addEventListener('fullscreenchange', syncFullscreen)
    return () => document.removeEventListener('fullscreenchange', syncFullscreen)
  }, [])

  useEffect(() => {
    if (!expanded) return
    function closeOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') setExpanded(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [expanded])

  async function toggleFullscreen() {
    if (expanded) {
      setExpanded(false)
      return
    }
    if (fullscreen) {
      await document.exitFullscreen()
      return
    }
    try {
      if (!workspace.current?.requestFullscreen) throw new Error('Fullscreen API unavailable')
      await workspace.current.requestFullscreen()
    } catch {
      setExpanded(true)
    }
  }

  function handleWorkspaceKey(event: KeyboardEvent<HTMLElement>) {
    if (event.target !== event.currentTarget || event.ctrlKey || event.metaKey || event.altKey) return
    const step = Math.PI / 18
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowRight': {
        const direction = event.key === 'ArrowLeft' ? -1 : 1
        if (tool === 'rotate') {
          rotateBouquet(direction * 5)
          useBouquetStore.getState().finishEdit()
        } else actions.current?.orbit(direction * step, 0)
        break
      }
      case 'ArrowUp': actions.current?.orbit(0, -step); break
      case 'ArrowDown': actions.current?.orbit(0, step); break
      case '+':
      case '=': actions.current?.zoom(0.85); break
      case '-': actions.current?.zoom(1.18); break
      case 'Home': actions.current?.reset(); break
      default: return
    }
    event.preventDefault()
  }

  function finishRotation() {
    if (!rotationDrag.current) return
    rotationDrag.current = null
    useBouquetStore.getState().finishEdit()
  }

  function startRotation(event: PointerEvent<HTMLDivElement>) {
    if (tool !== 'rotate' || !hasDesign) return
    if (!event.isPrimary) {
      finishRotation()
      return
    }
    if (event.button !== 0) return
    workspace.current?.focus({ preventScroll: true })
    rotationDrag.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      degreesPerPixel: 360 / Math.max(event.currentTarget.clientWidth, 240),
    }
    if (event.target instanceof Element) event.target.setPointerCapture(event.pointerId)
  }

  function moveRotation(event: PointerEvent<HTMLDivElement>) {
    const drag = rotationDrag.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const change = event.clientX - drag.x
    if (!change) return
    rotateBouquet(change * drag.degreesPerPixel)
    drag.x = event.clientX
  }

  return (
    <section ref={workspace} aria-labelledby="workspace-title" aria-describedby="workspace-keyboard-help" tabIndex={0} onKeyDown={handleWorkspaceKey} className={`studio-workspace is-${tool}${expanded ? ' is-expanded' : ''}`}>
      <div className="studio-workspace-label">
        <h2 id="workspace-title">3D Workspace</h2>
        <span>{tool === 'move' ? 'Pan view' : tool === 'rotate' ? 'Drag to rotate' : 'Perspective'}</span>
      </div>
      <span id="workspace-keyboard-help" className="sr-only">Use the arrow keys to orbit, plus and minus to zoom, or Home to reset the camera. With the Rotate tool active, drag or use Left and Right to turn the bouquet. Select stems with the Flowers tab or by clicking them in the workspace.</span>
      {selectedLabel && <span className="studio-workspace-selection" role="status">{selectedLabel}</span>}
      {!hasDesign && <p className="studio-workspace-message">Add a flower from the library to get started.</p>}
      {hasDesign && loading && <p role="status" className="studio-workspace-message">Loading 3D models…</p>}
      <CameraControls zoom={zoom} zoomIn={() => actions.current?.zoom(0.85)} zoomOut={() => actions.current?.zoom(1.18)} reset={() => actions.current?.reset()} fullscreen={fullscreen || expanded} toggleFullscreen={toggleFullscreen} />
      <div className="studio-render-surface" onPointerDown={startRotation} onPointerMove={moveRotation} onPointerUp={finishRotation} onPointerCancel={finishRotation} onLostPointerCapture={finishRotation}>
        <Canvas
          style={{ position: 'absolute', inset: 0 }}
          camera={cameraDefaults}
          shadows="percentage"
          dpr={[1, count > 40 ? 1.15 : 1.5]}
          frameloop="demand"
          onPointerMissed={tool === 'select' ? () => onSelectFlower(null) : undefined}
          fallback={<p className="studio-workspace-message">The 3D preview requires WebGL.</p>}
        >
          <BouquetScene count={count} hasDesign={hasDesign} tool={tool} actionsRef={actions} onZoom={setZoom}
            onSelect={tool === 'select' ? onSelectFlower : undefined} />
        </Canvas>
      </div>
    </section>
  )
}
