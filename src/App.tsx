import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes } from 'react-router'
import { AppHeader } from './components/layout/AppHeader'
import { useAuth } from './hooks/useAuth'
import { DashboardPage } from './pages/DashboardPage'
import { LoginPage } from './pages/LoginPage'

const BouquetEditorPage = lazy(() => import('./pages/BouquetEditorPage'))

function LoadingScreen({ children }: { children: string }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <p className="text-sm font-medium text-moss" role="status">{children}</p>
    </main>
  )
}

export default function App() {
  const { user, isLoading } = useAuth()

  if (isLoading) return <LoadingScreen>Checking your session…</LoadingScreen>

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <LoginPage />} />
      <Route element={user ? (
        <div key={user.uid} className="min-h-dvh bg-canvas">
          <Outlet />
        </div>
      ) : <Navigate to="/login" replace />}>
        <Route element={user && <><AppHeader user={user} /><Outlet /></>}>
          <Route path="/dashboard" element={user && <DashboardPage key="dashboard" user={user} />} />
          <Route path="/my-bouquets" element={user && <DashboardPage key="library" user={user} libraryOnly />} />
        </Route>
        <Route
          path="/studio/:bouquetId"
          element={user && (
            <Suspense fallback={<p className="p-8 text-center text-moss" role="status">Opening the editor…</p>}>
              <BouquetEditorPage userId={user.uid} />
            </Suspense>
          )}
        />
      </Route>
      <Route path="*" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
    </Routes>
  )
}
