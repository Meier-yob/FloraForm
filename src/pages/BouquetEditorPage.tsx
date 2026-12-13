import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { BouquetCanvas } from '../components/simulator/BouquetCanvas'
import { BouquetSettings, propertyTabs, type PropertyTab } from '../components/simulator/BouquetSettings'
import { EditingTools, EditorHeader, type WorkspaceTool } from '../components/simulator/EditorControls'
import { FlowerLibrary } from '../components/simulator/FlowerLibrary'
import { readSavedBouquet, saveBouquet } from '../services/bouquetLibrary'
import { useBouquetStore } from '../stores/useBouquetStore'
import { getFlowerCount, getSelectedFlowers, getStemCount, startingBouquet, type FlowerVariantId, type SavedBouquet } from '../types/bouquet'
import './bouquet-editor.css'

const mobileQuery = '(width < 48rem)'

function savedDesign(bouquet: SavedBouquet | null) {
  const { name, counts, wrapper, ribbon, stemLength, flowerSpread, rotation } = bouquet ?? startingBouquet
  return { name, counts, wrapper, ribbon, stemLength, flowerSpread, rotation }
}

function Editor({ userId, bouquet }: { userId: string; bouquet: SavedBouquet | null }) {
  const navigate = useNavigate()
  const drawer = useRef<HTMLDialogElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [propertiesPinned, setPropertiesPinned] = useState(false)
  const [previewedTab, setPreviewedTab] = useState<PropertyTab | null>(null)
  const [tab, setTab] = useState<PropertyTab>('arrange')
  const [tool, setTool] = useState<WorkspaceTool>('select')
  const [selectedId, setSelectedId] = useState<FlowerVariantId | null>(null)
  const [attemptedSave, setAttemptedSave] = useState(false)
  const [saveError, setSaveError] = useState('')
  const counts = useBouquetStore((state) => state.draft.counts)
  const name = useBouquetStore((state) => state.draft.name)
  const selected = getSelectedFlowers(counts).find(({ variant }) => variant.id === selectedId)
  const canDuplicate = selected ? getFlowerCount(counts, selected.flower) < selected.flower.maxCount : false
  const nameError = attemptedSave && !name.trim()
  const stemCount = getStemCount(counts)
  const propertiesOpen = propertiesPinned || previewedTab !== null

  useLayoutEffect(() => {
    useBouquetStore.getState().loadBouquet(savedDesign(bouquet))
  }, [bouquet])

  useLayoutEffect(() => {
    const dialog = drawer.current
    if (!dialog) return
    if (sheetOpen && !dialog.open) dialog.showModal()
    if (!sheetOpen && dialog.open) dialog.close()
  }, [sheetOpen])

  useEffect(() => {
    const mobile = window.matchMedia(mobileQuery)
    const closeAboveMobile = (event: MediaQueryListEvent) => {
      if (!event.matches) setSheetOpen(false)
      else setPreviewedTab(null)
    }
    mobile.addEventListener('change', closeAboveMobile)
    return () => mobile.removeEventListener('change', closeAboveMobile)
  }, [])

  useEffect(() => {
    function handleHistory(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.defaultPrevented) return
      if (event.target instanceof HTMLElement && (event.target.matches('input, textarea, select') || event.target.isContentEditable)) return
      const key = event.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      event.preventDefault()
      const { undo, redo } = useBouquetStore.getState()
      if (key === 'y' || event.shiftKey) redo()
      else undo()
    }
    window.addEventListener('keydown', handleHistory)
    return () => window.removeEventListener('keydown', handleHistory)
  }, [])

  function pinProperties(nextTab: PropertyTab) {
    setTab(nextTab)
    setPreviewedTab(null)
    setPropertiesPinned(true)
  }

  function toggleProperties() {
    if (propertiesOpen) {
      setPropertiesPinned(false)
      setPreviewedTab(null)
    } else setPropertiesPinned(true)
  }

  function changeSelectedCount(change: -1 | 1) {
    if (!selected) return
    const { flower, variant } = selected
    useBouquetStore.getState().setStemCount(flower, variant, (count) => count + change)
  }

  function handleSave() {
    const draft = useBouquetStore.getState().draft
    const name = draft.name.trim()
    setSaveError('')
    if (!name) {
      setAttemptedSave(true)
      nameRef.current?.focus()
      return
    }

    const now = new Date().toISOString()
    try {
      saveBouquet(userId, {
        ...draft,
        id: bouquet?.id ?? crypto.randomUUID(),
        name,
        createdAt: bouquet?.createdAt ?? now,
        updatedAt: now,
        retiredCounts: bouquet?.retiredCounts,
      })
    } catch {
      setSaveError('Could not save your bouquet in this browser. Please try again.')
      return
    }

    navigate('/dashboard', { replace: true })
  }

  const settings = { tab, setTab, selected: selected?.variant.id ?? null, onSelect: setSelectedId }

  return (
    <div className="studio-shell">
      <h1 className="sr-only">FloraForm Bouquet Editor</h1>
      <EditorHeader onSave={handleSave} nameRef={nameRef} nameError={nameError} isSaved={Boolean(bouquet)} />
      <main className="studio-main">
        {nameError && <p role="alert" id="studio-name-error" className="studio-notice is-error">Enter a bouquet name to save.</p>}
        {saveError && <p role="alert" className="studio-notice is-error">{saveError}</p>}
        {bouquet?.retiredCounts && (
          <p className="studio-notice">This bouquet contains flowers from the previous library. Their counts are saved, and the preview shows the flowers currently available.</p>
        )}

        <div className={`studio-grid${propertiesOpen ? ' is-properties-open' : ''}`}>
          <EditingTools tool={tool} setTool={setTool} onDuplicate={() => changeSelectedCount(1)} onRemove={() => changeSelectedCount(-1)} canDuplicate={canDuplicate} canRemove={Boolean(selected)} />
          <BouquetCanvas tool={tool} onSelectFlower={setSelectedId} selectedLabel={selected ? `${selected.variant.name} ${selected.flower.name}` : undefined} />
          <aside id="studio-properties" aria-label="Properties" className="studio-properties" onPointerLeave={() => setPreviewedTab(null)}>
            <BouquetSettings
              {...settings}
              tab={previewedTab ?? tab}
              setTab={pinProperties}
              dock={{ open: propertiesOpen, pinned: propertiesPinned, onPreview: setPreviewedTab, onToggle: toggleProperties }}
            />
          </aside>
          <FlowerLibrary selected={settings.selected} onSelect={setSelectedId} />
        </div>
        <footer className="studio-footer">
          <span>{stemCount} {stemCount === 1 ? 'stem' : 'stems'}</span>
          <span>{selected ? `Selected: ${selected.variant.name} ${selected.flower.name}` : 'Drag to orbit · Scroll or pinch to zoom'}</span>
        </footer>
      </main>

      <nav className="studio-bottom-nav" aria-label="Studio properties">
        {propertyTabs.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" aria-haspopup="dialog" aria-controls="studio-sheet" aria-expanded={sheetOpen && tab === id} onClick={() => {
            setTab(id)
            setSheetOpen(true)
          }}>
            <Icon size={18} strokeWidth={1.65} aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>
      <dialog id="studio-sheet" ref={drawer} className="studio-sheet" aria-labelledby="studio-sheet-title" onClose={() => setSheetOpen(false)}>
        {sheetOpen && <BouquetSettings {...settings} onClose={() => setSheetOpen(false)} />}
      </dialog>
    </div>
  )
}

function SavedEditor({ userId, id }: { userId: string; id: string }) {
  const [bouquet] = useState(() => {
    try {
      return readSavedBouquet(userId, id)
    } catch {
      return null
    }
  })

  if (bouquet) return <Editor userId={userId} bouquet={bouquet} />

  return (
    <main className="studio-shell p-6 sm:p-10">
      <h1 className="studio-display text-2xl">Bouquet unavailable</h1>
      <p className="studio-muted mt-2">This bouquet could not be opened from your library in this browser.</p>
      <Link to="/my-bouquets" className="mt-3 inline-flex min-h-11 items-center underline">Back to My Bouquets</Link>
    </main>
  )
}

export default function BouquetEditorPage({ userId }: { userId: string }) {
  const { bouquetId } = useParams()

  return !bouquetId || bouquetId === 'new'
    ? <Editor key="new" userId={userId} bouquet={null} />
    : <SavedEditor key={bouquetId} userId={userId} id={bouquetId} />
}
