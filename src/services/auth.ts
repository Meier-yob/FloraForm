import { FirebaseError } from 'firebase/app'
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth'
import { auth } from './firebase'

export async function signInWithGoogle() {
  if (!auth) throw new Error('Firebase Authentication is not configured.')

  await signInWithPopup(auth, new GoogleAuthProvider())
}

export async function signOutUser() {
  if (!auth) throw new Error('Firebase Authentication is not configured.')

  await signOut(auth)
}

export function getSignInErrorMessage(error: unknown) {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return 'Sign-in was canceled. Select Continue with Google to try again.'
      case 'auth/popup-blocked':
        return 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.'
      case 'auth/network-request-failed':
        return 'Could not reach Google Sign-In. Check your connection and try again.'
      case 'auth/unauthorized-domain':
      case 'auth/operation-not-allowed':
      case 'auth/invalid-api-key':
        return 'Google Sign-In is unavailable for this site. Check the Firebase Authentication setup.'
    }
  }

  return 'Google Sign-In failed. Please try again.'
}
