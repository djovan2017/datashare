# Architecture technique — DataShare

```mermaid
flowchart TB
 U[Utilisateur / navigateur] -->|HTTPS| FE[React + TypeScript]
 FE -->|REST JSON / multipart-form-data / Bearer JWT| BE[NestJS + TypeScript]
 BE -->|Prisma ORM / SQL| PG[(PostgreSQL)]
 BE -->|Lecture / écriture| FS[(Stockage local /uploads)]

 subgraph API NestJS
  A[Auth : inscription, connexion, JWT]
  F[Files : upload, historique, suppression]
  D[Download : métadonnées, téléchargement]
 end
 BE --- A
 BE --- F
 BE --- D
```

## Principes
- React ne communique qu'avec l'API REST.
- Les routes privées utilisent un JWT.
- PostgreSQL conserve utilisateurs et métadonnées, pas les fichiers binaires.
- Les fichiers sont conservés dans `/uploads`.
- Le lien public repose sur un token unique et non prédictible.
