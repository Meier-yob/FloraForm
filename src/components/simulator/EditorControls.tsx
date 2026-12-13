import { ArrowLeft, Check, Copy, Maximize, Minimize, Minus, MousePointer2, Move, Package, Plus, Redo2, RotateCcw, RotateCw, Trash2, Undo2, type LucideIcon } from 'lucide-react'
import { useId, type Ref } from 'react'
import { Link } from 'react-router'
import { useBouquetStore } from '../../stores/useBouquetStore'
import { sameSettings } from '../../types/accessories'

export type WorkspaceTool = 'select' | 'move' | 'rotate'

export function StudioIconButton({ icon: Icon, label, onClick, pressed, disabled, controls, expanded }: {
  icon: LucideIcon
  label: string
  onClick: () => void
  pressed?: boolean
  disabled?: boolean
  controls?: string
  expanded?: boolean
}) {
  return (
    <button type="button" className="studio-icon" title={label} aria-label={label} aria-pressed={pressed} aria-controls={controls} aria-expanded={expanded} disabled={disabled} onClick={onClick}>
      <Icon size={17} strokeWidth={1.65} aria-hidden="true" />
    </button>
  )
}

export function EditorHeader({ onSave, nameRef, nameError, isSaved }: {
  onSave: () => void
  nameRef: Ref<HTMLInputElement>
  nameError: boolean
  isSaved: boolean
}) {
  const name = useBouquetStore((state) => state.draft.name)
  const update = useBouquetStore((state) => state.updateBouquet)
  const finishEdit = useBouquetStore((state) => state.finishEdit)
  const canUndo = useBouquetStore((state) => state.past.length > 0)
  const canRedo = useBouquetStore((state) => state.future.length > 0)
  const undo = useBouquetStore((state) => state.undo)
  const redo = useBouquetStore((state) => state.redo)
  const reset = useBouquetStore((state) => state.reset)
  const isDirty = useBouquetStore(({ draft, baseline }) => (
    draft.name !== baseline.name || !sameSettings(draft.wrapper, baseline.wrapper) || !sameSettings(draft.ribbon, baseline.ribbon) ||
    draft.stemLength !== baseline.stemLength || draft.rotation !== baseline.rotation ||
    draft.flowerSpread !== baseline.flowerSpread ||
    Object.keys(draft.counts).length !== Object.keys(baseline.counts).length ||
    Object.entries(draft.counts).some(([id, count]) => baseline.counts[id as keyof typeof baseline.counts] !== count)
  ))
  const nameId = useId()

  return (
    <header className="studio-header">
      <Link to="/dashboard" className="studio-brand" aria-label="FloraForm dashboard" title="Back to dashboard">
        <ArrowLeft size={17} strokeWidth={1.65} aria-hidden="true" />
        <span>FloraForm</span>
      </Link>
      <form className="studio-name" onSubmit={(event) => {
        event.preventDefault()
        onSave()
      }}>
        <label htmlFor={nameId} className="sr-only">Bouquet name</label>
        <input
          id={nameId}
          ref={nameRef}
          value={name}
          placeholder="Untitled bouquet"
          maxLength={80}
          aria-invalid={nameError}
          aria-describedby={nameError ? 'studio-name-error' : undefined}
          onChange={(event) => update({ name: event.target.value }, 'name')}
          onBlur={finishEdit}
        />
      </form>
      <div className="studio-history" role="group" aria-label="Edit history">
        <StudioIconButton icon={Undo2} label="Undo" onClick={undo} disabled={!canUndo} />
        <StudioIconButton icon={Redo2} label="Redo" onClick={redo} disabled={!canRedo} />
        <StudioIconButton icon={RotateCcw} label="Reset arrangement" onClick={reset} />
      </div>
      <span className="studio-save-state" role="status">
        {!isDirty && isSaved && <Check size={15} aria-hidden="true" />}
        {isDirty ? 'Unsaved changes' : isSaved ? 'Saved' : 'New design'}
      </span>
      <button type="button" className="studio-primary studio-save" onClick={onSave}>Save<span>&nbsp;Design</span></button>
    </header>
  )
}

export function EditingTools({ tool, setTool, onDuplicate, onRemove, canDuplicate, canRemove }: {
  tool: WorkspaceTool
  setTool: (tool: WorkspaceTool) => void
  onDuplicate: () => void
  onRemove: () => void
  canDuplicate: boolean
  canRemove: boolean
}) {
  return (
    <div className="studio-tools" role="group" aria-label="Editing tools">
      <StudioIconButton icon={MousePointer2} label="Select flower" pressed={tool === 'select'} onClick={() => setTool('select')} />
      <StudioIconButton icon={Move} label="Move view" pressed={tool === 'move'} onClick={() => setTool('move')} />
      <StudioIconButton icon={RotateCw} label="Rotate bouquet" pressed={tool === 'rotate'} onClick={() => setTool('rotate')} />
      <span className="studio-tools-divider" aria-hidden="true" />
      <StudioIconButton icon={Copy} label="Duplicate selected stem" onClick={onDuplicate} disabled={!canDuplicate} />
      <StudioIconButton icon={Trash2} label="Remove selected stem" onClick={onRemove} disabled={!canRemove} />
    </div>
  )
}

export function CameraControls({ zoom, zoomIn, zoomOut, reset, fullscreen, toggleFullscreen }: {
  zoom: number
  zoomIn: () => void
  zoomOut: () => void
  reset: () => void
  fullscreen: boolean
  toggleFullscreen: () => void
}) {
  return (
    <div className="studio-camera-controls" role="group" aria-label="Camera controls">
      <StudioIconButton icon={Minus} label="Zoom out" onClick={zoomOut} disabled={zoom <= 60} />
      <span aria-label={`Zoom ${zoom}%`} className="studio-zoom-value">{zoom}%</span>
      <StudioIconButton icon={Plus} label="Zoom in" onClick={zoomIn} disabled={zoom >= 170} />
      <StudioIconButton icon={RotateCcw} label="Reset camera" onClick={reset} />
      <StudioIconButton icon={fullscreen ? Minimize : Maximize} label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'} onClick={toggleFullscreen} />
    </div>
  )
}

export function WrappingButton({ onClick }: { onClick: () => void }) {
  const kind = useBouquetStore((state) => state.draft.wrapper.kind)

  return (
    <button type="button" className="studio-primary w-full" onClick={onClick}>
      <Package size={16} strokeWidth={1.7} aria-hidden="true" />
      {kind === 'none' ? 'Add Wrapping' : 'Edit Wrapping'}
    </button>
  )
}
