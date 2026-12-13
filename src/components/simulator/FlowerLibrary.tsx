import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Flower, Flower2, Leaf, Minus, Paintbrush, Plus, Search, Sprout, X } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { flowerCatalog, getFlowerCount, type FlowerDefinition, type FlowerVariant, type FlowerVariantId } from '../../types/bouquet'
import { useBouquetStore } from '../../stores/useBouquetStore'
import { StudioIconButton } from './EditorControls'
import { FlowerThumbnail } from './FlowerThumbnail'

const categories = [
  { label: 'All Flowers', icon: Flower },
  { label: 'Focal Flowers', icon: Flower2 },
  { label: 'Fillers', icon: Sprout },
  { label: 'Greenery', icon: Leaf },
] as const
type Category = (typeof categories)[number]['label']

function getCategory(flower: FlowerDefinition, variant: FlowerVariant): Exclude<Category, 'All Flowers'> {
  if (variant.id === 'carnation:green-trick') return 'Greenery'
  if (flower.id === 'statice' || flower.id === 'carnation') return 'Fillers'
  return 'Focal Flowers'
}

function FlowerCard({ flower, variants, selected, arrangedSelection, onColorChange, onSelect }: {
  flower: FlowerDefinition
  variants: FlowerVariant[]
  selected?: FlowerVariantId
  arrangedSelection: FlowerVariantId | null
  onColorChange: (id: FlowerVariantId) => void
  onSelect: (id: FlowerVariantId) => void
}) {
  const variant = variants.find(({ id }) => id === selected) ?? variants[0]
  const count = useBouquetStore((state) => state.draft.counts[variant.id] ?? 0)
  const speciesCount = useBouquetStore((state) => getFlowerCount(state.draft.counts, flower))
  const setStemCount = useBouquetStore((state) => state.setStemCount)
  const recolorStem = useBouquetStore((state) => state.recolorStem)
  const label = `${variant.name} ${flower.name}`
  const atLimit = speciesCount >= flower.maxCount
  const recolorFrom = flower.variants.find(({ id }) => id === arrangedSelection && id !== variant.id)

  return (
    <li className="studio-flower-card">
      <div className="studio-flower-image">
        {count > 0 ? (
          <button type="button" className="studio-card-select" aria-label={`Select ${label} in bouquet`} aria-pressed={arrangedSelection === variant.id} onClick={() => onSelect(variant.id)}>
            <FlowerThumbnail variant={variant} large />
          </button>
        ) : <FlowerThumbnail variant={variant} large />}
      </div>
      <div className="studio-flower-caption">
        <h3>{flower.name}</h3>
        <span className="studio-muted">{getCategory(flower, variant)}</span>
      </div>
      <div className="studio-flower-colors">
        <div className="studio-flower-swatches" role="group" aria-label={`${flower.name} colors`}>
          {variants.map(({ id, name, color }) => (
            <button key={id} type="button" aria-label={`${flower.name}, ${name}`} title={name} aria-pressed={id === variant.id} onClick={() => onColorChange(id)}>
              <span style={{ backgroundColor: color }} aria-hidden="true" />
            </button>
          ))}
        </div>
        {recolorFrom && (
          <StudioIconButton icon={Paintbrush} label={`Recolor selected stem to ${variant.name}`} onClick={() => {
            recolorStem(flower, recolorFrom.id, variant.id)
            onSelect(variant.id)
          }} />
        )}
      </div>
      <div className="studio-flower-actions">
        <StudioIconButton icon={Minus} label={`Remove one ${label}`} onClick={() => setStemCount(flower, variant, (current) => current - 1)} disabled={count === 0} />
        <span aria-label={`${count} ${label} stems`} title={`${speciesCount} of ${flower.maxCount} ${flower.name} stems in use`}>{count}</span>
        <StudioIconButton icon={Plus} label={`Add one ${label}`} disabled={atLimit} onClick={() => {
          setStemCount(flower, variant, (current) => current + 1)
          onSelect(variant.id)
        }} />
      </div>
    </li>
  )
}

