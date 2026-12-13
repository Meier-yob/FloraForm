import { Flower2, Package, PanelRightClose, PanelRightOpen, Ribbon as RibbonIcon, SlidersHorizontal, X } from 'lucide-react'
import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { useBouquetStore } from '../../stores/useBouquetStore'
import { applyWrapperPreset } from '../../types/accessories'
import { flowerSpreadRange, getFlowerCount, getSelectedFlowers, getStemCount, stemLengthRange, type FlowerDefinition, type FlowerVariant, type FlowerVariantId } from '../../types/bouquet'
import { RibbonOptions, WrapperOptions } from './AccessorySettings'
import { StudioIconButton, WrappingButton } from './EditorControls'
import { FlowerThumbnail } from './FlowerThumbnail'

export const propertyTabs = [
  { id: 'arrange', label: 'Arrange', icon: SlidersHorizontal },
  { id: 'flowers', label: 'Flowers', icon: Flower2 },
  { id: 'wrap', label: 'Wrap', icon: Package },
  { id: 'ribbon', label: 'Ribbon', icon: RibbonIcon },
] as const

export type PropertyTab = (typeof propertyTabs)[number]['id']
type ArrangementControl = 'flowerSpread' | 'stemLength'

function ArrangementSlider({ field }: { field: ArrangementControl }) {
  const id = useId()
  const value = useBouquetStore((state) => state.draft[field])
  const update = useBouquetStore((state) => state.updateBouquet)
  const finishEdit = useBouquetStore((state) => state.finishEdit)
  const isLength = field === 'stemLength'
  const label = isLength ? 'Stem length' : 'Flower spread'
  const display = `${value}%`

  return (
    <div className="studio-slider">
      <div className="flex justify-between gap-3">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{display}</output>
      </div>
      <input
        type="range"
        id={id}
        {...(isLength ? stemLengthRange : flowerSpreadRange)}
        value={value}
        aria-valuetext={display}
        onChange={(event) => update({ [field]: event.target.valueAsNumber }, field)}
        onBlur={finishEdit}
        onPointerUp={finishEdit}
        onPointerCancel={finishEdit}
        onKeyUp={finishEdit}
      />
    </div>
  )
}

function StemRow({ flower, variant, count, selected, onSelect, onRemove }: {
  flower: FlowerDefinition
  variant: FlowerVariant
  count: number
  selected: boolean
  onSelect: () => void
  onRemove: () => void
}) {
  const [entry, setEntry] = useState<string | null>(null)
  const available = useBouquetStore((state) => flower.maxCount - getFlowerCount(state.draft.counts, flower))
  const setStemCount = useBouquetStore((state) => state.setStemCount)
  const label = `${variant.name} ${flower.name}`

  function changeCount(next: number) {
    if (next <= 0) onRemove()
    setStemCount(flower, variant, next)
  }

  return (
    <li className="studio-stem-row">
      <button type="button" className="studio-stem-select" aria-label={`Select ${label}`} aria-pressed={selected} onClick={onSelect}>
        <FlowerThumbnail variant={variant} />
        <span>
          <strong>{flower.name}</strong>
          <small>{variant.name}</small>
        </span>
      </button>
      <input
        type="number" min={0} max={count + available} step={1} inputMode="numeric"
        aria-label={`Quantity of ${label}`}
        value={entry ?? count}
        onChange={(event) => setEntry(event.target.value)}
        onBlur={() => {
          if (entry !== null && entry.trim() !== '') changeCount(Number(entry))
          setEntry(null)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
        }}
        className="studio-stem-number"
      />
    </li>
  )
}

function ArrangementFlowers({ selected, onSelect }: { selected: FlowerVariantId | null; onSelect: (id: FlowerVariantId) => void }) {
  const counts = useBouquetStore((state) => state.draft.counts)
  const heading = useRef<HTMLHeadingElement>(null)
  const count = getStemCount(counts)
  const flowers = getSelectedFlowers(counts)

  return (
    <div className="studio-stems">
      <div className="flex items-center justify-between gap-2">
        <h3 ref={heading} tabIndex={-1}>In your bouquet</h3>
        <span className="studio-muted text-xs" role="status">{count} {count === 1 ? 'stem' : 'stems'}</span>
      </div>
      {count === 0 ? <p className="studio-muted">Add flowers from the library below.</p> : (
        <ul>
          {flowers.map(({ flower, variant, count }) => (
            <StemRow key={variant.id} flower={flower} variant={variant} count={count} selected={selected === variant.id} onSelect={() => onSelect(variant.id)} onRemove={() => heading.current?.focus()} />
          ))}
        </ul>
      )}
    </div>
  )
}

