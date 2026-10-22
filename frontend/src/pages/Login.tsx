import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'

import './Login.css'

// =====================================================
// US04 — CONNEXION UTILISATEUR
// =====================================================

// Propriétés reçues depuis App.tsx
type LoginProps = {
  onLoginSuccess: (token: string) => void
}

function Login({ onLoginSuccess }: LoginProps) {
  // =====================================================
  // ÉTATS DU FORMULAIRE
  // =====================================================

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  // =====================================================
  // ÉTATS DE L'INTERFACE
  // =====================================================

  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  // =====================================================
  // US04 — CONNEXION DE L'UTILISATEUR
  // =====================================================

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    // Réinitialiser les messages
    setError('')
    setIsLoading(true)

    try {
      // =====================================================
      // ENVOI DE LA REQUÊTE AU BACKEND NESTJS
      // =====================================================

      const response = await fetch(
        'http://localhost:3000/auth/login',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email,
            password,
          }),
        },
      )

      // =====================================================
      // GESTION DES ERREURS HTTP
      // =====================================================

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error(
            'Adresse e-mail ou mot de passe incorrect.',
          )
        }

        throw new Error(
          'Une erreur est survenue lors de la connexion.',
        )
      }

      // =====================================================
      // RÉCUPÉRATION DU TOKEN JWT
      // =====================================================

      const data: { accessToken: string } =
        await response.json()

      if (!data.accessToken) {
        throw new Error(
          'Token JWT manquant dans la réponse.',
        )
      }

      // Effacer le mot de passe après connexion
      setPassword('')

      console.log(
        'Connexion réussie : token JWT reçu',
      )

      // Transmettre le JWT au composant App.tsx
      onLoginSuccess(data.accessToken)
    } catch (error) {
      // =====================================================
      // AFFICHAGE DES ERREURS
      // =====================================================

      if (error instanceof Error) {
        setError(error.message)
      } else {
        setError(
          'Une erreur inattendue est survenue.',
        )
      }
    } finally {
      setIsLoading(false)
    }
  }

  // =====================================================
  // INTERFACE UTILISATEUR
  // =====================================================

  return (
    <main className="login-page">
      <section className="login-card">
        <h1>Connexion à DataShare</h1>

        <p>
          Connectez-vous pour accéder à votre espace
          de partage de fichiers.
        </p>

        <form
          className="login-form"
          onSubmit={handleSubmit}
        >
          {/* ========================================= */}
          {/* ADRESSE E-MAIL */}
          {/* ========================================= */}

          <div className="form-group">
            <label htmlFor="email">
              Adresse e-mail
            </label>

            <input
              type="email"
              id="email"
              name="email"
              placeholder="exemple@email.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
              }}
              autoComplete="email"
              required
              disabled={isLoading}
            />
          </div>

          {/* ========================================= */}
          {/* MOT DE PASSE */}
          {/* ========================================= */}

          <div className="form-group">
            <label htmlFor="password">
              Mot de passe
            </label>

            <input
              type="password"
              id="password"
              name="password"
              placeholder="Votre mot de passe"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
              }}
              autoComplete="current-password"
              required
              disabled={isLoading}
            />
          </div>

          {/* ========================================= */}
          {/* MESSAGE D'ERREUR */}
          {/* ========================================= */}

          {error && (
            <p
              role="alert"
              style={{
                color: '#dc2626',
                margin: 0,
              }}
            >
              {error}
            </p>
          )}

          {/* ========================================= */}
          {/* BOUTON DE CONNEXION */}
          {/* ========================================= */}

          <button
            type="submit"
            className="login-button"
            disabled={isLoading}
          >
            {isLoading
              ? 'Connexion en cours...'
              : 'Se connecter'}
          </button>
        </form>

        {/* ========================================= */}
        {/* US03 — LIEN VERS L'INSCRIPTION */}
        {/* ========================================= */}

        <p
          style={{
            marginTop: '1.5rem',
            textAlign: 'center',
          }}
        >
          Vous n'avez pas encore de compte ?{' '}
          <Link to="/register">
            Créer un compte
          </Link>
        </p>
      </section>
    </main>
  )
}

export default Login