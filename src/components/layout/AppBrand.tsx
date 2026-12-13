export function AppBrand() {
  return (
    <span className="inline-flex items-center gap-3.5">
      <span className="grid size-10 shrink-0 place-items-center rounded-full border border-forest/15 bg-sage-soft text-forest" aria-hidden="true">
        <svg viewBox="0 0 32 32" className="size-5" fill="none">
          <path d="M16 25V12.5m0 6.5c-3.8-.5-6-2.6-6.7-6.4 3.9-.1 6.1 2 6.7 6.4Zm0-2.8c3.5-.4 5.6-2.3 6.3-5.8-3.6-.1-5.7 1.8-6.3 5.8Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M16 12.4c-1.8-1.6-2.7-3.1-2.7-4.6A2.7 2.7 0 0 1 16 5.1a2.7 2.7 0 0 1 2.7 2.7c0 1.5-.9 3-2.7 4.6Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
        </svg>
      </span>
      <span>
        <span className="block font-display text-[1.45rem] font-medium leading-none tracking-[-0.02em]">FloraForm</span>
        <span className="mt-1 block text-[0.58rem] font-medium uppercase tracking-[0.28em] text-secondary">
          Bouquet studio
        </span>
      </span>
    </span>
  )
}
