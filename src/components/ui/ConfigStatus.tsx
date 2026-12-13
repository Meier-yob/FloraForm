interface ConfigStatusProps {
  isConfigured: boolean
}

export function ConfigStatus({ isConfigured }: ConfigStatusProps) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-white/70 px-3 py-1.5 text-xs font-semibold text-ink/70 backdrop-blur">
      <span
        className={`size-2 rounded-full ${isConfigured ? 'bg-emerald-500' : 'bg-amber-400'}`}
        aria-hidden="true"
      />
      {isConfigured ? 'Firebase connected' : 'Demo workspace'}
    </span>
  )
}
