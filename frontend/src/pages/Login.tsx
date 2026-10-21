import { useState } from 'react'
import type { FormEvent } from 'react'
import './Login.css'

// Propriétés reçues depuis App.tsx
type LoginProps = {
  onLoginSuccess: (token: string) => void
}

function Login({ onLoginSuccess }: LoginProps) {
  // États du formulaire
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  // États de l'interface
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  // Connexion de l'utilisateur
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setError('')
    setIsLoading(true)

    try {
      const response = await fetch('http://localhost:3000/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          password,
        }),
      })

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Adresse e-mail ou mot de passe incorrect.')
        }

        throw new Error('Une erreur est survenue lors de la connexion.')
      }

      const data: { accessToken: string } = await response.json()

      if (!data.accessToken) {
        throw new Error('Token JWT manquant dans la réponse.')
      }

      // Effacer le mot de passe après connexion
      setPassword('')

      console.log('Connexion réussie : token JWT reçu')

      // Transmettre le JWT au composant App.tsx
      onLoginSuccess(data.accessToken)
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

  return (
    <main className="login-page">
      <section className="login-card">
        <h1>Connexion à DataShare</h1>

        <form className="login-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="email">Adresse e-mail</label>

            <input
              type="email"
              id="email"
              name="email"
              placeholder="exemple@email.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Mot de passe</label>

            <input
              type="password"
              id="password"
              name="password"
              placeholder="Votre mot de passe"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          {error && (
            <p role="alert" style={{ color: '#dc2626', margin: 0 }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            className="login-button"
            disabled={isLoading}
          >
            {isLoading ? 'Connexion en cours...' : 'Se connecter'}
          </button>
        </form>
      </section>
    </main>
  )
}

export default Login