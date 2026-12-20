import { useCallback, useEffect, useState, type FormEvent } from 'react'
import './Dashboard.css'

// =====================================================
// TYPES
// =====================================================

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

// =====================================================
// FONCTIONS UTILITAIRES
// =====================================================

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

// =====================================================
// COMPOSANT DASHBOARD
// =====================================================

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
  // US06 — ÉTAT DE LA SUPPRESSION
  // =====================================================

  const [deletingFileId, setDeletingFileId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const [deleteSuccess, setDeleteSuccess] = useState('')

  // =====================================================
  // US05 — CHARGER L'HISTORIQUE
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

  // =====================================================
  // US05 — CHARGEMENT INITIAL
  // =====================================================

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

      // Actualiser l'historique après le téléversement.
      await loadHistory()
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Une erreur inattendue s'est produite.",
      )
    } finally {
      setIsUploading(false)
    }
  }

  // =====================================================
  // US06 — SUPPRIMER UN FICHIER
  // =====================================================

  async function handleDeleteFile(historyFile: HistoryFile) {
    // Empêcher une seconde suppression simultanée.
    if (deletingFileId !== null) {
      return
    }

    // Demander confirmation à l'utilisateur.
    const confirmed = window.confirm(
      `Voulez-vous vraiment supprimer définitivement le fichier « ${historyFile.originalName} » ?\n\nCette action est irréversible.`,
    )

    // Si l'utilisateur annule, aucune requête n'est envoyée.
    if (!confirmed) {
      return
    }

    setDeletingFileId(historyFile.id)
    setDeleteError('')
    setDeleteSuccess('')

    try {
      // Appeler la route protégée du backend NestJS.
      const response = await fetch(
        `http://localhost:3000/files/${encodeURIComponent(historyFile.id)}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      )

      // Gestion des erreurs HTTP.
      if (!response.ok) {
        if (response.status === 401) {
          throw new Error(
            'Votre session est invalide ou expirée. Veuillez vous reconnecter.',
          )
        }

        if (response.status === 404) {
          throw new Error(
            'Ce fichier est introuvable ou ne vous appartient pas.',
          )
        }

        throw new Error(
          'Impossible de supprimer ce fichier. Veuillez réessayer.',
        )
      }

      // Retirer le fichier supprimé de l'historique React.
      setHistory((currentHistory) =>
        currentHistory.filter(
          (item) => item.id !== historyFile.id,
        ),
      )

      // Supprimer également son lien de partage éventuel.
      setResult((currentResult) =>
        currentResult?.id === historyFile.id
          ? null
          : currentResult,
      )

      // Afficher un message de confirmation.
      setDeleteSuccess(
        `Le fichier « ${historyFile.originalName} » a été supprimé avec succès.`,
      )
    } catch (caughtError) {
      setDeleteError(
        caughtError instanceof Error
          ? caughtError.message
          : "Une erreur inattendue s'est produite.",
      )
    } finally {
      setDeletingFileId(null)
    }
  }

  // =====================================================
  // US05 — ACTUALISER MANUELLEMENT L'HISTORIQUE
  // US06 — EFFACER LES ANCIENS MESSAGES
  // =====================================================

  function handleRefreshHistory() {
    // CORRECTION US06 :
    // Effacer le message vert après une suppression.
    setDeleteSuccess('')

    // Effacer également les anciennes erreurs.
    setDeleteError('')

    // Recharger la liste depuis le backend.
    void loadHistory()
  }

  // =====================================================
  // US01 — CONSTRUIRE LE LIEN DE PARTAGE
  // =====================================================

  const shareLink = result
    ? `http://localhost:5173/download/${result.downloadToken}`
    : ''

  // =====================================================
  // AFFICHAGE DU DASHBOARD
  // =====================================================

  return (
    <main className="dashboard">
      {/* =================================================
          EN-TÊTE
         ================================================= */}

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

          <form
            className="upload-form"
            onSubmit={handleUpload}
          >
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
                <option
                  key={days}
                  value={days}
                >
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
              onChange={(event) =>
                setPassword(event.target.value)
              }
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

          {/* Message d'erreur du téléversement */}
          {error && (
            <p
              className="upload-error"
              role="alert"
            >
              {error}
            </p>
          )}

          {/* Résultat du téléversement */}
          {result && (
            <div className="upload-success">
              <h3>Fichier envoyé avec succès !</h3>

              <p>
                <strong>Nom :</strong>{' '}
                {result.originalName}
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
                onFocus={(event) =>
                  event.target.select()
                }
              />

              <button
                type="button"
                className="copy-button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      shareLink,
                    )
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
            US06 — SUPPRESSION
           ================================================= */}

        <section className="dashboard-card">
          <h2>📁 Mes fichiers</h2>

          <p>
            Retrouvez ici votre historique de fichiers partagés,
            y compris les fichiers expirés.
          </p>

          {/* Bouton d'actualisation */}
          <button
            type="button"
            className="copy-button"
            onClick={handleRefreshHistory}
            disabled={
              isLoadingHistory ||
              deletingFileId !== null
            }
          >
            {isLoadingHistory
              ? 'Chargement...'
              : 'Actualiser'}
          </button>

          {/* =================================================
              US06 — MESSAGE DE SUPPRESSION RÉUSSIE
             ================================================= */}

          {deleteSuccess && (
            <p
              className="upload-success"
              role="status"
            >
              {deleteSuccess}
            </p>
          )}

          {/* =================================================
              US06 — MESSAGE D'ERREUR
             ================================================= */}

          {deleteError && (
            <p
              className="upload-error"
              role="alert"
            >
              {deleteError}
            </p>
          )}

          {/* =================================================
              US05 — CHARGEMENT DE L'HISTORIQUE
             ================================================= */}

          {isLoadingHistory && (
            <p role="status">
              Chargement de votre historique...
            </p>
          )}

          {historyError && (
            <p
              className="upload-error"
              role="alert"
            >
              {historyError}
            </p>
          )}

          {/* Aucun fichier */}
          {!isLoadingHistory &&
            !historyError &&
            history.length === 0 && (
              <p>
                Vous n'avez pas encore partagé de fichier.
              </p>
            )}

          {/* =================================================
              US05 — LISTE DES FICHIERS
              US06 — BOUTON SUPPRIMER
             ================================================= */}

          {!isLoadingHistory &&
            !historyError &&
            history.length > 0 && (
              <div className="file-history">
                {history.map((historyFile) => {
                  // Vérifier l'expiration côté interface.
                  const isExpired =
                    historyFile.expired ||
                    new Date(historyFile.expiresAt) <=
                      new Date()

                  // Générer un lien uniquement
                  // pour les fichiers non expirés.
                  const historyShareLink =
                    !isExpired &&
                    historyFile.downloadToken
                      ? `http://localhost:5173/download/${historyFile.downloadToken}`
                      : null

                  // Vérifier si ce fichier est en suppression.
                  const isDeleting =
                    deletingFileId === historyFile.id

                  return (
                    <article
                      key={historyFile.id}
                      className="file-history-item"
                    >
                      <h3>
                        {historyFile.originalName}
                      </h3>

                      <p>
                        <strong>Taille :</strong>{' '}
                        {formatFileSize(
                          historyFile.size,
                        )}
                      </p>

                      <p>
                        <strong>Envoyé le :</strong>{' '}
                        {formatDate(
                          historyFile.createdAt,
                        )}
                      </p>

                      <p>
                        <strong>Expire le :</strong>{' '}
                        {formatDate(
                          historyFile.expiresAt,
                        )}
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

                      {/* Lien de partage */}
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

                      {/* =================================================
                          US06 — BOUTON SUPPRIMER
                         ================================================= */}

                      <button
                        type="button"
                        className="delete-button"
                        onClick={() => {
                          void handleDeleteFile(
                            historyFile,
                          )
                        }}
                        disabled={
                          deletingFileId !== null
                        }
                        aria-label={`Supprimer le fichier ${historyFile.originalName}`}
                      >
                        {isDeleting
                          ? 'Suppression en cours...'
                          : '🗑️ Supprimer'}
                      </button>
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