import { useId } from 'react'
import { useBouquetStore } from '../../stores/useBouquetStore'
import { accessoryColors, applyWrapperPreset, defaultRibbon, ribbonSizeRange, ribbonStyles, wrapperKinds, wrapperRanges, type RibbonStyle, type WrapperKind } from '../../types/accessories'

function AccessoryColor({ label, value, onChange }: { label: string; value: string; onChange: (color: string, fromPicker?: boolean) => void }) {
  const finishEdit = useBouquetStore((state) => state.finishEdit)
  const id = useId()

  return (
    <fieldset className="studio-accessory-color">
      <legend>{label}</legend>
      <div className="studio-accessory-swatches">
        {accessoryColors.map(({ label: name, color }) => (
          <button key={color} type="button" title={name} aria-label={`${label}: ${name}`} aria-pressed={value === color} onClick={() => onChange(color)}>
            <span style={{ backgroundColor: color }} aria-hidden="true" />
          </button>
        ))}
      </div>
      <label className="studio-custom-color" htmlFor={id}>
        <input id={id} type="color" aria-label={`Custom ${label.toLowerCase()}`} value={value} onInput={(event) => onChange(event.currentTarget.value, true)} onBlur={finishEdit} />
        <span>Custom color <small>{value.toUpperCase()}</small></span>
      </label>
    </fieldset>
  )
}

function AccessorySlider({ label, value, onChange, range, unit = '%' }: {
  label: string
  value: number
  onChange: (value: number) => void
  range: { min: number; max: number; step: number }
  unit?: '%' | '°'
}) {
  const id = useId()
  const finishEdit = useBouquetStore((state) => state.finishEdit)
  const display = `${value}${unit}`
  return (
    <div className="studio-slider">
      <div className="flex justify-between gap-3">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{display}</output>
      </div>
      <input id={id} type="range" {...range} value={value} aria-valuetext={display}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
        onBlur={finishEdit} onPointerUp={finishEdit} onPointerCancel={finishEdit} onKeyUp={finishEdit}
      />
    </div>
  )
}

const wrapperSliders = [
  { key: 'size', label: 'Wrapper size' },
  { key: 'height', label: 'Wrapper height' },
  { key: 'rotation', label: 'Wrapper rotation' },
] as const

export function WrapperOptions() {
  const id = useId()
  const wrapper = useBouquetStore((state) => state.draft.wrapper)
  const ribbon = useBouquetStore((state) => state.draft.ribbon)
  const update = useBouquetStore((state) => state.updateWrapper)
  const updateRibbon = useBouquetStore((state) => state.updateRibbon)

  return (
    <div className="studio-accessory-settings">
      <label className="studio-accessory-field" htmlFor={id}>
        Wrapper material
        <select id={id} value={wrapper.kind} onChange={(event) => {
          const kind = event.currentTarget.value as WrapperKind | 'none'
          update(kind === 'none' ? { kind } : applyWrapperPreset(kind))
          // Kraft paper defaults to florist's twine, while preserving any custom ribbon choice.
          if (kind === 'kraft' && ribbon.style === defaultRibbon.style && ribbon.color === defaultRibbon.color) {
            updateRibbon({ style: 'twine', color: '#8a6845' }, 'style')
          } else if (kind !== 'kraft' && ribbon.style === 'twine' && ribbon.color === '#8a6845') {
            updateRibbon({ style: defaultRibbon.style, color: defaultRibbon.color }, 'style')
          }
        }}>
          <option value="none">No wrapper</option>
          {Object.entries(wrapperKinds).map(([kind, { label }]) => <option key={kind} value={kind}>{label}</option>)}
        </select>
      </label>
      {wrapper.kind !== 'none' && (
        <>
          <AccessoryColor label="Wrapper color" value={wrapper.color} onChange={(color, fromPicker) => update({ color }, fromPicker ? 'color' : undefined)} />
          {wrapperSliders.map(({ key, label }) => (
            <AccessorySlider key={key} label={label} range={wrapperRanges[key]} value={wrapper[key]} unit={key === 'rotation' ? '°' : '%'} onChange={(value) => update({ [key]: value }, key)} />
          ))}
          <button type="button" className="studio-accessory-remove" onClick={() => update({ kind: 'none' })}>Remove wrapper</button>
        </>
      )}
    </div>
  )
}

export function RibbonOptions() {
  const id = useId()
  const ribbon = useBouquetStore((state) => state.draft.ribbon)
  const update = useBouquetStore((state) => state.updateRibbon)

  return (
    <div className="studio-accessory-settings">
      <label className="studio-accessory-field" htmlFor={id}>
        Ribbon style
        <select id={id} value={ribbon.style} onChange={(event) => update({ style: event.currentTarget.value as RibbonStyle | 'none' })}>
          <option value="none">No ribbon</option>
          {Object.entries(ribbonStyles).map(([style, label]) => <option key={style} value={style}>{label}</option>)}
        </select>
      </label>
      {ribbon.style !== 'none' && (
        <>
          <AccessoryColor label="Ribbon color" value={ribbon.color} onChange={(color, fromPicker) => update({ color }, fromPicker ? 'color' : undefined)} />
          <AccessorySlider label="Ribbon size" range={ribbonSizeRange} value={ribbon.size} onChange={(size) => update({ size }, 'size')} />
          <button type="button" className="studio-accessory-remove" onClick={() => update({ style: 'none' })}>Remove ribbon</button>
        </>
      )}
    </div>
  )
}
