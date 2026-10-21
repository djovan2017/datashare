import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'

// =====================================================
// CONFIGURATION DE L'API
// =====================================================

const API_URL = 'http://localhost:3000'

// =====================================================
// TYPES TYPESCRIPT
// =====================================================

type FileInfo = {
  originalName: string
  size: string
  mimeType: string
  expiresAt: string
  protected: boolean
}

// =====================================================
// PAGE PUBLIQUE DE TÉLÉCHARGEMENT
// =====================================================

function Download() {
  const { token } = useParams<{ token: string }>()

  const [fileInfo, setFileInfo] = useState<FileInfo | null>(null)
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(true)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState('')

  // =====================================================
  // RÉCUPÉRER LES INFORMATIONS DU FICHIER
  // =====================================================

  useEffect(() => {
    if (!token) {
      return
    }

    async function loadFileInfo() {
      try {
        setLoading(true)
        setError('')

        const response = await fetch(
          `${API_URL}/files/${encodeURIComponent(token!)}`,
        )

        if (!response.ok) {
          if (response.status === 404) {
            throw new Error(
              'Ce fichier est introuvable ou son lien a expiré.',
            )
          }

          throw new Error(
            'Impossible de récupérer les informations du fichier.',
          )
        }

        const data: FileInfo = await response.json()

        setFileInfo(data)
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Une erreur est survenue.',
        )
      } finally {
        setLoading(false)
      }
    }

    void loadFileInfo()
  }, [token])

  // =====================================================
  // TÉLÉCHARGER LE FICHIER
  // =====================================================

  async function handleDownload() {
    if (!token || !fileInfo) {
      return
    }

    try {
      setDownloading(true)
      setError('')

      const url = `${API_URL}/files/${encodeURIComponent(token)}/download`

      let response: Response

      if (fileInfo.protected) {
        if (!password.trim()) {
          throw new Error('Veuillez saisir le mot de passe.')
        }

        response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ password }),
        })
      } else {
        response = await fetch(url)
      }

      if (!response.ok) {
        if (response.status === 403) {
          throw new Error(
            'Accès refusé. Vérifiez le mot de passe.',
          )
        }

        if (response.status === 404) {
          throw new Error(
            'Ce fichier est introuvable ou a expiré.',
          )
        }

        throw new Error('Le téléchargement a échoué.')
      }

      // Récupérer le fichier envoyé par NestJS.
      const blob = await response.blob()

      // Créer une URL temporaire pour le téléchargement.
      const downloadUrl = URL.createObjectURL(blob)

      // Créer un lien de téléchargement temporaire.
      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = fileInfo.originalName

      document.body.appendChild(link)
      link.click()
      link.remove()

      // Libérer l'URL temporaire.
      setTimeout(() => {
        URL.revokeObjectURL(downloadUrl)
      }, 1000)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Une erreur est survenue pendant le téléchargement.',
      )
    } finally {
      setDownloading(false)
    }
  }

  // =====================================================
  // AFFICHAGE
  // =====================================================

  if (loading) {
    return <p>Chargement des informations du fichier...</p>
  }

  if (!fileInfo) {
    return (
      <main>
        <h1>DataShare — Téléchargement</h1>
        <p role="alert">
          {error || 'Fichier indisponible.'}
        </p>
      </main>
    )
  }

  return (
    <main>
      <h1>DataShare — Téléchargement</h1>

      <h2>{fileInfo.originalName}</h2>

      <p>
        Taille : {(Number(fileInfo.size) / 1024 / 1024).toFixed(2)} Mo
      </p>

      <p>
        Expiration :{' '}
        {new Date(fileInfo.expiresAt).toLocaleString('fr-FR')}
      </p>

      {fileInfo.protected && (
        <div>
          <p>🔒 Ce fichier est protégé par un mot de passe.</p>

          <label htmlFor="file-password">
            Mot de passe :
          </label>

          <input
            id="file-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="off"
          />
        </div>
      )}

      <button
        type="button"
        onClick={() => void handleDownload()}
        disabled={downloading}
      >
        {downloading ? 'Téléchargement...' : 'Télécharger'}
      </button>

      {error && <p role="alert">{error}</p>}
    </main>
  )
}

export default Download