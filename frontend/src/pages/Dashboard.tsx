import { useState, type FormEvent } from 'react'
import './Dashboard.css'

type DashboardProps = {
  accessToken: string
  onLogout: () => void
}

type UploadResult = {
  id: string
  originalName: string
  size: string
  expiresAt: string
  downloadToken: string
  downloadPath: string
}

function Dashboard({ accessToken, onLogout }: DashboardProps) {
  const [file, setFile] = useState<File | null>(null)
  const [expirationDays, setExpirationDays] = useState(7)
  const [password, setPassword] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<UploadResult | null>(null)

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setError('')
    setResult(null)

    if (!file) {
      setError('Veuillez sélectionner un fichier.')
      return
    }

    if (file.size > 1_000_000_000) {
      setError('Le fichier dépasse la limite de 1 Go.')
      return
    }

    if (password && password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.')
      return
    }

    const formData = new FormData()
    formData.append('file', file)
    formData.append('expirationDays', String(expirationDays))

    if (password) {
      formData.append('password', password)
    }

    setIsUploading(true)

    try {
      const response = await fetch('http://localhost:3000/files', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        body: formData,
      })

      const data: unknown = await response.json()

      if (!response.ok) {
        const apiError = data as {
          message?: string | string[]
        }

        const message = apiError.message

        throw new Error(
          Array.isArray(message)
            ? message.join(', ')
            : message || "Erreur lors de l'envoi du fichier",
        )
      }

      const uploadedFile = data as UploadResult

      setResult(uploadedFile)
      setFile(null)
      setPassword('')

      // Réinitialiser également le champ de sélection de fichier.
      const fileInput = document.getElementById(
        'upload-file',
      ) as HTMLInputElement | null

      if (fileInput) {
        fileInput.value = ''
      }
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Une erreur inattendue s'est produite",
      )
    } finally {
      setIsUploading(false)
    }
  }

  const shareLink = result
    ? `http://localhost:5173/download/${result.downloadToken}`
    : ''

  return (
    <main className="dashboard">
      <header className="dashboard-header">
        <div>
          <h1>Bienvenue sur DataShare</h1>
          <p>Votre espace personnel de partage de fichiers.</p>
        </div>

        <button
          type="button"
          className="dashboard-logout-button"
          onClick={onLogout}
        >
          Se déconnecter
        </button>
      </header>

      <div className="dashboard-content">
        <section className="dashboard-card">
          <h2>📤 Envoyer un fichier</h2>

          <p>
            Déposez un fichier et générez un lien de partage sécurisé.
          </p>

          <form className="upload-form" onSubmit={handleUpload}>
            <label htmlFor="upload-file">
              Fichier (maximum 1 Go)
            </label>

            <input
              id="upload-file"
              type="file"
              required
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null)
                setResult(null)
              }}
            />

            <label htmlFor="expiration-days">
              Durée de validité
            </label>

            <select
              id="expiration-days"
              value={expirationDays}
              onChange={(event) =>
                setExpirationDays(Number(event.target.value))
              }
            >
              {[1, 2, 3, 4, 5, 6, 7].map((days) => (
                <option key={days} value={days}>
                  {days} jour{days > 1 ? 's' : ''}
                </option>
              ))}
            </select>

            <label htmlFor="upload-password">
              Mot de passe (facultatif)
            </label>

            <input
              id="upload-password"
              type="password"
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="6 caractères minimum"
              autoComplete="new-password"
            />

            <button
              type="submit"
              className="upload-button"
              disabled={isUploading}
            >
              {isUploading
                ? 'Envoi en cours...'
                : 'Envoyer le fichier'}
            </button>
          </form>

          {error && (
            <p className="upload-error" role="alert">
              {error}
            </p>
          )}

          {result && (
            <div className="upload-success">
              <h3>Fichier envoyé avec succès !</h3>

              <p>
                <strong>Nom :</strong> {result.originalName}
              </p>

              <p>
                <strong>Expiration :</strong>{' '}
                {new Date(result.expiresAt).toLocaleString('fr-FR')}
              </p>

              <label htmlFor="share-link">
                Lien de partage
              </label>

              <input
                id="share-link"
                type="text"
                readOnly
                value={shareLink}
                onFocus={(event) => event.target.select()}
              />

              <button
                type="button"
                className="copy-button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(shareLink)
                  } catch {
                    setError(
                      'Copie impossible. Sélectionnez le lien pour le copier.',
                    )
                  }
                }}
              >
                Copier le lien
              </button>
            </div>
          )}
        </section>

        <section className="dashboard-card">
          <h2>📁 Mes fichiers</h2>

          <p>
            Retrouvez ici votre historique de fichiers partagés.
          </p>

          <p>
            Cette fonctionnalité sera connectée à l'API lors de US05.
          </p>
        </section>
      </div>
    </main>
  )
}

export default Dashboard