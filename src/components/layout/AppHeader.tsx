import type { User } from 'firebase/auth'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { signOutUser } from '../../services/auth'
import { AppBrand } from './AppBrand'

const navigation = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'My Bouquets', to: '/my-bouquets' },
  { label: 'Studio', to: '/studio/new' },
]

function NavLink({ label, to, active, mobile = false }: {
  label: string
  to: string
  active: boolean
  mobile?: boolean
}) {
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      className={`${mobile ? 'mobile-nav-link' : 'desktop-nav-link'} ${active ? 'is-active' : ''}`}
    >
      {label}
      {mobile && <span aria-hidden="true">→</span>}
    </Link>
  )
}

export function AppHeader({ user }: { user: User }) {
  const { pathname } = useLocation()
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState(false)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const displayName = user.displayName?.trim() || user.email || 'Google account'

  useEffect(() => setIsMenuOpen(false), [pathname])

  async function handleSignOut() {
    setIsSigningOut(true)
    setSignOutError(false)

    try {
      await signOutUser()
    } catch {
      setSignOutError(true)
      setIsSigningOut(false)
    }
  }

  return (
    <header className="app-header">
      <div className="mx-auto flex min-h-[5.25rem] w-full max-w-[90rem] items-center gap-3 px-4 sm:px-6 lg:px-10">
        <Link className="shrink-0 py-3" to="/dashboard" aria-label="FloraForm dashboard">
          <AppBrand />
        </Link>

        <nav aria-label="Main navigation" className="ml-auto hidden items-center gap-8 md:flex lg:ml-[clamp(3rem,9vw,9rem)]">
          {navigation.map(({ label, to }) => {
            const active = to === '/studio/new' ? pathname.startsWith('/studio/') : pathname === to
            return <NavLink key={to} label={label} to={to} active={active} />
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <details key={pathname} className="account-details relative z-30">
            <summary aria-label={`Account for ${displayName}`} className="account-summary">
              <span className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-olive text-xs font-semibold text-white" aria-hidden="true">
                {Array.from(displayName).slice(0, 2).join('').toUpperCase()}
                {user.photoURL && user.photoURL !== failedPhotoUrl && (
                  <img
                    src={user.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 size-full object-cover"
                    onError={() => setFailedPhotoUrl(user.photoURL)}
                  />
                )}
              </span>
              <span className="hidden max-w-36 truncate text-sm font-medium text-forest lg:block">{displayName}</span>
              <svg aria-hidden="true" viewBox="0 0 12 8" className="chevron hidden w-2.5 text-secondary sm:block" fill="none">
                <path d="m1 1.5 5 5 5-5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </summary>

            <div className="account-menu absolute right-0 top-full mt-2 w-64 rounded-2xl border border-line bg-warm-white p-3 shadow-[0_18px_45px_rgba(40,60,50,0.12)]">
              <p className="wrap-anywhere px-2 text-sm font-medium text-forest">{displayName}</p>
              {user.email && user.email !== displayName && (
                <p className="mt-1 wrap-anywhere px-2 text-xs text-secondary">{user.email}</p>
              )}
              <div className="my-3 h-px bg-line" />
              <button
                type="button"
                className="min-h-11 w-full rounded-xl px-2 text-left text-sm font-medium text-forest transition-colors hover:bg-sage-soft disabled:cursor-wait disabled:opacity-60"
                disabled={isSigningOut}
                onClick={handleSignOut}
              >
                {isSigningOut ? 'Signing out…' : 'Sign out'}
              </button>
              {signOutError && (
                <p role="alert" className="mt-2 px-2 text-sm text-red-800">Could not sign out. Please try again.</p>
              )}
            </div>
          </details>

          <button
            type="button"
            className="menu-toggle md:hidden"
            aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setIsMenuOpen((open) => !open)}
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" aria-hidden="true">
              {isMenuOpen ? (
                <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              ) : (
                <path d="M4 7.5h16M4 12h16M4 16.5h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </div>

      <div id="mobile-navigation" className={`mobile-nav-panel md:hidden ${isMenuOpen ? 'is-open' : ''}`}>
        <nav aria-label="Mobile navigation" className="mx-auto w-full max-w-[90rem] overflow-hidden px-4 sm:px-6">
          <div className="border-t border-line py-3">
            {navigation.map(({ label, to }) => {
              const active = to === '/studio/new' ? pathname.startsWith('/studio/') : pathname === to
              return <NavLink key={to} label={label} to={to} active={active} mobile />
            })}
          </div>
        </nav>
      </div>
    </header>
  )
}
