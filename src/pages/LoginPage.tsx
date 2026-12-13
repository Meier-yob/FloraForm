import { useState } from 'react'
import googleLogo from '../assets/google-g.png'
import { AppBrand } from '../components/layout/AppBrand'
import { getSignInErrorMessage, signInWithGoogle } from '../services/auth'
import { isFirebaseConfigured } from '../services/firebase'

export function LoginPage() {
  const [isSigningIn, setIsSigningIn] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSignIn() {
    setIsSigningIn(true)
    setError(null)

    try {
      await signInWithGoogle()
    } catch (error) {
      setError(getSignInErrorMessage(error))
      setIsSigningIn(false)
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-8 sm:px-8">
      <section aria-labelledby="login-title" className="w-full max-w-md rounded-[2rem] border border-white bg-white/80 p-6 shadow-soft sm:p-10">
        <AppBrand />

        <h1 id="login-title" className="mt-8 font-display text-4xl font-semibold leading-tight tracking-tight">
          Sign in to your studio
        </h1>
        <p className="mt-3 text-sm leading-6 text-ink/70">
          Use your Google account to open the bouquet studio.
        </p>

        <button
          type="button"
          className="mt-7 inline-flex min-h-11 max-w-full items-center justify-center gap-2.5 rounded-full border border-[#747775] bg-white px-3 py-2.5 text-center font-['Google_Sans',Roboto,'Segoe_UI',sans-serif] text-sm font-medium leading-5 text-[#1f1f1f] transition-colors hover:bg-[#f8faff] disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isSigningIn || !isFirebaseConfigured}
          aria-busy={isSigningIn}
          aria-describedby={!isFirebaseConfigured ? 'firebase-setup-message' : undefined}
          onClick={handleSignIn}
        >
          <img src={googleLogo} alt="" className="size-[18px] shrink-0 object-contain" />
          Continue with Google
        </button>

        {isSigningIn && <p role="status" className="mt-4 text-sm text-moss">Waiting for Google Sign-In…</p>}
        {error && <p role="alert" className="mt-4 text-sm leading-6 text-red-800">{error}</p>}
        {!isFirebaseConfigured && (
          <p id="firebase-setup-message" className="mt-4 text-sm leading-6 text-ink/70">
            Google Sign-In is unavailable until Firebase is configured.
          </p>
        )}
      </section>
    </main>
  )
}