export function BouquetSettings({ tab, setTab, selected, onSelect, onClose, dock }: {
  tab: PropertyTab
  setTab: (tab: PropertyTab) => void
  selected: FlowerVariantId | null
  onSelect: (id: FlowerVariantId) => void
  onClose?: () => void
  dock?: {
    open: boolean
    pinned: boolean
    onPreview: (tab: PropertyTab) => void
    onToggle: () => void
  }
}) {
  const id = useId()
  const tabs = useRef<HTMLDivElement>(null)
  const updateWrapper = useBouquetStore((state) => state.updateWrapper)
  const wrapperKind = useBouquetStore((state) => state.draft.wrapper.kind)
  const panelOpen = dock?.open ?? true

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = propertyTabs.length - 1
    let next: number
    switch (event.key) {
      case 'ArrowUp':
        if (!dock) return
        next = index === 0 ? last : index - 1
        break
      case 'ArrowDown':
        if (!dock) return
        next = index === last ? 0 : index + 1
        break
      case 'ArrowLeft':
        if (dock) return
        next = index === 0 ? last : index - 1
        break
      case 'ArrowRight':
        if (dock) return
        next = index === last ? 0 : index + 1
        break
      case 'Home': next = 0; break
      case 'End': next = last; break
      default: return
    }
    event.preventDefault()
    setTab(propertyTabs[next].id)
    tabs.current?.querySelectorAll('button')[next]?.focus()
  }

  return (
    <div className="studio-properties-content">
      <div className="studio-properties-heading" inert={!panelOpen}>
        <h2 id={dock ? 'studio-properties-title' : 'studio-sheet-title'}>Properties</h2>
        {onClose && (
          <StudioIconButton icon={X} label="Close properties" onClick={onClose} />
        )}
      </div>
      <div className="studio-property-rail">
        <div ref={tabs} className="studio-tabs" role="tablist" aria-label="Bouquet properties" aria-orientation={dock ? 'vertical' : 'horizontal'}>
          {propertyTabs.map(({ id: key, label, icon: Icon }, index) => (
            <button
              key={key}
              type="button"
              role="tab"
              id={`${id}-${key}`}
              aria-label={label}
              title={dock ? label : undefined}
              aria-selected={tab === key}
              aria-controls={`${id}-panel`}
              tabIndex={tab === key ? 0 : -1}
              onClick={() => setTab(key)}
              onPointerEnter={(event) => {
                if (event.pointerType === 'mouse' && !dock?.pinned) dock?.onPreview(key)
              }}
              onKeyDown={(event) => handleTabKey(event, index)}
            >
              <span>{label}</span>
              <Icon size={17} strokeWidth={1.65} aria-hidden="true" />
            </button>
          ))}
        </div>
        {dock && (
          <StudioIconButton icon={panelOpen ? PanelRightClose : PanelRightOpen} label={panelOpen ? 'Collapse properties' : 'Expand properties'} controls={`${id}-panel`} expanded={panelOpen} onClick={dock.onToggle} />
        )}
      </div>
      <div key={tab} id={`${id}-panel`} className="studio-property-scroll" role="tabpanel" aria-labelledby={`${id}-${tab}`} tabIndex={0} inert={!panelOpen} onFocusCapture={() => {
        if (dock && !dock.pinned) setTab(tab)
      }}>
        {tab === 'arrange' && (
          <>
            <ArrangementSlider field="stemLength" />
            <ArrangementSlider field="flowerSpread" />
          </>
        )}
        {tab === 'flowers' && <ArrangementFlowers selected={selected} onSelect={onSelect} />}
        {tab === 'wrap' && <WrapperOptions />}
        {tab === 'ribbon' && <RibbonOptions />}
      </div>
      {tab !== 'wrap' && (
        <div className="studio-properties-footer" inert={!panelOpen}>
          <WrappingButton onClick={() => {
            if (wrapperKind === 'none') updateWrapper(applyWrapperPreset('korean'))
            setTab('wrap')
          }} />
        </div>
      )}
    </div>
  )
}