export function FlowerLibrary({ selected, onSelect }: { selected: FlowerVariantId | null; onSelect: (id: FlowerVariantId) => void }) {
  const list = useRef<HTMLUListElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const searchId = useId()
  const drawerId = useId()
  const [activeCategory, setActiveCategory] = useState<Category>('All Flowers')
  const [hoveredCategory, setHoveredCategory] = useState<Category | null>(null)
  const [pinned, setPinned] = useState(false)
  const [query, setQuery] = useState('')
  const [colors, setColors] = useState<Partial<Record<FlowerDefinition['id'], FlowerVariantId>>>({})
  const [canScroll, setCanScroll] = useState({ left: false, right: false })
  const category = hoveredCategory ?? activeCategory
  const open = pinned || hoveredCategory !== null
  const term = query.trim().toLowerCase()
  const inventory = flowerCatalog.flatMap((flower) => {
    const matchesFlower = `${flower.name} ${flower.botanicalName}`.toLowerCase().includes(term)
    const variants = flower.variants.filter((variant) =>
      (category === 'All Flowers' || getCategory(flower, variant) === category) &&
      (matchesFlower || `${variant.name} ${getCategory(flower, variant)}`.toLowerCase().includes(term)),
    )
    return variants.length > 0 ? [{ flower, variants }] : []
  })

  function updateScroll() {
    const element = list.current
    if (!element) return
    const left = element.scrollLeft > 1
    const right = element.scrollLeft + element.clientWidth < element.scrollWidth - 1
    setCanScroll((previous) => previous.left === left && previous.right === right ? previous : { left, right })
  }

  useLayoutEffect(() => {
    const element = list.current
    if (!element) return
    element.scrollLeft = 0
    updateScroll()
    const observer = new ResizeObserver(updateScroll)
    observer.observe(element)
    return () => observer.disconnect()
  }, [category, term])

  useEffect(() => {
    const element = list.current
    if (!element || !open) return

    function scrollWithWheel(event: WheelEvent) {
      if (!element || event.ctrlKey || event.metaKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return
      if (element.scrollWidth <= element.clientWidth) return
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? element.clientWidth : 1
      event.preventDefault()
      element.scrollBy({ left: event.deltaY * unit, behavior: 'instant' })
    }

    element.addEventListener('wheel', scrollWithWheel, { passive: false })
    return () => element.removeEventListener('wheel', scrollWithWheel)
  }, [open])

  function scrollLibrary(direction: -1 | 1) {
    const element = list.current
    if (!element) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    element.scrollBy({ left: direction * Math.max(168, element.clientWidth * 0.75), behavior: reducedMotion ? 'instant' : 'smooth' })
  }

  function pinCategory(next: Category) {
    setActiveCategory(next)
    setHoveredCategory(null)
    setPinned(true)
  }

  return (
    <section aria-labelledby="flower-library-title" className={`studio-library${open ? ' is-open' : ''}`} onPointerLeave={() => setHoveredCategory(null)}>
      <div className="studio-library-header">
        <h2 id="flower-library-title"><Flower2 size={17} strokeWidth={1.65} aria-hidden="true" />Flower Library</h2>
        <div className="studio-library-filters" role="group" aria-label="Flower categories">
          {categories.map(({ label, icon: Icon }) => (
            <button
              type="button"
              key={label}
              aria-pressed={category === label}
              aria-controls={drawerId}
              onPointerEnter={(event) => {
                if (event.pointerType === 'mouse') setHoveredCategory(label)
              }}
              onClick={() => pinCategory(label)}
            >
              <Icon size={16} strokeWidth={1.65} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
        <StudioIconButton icon={open ? ChevronDown : ChevronUp} label={open ? 'Collapse Flower Library' : 'Expand Flower Library'} expanded={open} controls={drawerId} onClick={() => {
          setActiveCategory(category)
          setHoveredCategory(null)
          setPinned(!open)
        }} />
      </div>
      <div id={drawerId} className="studio-library-drawer" inert={!open} onFocusCapture={() => {
        if (!pinned || hoveredCategory !== null) pinCategory(category)
      }}>
        <div className="studio-library-drawer-inner">
          <div className="studio-library-actions">
            <div className="studio-library-search">
              <label htmlFor={searchId} className="sr-only">Search flowers</label>
              <Search size={17} strokeWidth={1.65} aria-hidden="true" />
              <input ref={search} id={searchId} type="search" placeholder="Search flowers" value={query} onChange={(event) => setQuery(event.target.value)} />
              {query && <StudioIconButton icon={X} label="Clear flower search" onClick={() => {
                setQuery('')
                search.current?.focus()
              }} />}
            </div>
            <div className="studio-library-arrows" role="group" aria-label="Scroll flower library">
              <StudioIconButton icon={ChevronLeft} label="Scroll flowers left" disabled={!canScroll.left} onClick={() => scrollLibrary(-1)} />
              <StudioIconButton icon={ChevronRight} label="Scroll flowers right" disabled={!canScroll.right} onClick={() => scrollLibrary(1)} />
            </div>
          </div>
          <ul ref={list} onScroll={updateScroll} className="studio-inventory" aria-label="Available flowers" tabIndex={0}>
            {inventory.map(({ flower, variants }) => (
              <FlowerCard key={flower.id} flower={flower} variants={variants} selected={colors[flower.id]} arrangedSelection={selected} onColorChange={(id) => setColors((previous) => ({ ...previous, [flower.id]: id }))} onSelect={onSelect} />
            ))}
          </ul>
          {inventory.length === 0 && <p className="studio-library-empty studio-muted" role="status">No flowers match your search and category.</p>}
        </div>
      </div>
    </section>
  )
}
