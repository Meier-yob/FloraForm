import type { User } from 'firebase/auth'
import { Link } from 'react-router'
import heroImage from '../assets/dashboard-hero-editorial.png'
import { BouquetCollection } from '../components/dashboard/BouquetCollection'
import { CreateBouquetLink } from '../components/dashboard/CreateBouquetLink'
import { listSavedBouquets } from '../services/bouquetLibrary'
import type { SavedBouquet } from '../types/bouquet'

function BotanicalLineArt() {
  return (
    <svg className="hero-botanical-line" viewBox="0 0 280 190" fill="none" aria-hidden="true">
      <path d="M18 180c47-43 77-86 99-157M61 138c-11-22-9-43 5-61 20 14 28 33 21 58m18-32c14-22 34-32 59-30-1 27-16 43-45 48m8-50c-6-20-1-38 14-53 17 14 21 32 13 53m-53 41c16-18 36-24 59-16-5 24-22 36-50 36" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M51 147c19 2 32 12 39 30m-4-67c12 5 20 14 24 27m28-60c2 10 1 20-4 30" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    </svg>
  )
}

export function DashboardPage({ user, libraryOnly = false }: { user: User; libraryOnly?: boolean }) {
  let bouquets: SavedBouquet[] = []
  let unavailable = false

  try {
    bouquets = listSavedBouquets(user.uid)
  } catch {
    unavailable = true
  }

  if (libraryOnly) {
    return (
      <main className="mx-auto w-full max-w-[90rem] px-4 pb-14 pt-10 sm:px-6 sm:pt-14 lg:px-10 lg:pb-20" aria-label="Bouquet library">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-5 sm:mb-10">
          <div>
            <p className="eyebrow">Your collection</p>
            <h1 id="bouquet-library-heading" className="mt-2 font-display text-[clamp(2.65rem,6vw,4.75rem)] font-medium leading-[0.95] tracking-[-0.035em] text-forest">
              Your bouquet library
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-secondary sm:text-base">Return to an arrangement or begin something entirely new.</p>
          </div>
          <CreateBouquetLink />
        </header>
        <BouquetCollection bouquets={bouquets} unavailable={unavailable} library />
        <p className="mt-5 text-xs text-secondary">Bouquets are saved in this browser.</p>
      </main>
    )
  }

  const firstName = user.displayName?.trim().split(/\s+/)[0]
  const recent = [...bouquets].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3)

  return (
    <main className="mx-auto w-full max-w-[90rem] px-4 pb-14 pt-5 sm:px-6 sm:pt-7 lg:px-10 lg:pb-20 lg:pt-9">
      <section aria-labelledby="hero-heading" className="dashboard-hero">
        <BotanicalLineArt />
        <div className="hero-copy">
          <p className="eyebrow text-forest/70">
            {firstName ? `Welcome back, ${firstName}` : 'Welcome back to your studio'}
          </p>
          <h1 id="hero-heading" className="mt-5 max-w-[9ch] font-display text-[clamp(3.25rem,6.2vw,6rem)] font-medium leading-[0.82] tracking-[-0.05em] text-forest">
            Flowers,<br />composed by you.
          </h1>
          <p className="mt-7 max-w-[35rem] text-[0.95rem] leading-7 text-[#596159] sm:text-base">
            Bring your imagination to bloom. Design, personalize, and explore your own floral arrangements in an interactive 3D studio.
          </p>
          <div className="mt-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
            <CreateBouquetLink className="max-sm:w-full" />
            <Link to="/my-bouquets" className="text-link inline-flex min-h-11 items-center gap-2 text-sm font-medium text-forest">
              Explore my bouquets <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
        <div className="hero-visual">
          <img
            src={heroImage}
            alt="An airy cream and lavender floral arrangement in an olive glass vase"
            className="hero-image"
            fetchPriority="high"
          />
        </div>
      </section>

      <div className="mt-[clamp(3.75rem,7vw,6.5rem)]">
        <BouquetCollection bouquets={bouquets} preview unavailable={unavailable} />
      </div>

      <div className="mt-[clamp(3.25rem,6vw,5.5rem)]">
        <BouquetCollection bouquets={recent} recent unavailable={unavailable} />
      </div>
      <p className="mt-7 text-xs text-secondary">Bouquets are saved in this browser.</p>
    </main>
  )
}
