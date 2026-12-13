import { Link } from 'react-router'
import { getSelectedFlowers, getStemCount, type SavedBouquet } from '../../types/bouquet'
import { CreateBouquetLink } from './CreateBouquetLink'

const shortDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })
const previewPositions = ['flower-one', 'flower-two', 'flower-three', 'flower-four', 'flower-five']

function BotanicalIcon() {
  return (
    <svg viewBox="0 0 48 48" className="size-11" fill="none" aria-hidden="true">
      <path d="M24 40V17m0 11c-7-.8-11.2-4.7-12.4-11.7C18.8 16.1 23 20 24 27Zm0-5c6.4-.7 10.2-4.2 11.5-10.6-6.6-.2-10.4 3.3-11.5 10.6Z" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24 17c-3.3-2.8-4.9-5.5-4.9-8.1A4.9 4.9 0 0 1 24 4a4.9 4.9 0 0 1 4.9 4.9c0 2.6-1.6 5.3-4.9 8.1Z" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
    </svg>
  )
}

function BouquetPreview({ bouquet, compact = false }: { bouquet: SavedBouquet; compact?: boolean }) {
  const flowers = getSelectedFlowers(bouquet.counts)
    .sort((a, b) => b.count - a.count)
    .slice(0, compact ? 3 : 5)

  return (
    <div className={`bouquet-preview ${compact ? 'is-compact' : ''}`} role="img" aria-label={`Flower preview for ${bouquet.name}`}>
      <span className="preview-vase" aria-hidden="true" />
      {flowers.map(({ variant }, index) => (
        <img
          key={variant.id}
          src={variant.thumbnailUrl}
          alt=""
          aria-hidden="true"
          className={`preview-flower ${previewPositions[index]}`}
          loading="lazy"
        />
      ))}
    </div>
  )
}

function BouquetCard({ bouquet }: { bouquet: SavedBouquet }) {
  const stems = getStemCount(bouquet.counts)
  const updatedAt = new Date(bouquet.updatedAt)
  const studioPath = `/studio/${encodeURIComponent(bouquet.id)}`

  return (
    <li className="bouquet-card group">
      <Link to={studioPath} className="block overflow-hidden" aria-label={`Open ${bouquet.name} in the studio`}>
        <BouquetPreview bouquet={bouquet} />
      </Link>
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <Link to={studioPath} className="wrap-anywhere font-display text-[1.65rem] font-medium leading-none tracking-[-0.02em] text-forest hover:text-olive">
              {bouquet.name}
            </Link>
            <p className="mt-2 text-xs text-secondary">
              Modified <time dateTime={bouquet.updatedAt}>{shortDate.format(updatedAt)}</time>
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-sage-soft px-2.5 py-1 text-[0.68rem] font-medium uppercase tracking-[0.12em] text-forest/70">
            {stems} {stems === 1 ? 'stem' : 'stems'}
          </span>
        </div>
        <Link to={studioPath} className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-forest">
          Edit bouquet
          <svg viewBox="0 0 16 16" className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" fill="none" aria-hidden="true">
            <path d="M3 8h10m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
      </div>
    </li>
  )
}

function RecentList({ bouquets }: { bouquets: SavedBouquet[] }) {
  return (
    <ul className="recent-list grid gap-x-8 md:grid-cols-3">
      {bouquets.map((bouquet) => (
        <li key={bouquet.id}>
          <Link to={`/studio/${encodeURIComponent(bouquet.id)}`} className="recent-row group">
            <BouquetPreview bouquet={bouquet} compact />
            <span className="min-w-0 grow">
              <span className="block wrap-anywhere font-display text-xl font-medium leading-tight text-forest">{bouquet.name}</span>
              <span className="mt-1 block text-xs text-secondary">
                Edited <time dateTime={bouquet.updatedAt}>{shortDate.format(new Date(bouquet.updatedAt))}</time>
              </span>
            </span>
            <span aria-hidden="true" className="text-olive transition-transform duration-200 group-hover:translate-x-1">→</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function EmptyState({ recent }: { recent: boolean }) {
  if (recent) {
    return (
      <p className="border-t border-line py-7 text-sm leading-6 text-secondary">
        Your latest saved arrangements will appear here once you begin creating.
      </p>
    )
  }

  return (
    <div className="empty-bouquets">
      <span className="text-olive"><BotanicalIcon /></span>
      <div>
        <h3 className="font-display text-2xl font-medium leading-tight text-forest">Every bouquet begins with a single stem.</h3>
        <p className="mt-1 text-sm leading-6 text-secondary">Create your first arrangement and make it your own.</p>
      </div>
      <CreateBouquetLink secondary className="sm:ml-auto" />
    </div>
  )
}

export function BouquetCollection({
  bouquets,
  recent = false,
  preview = false,
  unavailable = false,
  library = false,
}: {
  bouquets: SavedBouquet[]
  recent?: boolean
  preview?: boolean
  unavailable?: boolean
  library?: boolean
}) {
  const shownBouquets = preview ? bouquets.slice(0, 3) : bouquets
  const headingId = recent ? 'recent-creations-heading' : 'my-bouquets-heading'

  return (
    <section aria-labelledby={library ? 'bouquet-library-heading' : headingId} className="min-w-0">
      {!library && (
        <header className="mb-7 flex flex-wrap items-end justify-between gap-x-5 gap-y-3 sm:mb-9">
          <div>
            <h2 id={headingId} className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-medium leading-none tracking-[-0.035em] text-forest">
              {recent ? 'Recent creations' : 'Your floral creations'}
            </h2>
            <p className="mt-2 text-sm leading-6 text-secondary sm:text-base">
              {recent ? 'A quiet look at what you have been shaping lately.' : 'A collection of arrangements made by you.'}
            </p>
          </div>
          {preview && (
            <Link to="/my-bouquets" className="text-link inline-flex min-h-11 items-center gap-2 text-sm font-medium text-forest">
              View all <span aria-hidden="true">→</span>
            </Link>
          )}
        </header>
      )}

      {unavailable ? (
        <p className="rounded-2xl border border-line bg-warm-white p-5 text-sm text-secondary">Saved bouquets could not be loaded from this browser.</p>
      ) : shownBouquets.length > 0 ? (
        recent ? <RecentList bouquets={shownBouquets} /> : (
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {shownBouquets.map((bouquet) => <BouquetCard key={bouquet.id} bouquet={bouquet} />)}
          </ul>
        )
      ) : <EmptyState recent={recent} />}
    </section>
  )
}
