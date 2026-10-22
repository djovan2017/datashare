import { useState } from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
} from 'react-router-dom'

import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import Download from './pages/Download'

// =====================================================
// PAGE PRINCIPALE — CONNEXION ET DASHBOARD
// =====================================================

function HomePage() {
  const [accessToken, setAccessToken] = useState<string | null>(null)

  function handleLoginSuccess(token: string) {
    setAccessToken(token)
  }

  function handleLogout() {
    setAccessToken(null)
  }

  return accessToken ? (
    <Dashboard
      accessToken={accessToken}
      onLogout={handleLogout}
    />
  ) : (
    <Login onLoginSuccess={handleLoginSuccess} />
  )
}

// =====================================================
// ROUTES DE L'APPLICATION
// =====================================================

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Page principale — connexion et dashboard */}
        <Route
          path="/"
          element={<HomePage />}
        />

        {/* US03 — Inscription utilisateur */}
        <Route
          path="/register"
          element={<Register />}
        />

        {/* US02 — Page publique de téléchargement */}
        <Route
          path="/download/:token"
          element={<Download />}
        />
      </Routes>
    </BrowserRouter>
  )
}

export default App