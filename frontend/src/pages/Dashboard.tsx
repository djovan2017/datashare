import { useCallback, useEffect, useState, type FormEvent } from 'react'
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

type HistoryFile = {
  id: string
  originalName: string
  size: string
  mimeType: string
  createdAt: string
  expiresAt: string
  protected: boolean
  expired: boolean
  status: 'active' | 'expired'
  downloadToken: string | null
  downloadPath: string | null
}

function formatFileSize(size: string): string {
  const bytes = Number(size)

  if (!Number.isFinite(bytes) || bytes < 0) {
    return 'Taille inconnue'
  }

  if (bytes < 1024) {
    return `${bytes} octets`
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} Ko`
  }

  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`
  }

  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} Go`
}

function formatDate(date: string): string {
  return new Date(date).toLocaleString('fr-FR')
}

function Dashboard({ accessToken, onLogout }: DashboardProps) {
  // =====================================================
  // US01 — ÉTAT DU TÉLÉVERSEMENT
  // =====================================================

  const [file, setFile] = useState<File | null>(null)
  const [expirationDays, setExpirationDays] = useState(7)
  const [password, setPassword] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<UploadResult | null>(null)

  // =====================================================
  // US05 — ÉTAT DE L'HISTORIQUE
  // =====================================================

  const [history, setHistory] = useState<HistoryFile[]>([])
  const [isLoadingHistory, setIsLoadingHistory] = useState(true)
  const [historyError, setHistoryError] = useState('')

  // =====================================================
  // US05 — CHARGER L'HISTORIQUE DE L'UTILISATEUR
  // =====================================================

  const loadHistory = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoadingHistory(true)
      setHistoryError('')

      try {
        const response = await fetch('http://localhost:3000/files/me', {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          signal,
        })

        if (!response.ok) {
          if (response.status === 401) {
            throw new Error(
              'Votre session est invalide ou expirée. Veuillez vous reconnecter.',
            )
          }

          throw new Error(
            "Impossible de récupérer l'historique des fichiers.",
          )
        }

        const data: unknown = await response.json()

        if (!Array.isArray(data)) {
          throw new Error(
            "Le format de l'historique est invalide.",
          )
        }

        if (!signal?.aborted) {
          setHistory(data as HistoryFile[])
        }
      } catch (caughtError) {
        if (signal?.aborted) {
          return
        }

        setHistoryError(
          caughtError instanceof Error
            ? caughtError.message
            : "Une erreur inattendue s'est produite.",
        )
      } finally {
        if (!signal?.aborted) {
          setIsLoadingHistory(false)
        }
      }
    },
    [accessToken],
  )

  // Charger l'historique dès l'ouverture du Dashboard.
  useEffect(() => {
    const controller = new AbortController()

    void loadHistory(controller.signal)

    return () => {
      controller.abort()
    }
  }, [loadHistory])

  // =====================================================
  // US01 — TÉLÉVERSER UN FICHIER
  // =====================================================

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

      // Réinitialiser le champ de sélection.
      const fileInput = document.getElementById(
        'upload-file',
      ) as HTMLInputElement | null

      if (fileInput) {
        fileInput.value = ''
      }

      // US05 : actualiser l'historique après l'envoi.
      await loadHistory()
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
        {/* =================================================
            US01 — FORMULAIRE DE TÉLÉVERSEMENT
           ================================================= */}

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
                {formatDate(result.expiresAt)}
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

        {/* =================================================
            US05 — HISTORIQUE DES FICHIERS
           ================================================= */}

        <section className="dashboard-card">
          <h2>📁 Mes fichiers</h2>

          <p>
            Retrouvez ici votre historique de fichiers partagés,
            y compris les fichiers expirés.
          </p>

          <button
            type="button"
            className="copy-button"
            onClick={() => {
              void loadHistory()
            }}
            disabled={isLoadingHistory}
          >
            {isLoadingHistory
              ? 'Chargement...'
              : 'Actualiser'}
          </button>

          {isLoadingHistory && (
            <p role="status">
              Chargement de votre historique...
            </p>
          )}

          {historyError && (
            <p className="upload-error" role="alert">
              {historyError}
            </p>
          )}

          {!isLoadingHistory &&
            !historyError &&
            history.length === 0 && (
              <p>
                Vous n'avez pas encore partagé de fichier.
              </p>
            )}

          {!isLoadingHistory &&
            !historyError &&
            history.length > 0 && (
              <div className="file-history">
                {history.map((historyFile) => {
                  // Vérifier également l'expiration côté interface.
                  const isExpired =
                    historyFile.expired ||
                    new Date(historyFile.expiresAt) <= new Date()

                  const historyShareLink =
                    !isExpired && historyFile.downloadToken
                      ? `http://localhost:5173/download/${historyFile.downloadToken}`
                      : null

                  return (
                    <article
                      key={historyFile.id}
                      className="file-history-item"
                    >
                      <h3>{historyFile.originalName}</h3>

                      <p>
                        <strong>Taille :</strong>{' '}
                        {formatFileSize(historyFile.size)}
                      </p>

                      <p>
                        <strong>Envoyé le :</strong>{' '}
                        {formatDate(historyFile.createdAt)}
                      </p>

                      <p>
                        <strong>Expire le :</strong>{' '}
                        {formatDate(historyFile.expiresAt)}
                      </p>

                      <p>
                        <strong>Protection :</strong>{' '}
                        {historyFile.protected
                          ? 'Mot de passe'
                          : 'Aucune'}
                      </p>

                      <p>
                        <strong>Statut :</strong>{' '}
                        {isExpired
                          ? '🔴 Expiré'
                          : '🟢 Disponible'}
                      </p>

                      {historyShareLink && (
                        <p>
                          <a
                            href={historyShareLink}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Ouvrir le lien de partage
                          </a>
                        </p>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
        </section>
      </div>
    </main>
  )
}

export default Dashboard