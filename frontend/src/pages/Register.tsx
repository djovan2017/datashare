import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import './Login.css'

// =====================================================
// US03 — INSCRIPTION UTILISATEUR
// =====================================================

function Register() {
  const navigate = useNavigate()

  // =====================================================
  // ÉTATS DU FORMULAIRE
  // =====================================================

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  // =====================================================
  // ÉTATS DE L'INTERFACE
  // =====================================================

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  // =====================================================
  // US03 — SOUMISSION DU FORMULAIRE
  // =====================================================

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    // Réinitialiser les messages
    setError('')
    setSuccess('')

    // =====================================================
    // VALIDATION CÔTÉ FRONTEND
    // =====================================================

    const normalizedEmail = email.trim().toLowerCase()

    if (!normalizedEmail) {
      setError("L'adresse e-mail est obligatoire.")
      return
    }

    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.')
      return
    }

    if (password !== confirmPassword) {
      setError('Les mots de passe ne correspondent pas.')
      return
    }

    // =====================================================
    // ENVOI DE LA REQUÊTE AU BACKEND
    // =====================================================

    setIsLoading(true)

    try {
      const response = await fetch(
        'http://localhost:3000/auth/register',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: normalizedEmail,
            password,
          }),
        },
      )

      // =====================================================
      // GESTION DES ERREURS HTTP
      // =====================================================

      if (!response.ok) {
        if (response.status === 409) {
          throw new Error(
            'Cette adresse e-mail est déjà utilisée.',
          )
        }

        if (response.status === 400) {
          throw new Error(
            "Les informations saisies ne sont pas valides.",
          )
        }

        throw new Error(
          "Une erreur est survenue lors de l'inscription.",
        )
      }

      // =====================================================
      // INSCRIPTION RÉUSSIE
      // =====================================================

      setSuccess(
        'Votre compte a été créé avec succès ! Redirection vers la connexion...',
      )

      // Effacer les données sensibles du formulaire
      setPassword('')
      setConfirmPassword('')

      // Rediriger vers la page de connexion
      window.setTimeout(() => {
        navigate('/')
      }, 2000)
    } catch (error) {
      if (error instanceof Error) {
        setError(error.message)
      } else {
        setError('Une erreur inattendue est survenue.')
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
        <h1>Créer un compte DataShare</h1>

        <p>
          Inscrivez-vous pour partager vos fichiers
          facilement et en toute sécurité.
        </p>

        <form
          className="login-form"
          onSubmit={handleSubmit}
        >
          {/* ========================================= */}
          {/* ADRESSE E-MAIL */}
          {/* ========================================= */}

          <div className="form-group">
            <label htmlFor="register-email">
              Adresse e-mail
            </label>

            <input
              type="email"
              id="register-email"
              name="email"
              placeholder="exemple@email.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
              }}
              autoComplete="email"
              required
              disabled={isLoading || Boolean(success)}
            />
          </div>

          {/* ========================================= */}
          {/* MOT DE PASSE */}
          {/* ========================================= */}

          <div className="form-group">
            <label htmlFor="register-password">
              Mot de passe
            </label>

            <input
              type="password"
              id="register-password"
              name="password"
              placeholder="Minimum 8 caractères"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
              }}
              autoComplete="new-password"
              minLength={8}
              required
              disabled={isLoading || Boolean(success)}
            />
          </div>

          {/* ========================================= */}
          {/* CONFIRMATION DU MOT DE PASSE */}
          {/* ========================================= */}

          <div className="form-group">
            <label htmlFor="register-confirm-password">
              Confirmer le mot de passe
            </label>

            <input
              type="password"
              id="register-confirm-password"
              name="confirmPassword"
              placeholder="Confirmez votre mot de passe"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value)
              }}
              autoComplete="new-password"
              minLength={8}
              required
              disabled={isLoading || Boolean(success)}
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
          {/* MESSAGE DE SUCCÈS */}
          {/* ========================================= */}

          {success && (
            <p
              role="status"
              style={{
                color: '#16a34a',
                margin: 0,
              }}
            >
              {success}
            </p>
          )}

          {/* ========================================= */}
          {/* BOUTON D'INSCRIPTION */}
          {/* ========================================= */}

          <button
            type="submit"
            className="login-button"
            disabled={isLoading || Boolean(success)}
          >
            {isLoading
              ? 'Inscription en cours...'
              : "S'inscrire"}
          </button>
        </form>

        {/* ========================================= */}
        {/* LIEN VERS LA CONNEXION */}
        {/* ========================================= */}

        <p
          style={{
            marginTop: '1.5rem',
            textAlign: 'center',
          }}
        >
          Vous avez déjà un compte ?{' '}
          <Link to="/">
            Se connecter
          </Link>
        </p>
      </section>
    </main>
  )
}

export default Register
