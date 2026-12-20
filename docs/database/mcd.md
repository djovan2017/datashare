# MCD — DataShare MVP

```mermaid
erDiagram
 USER ||--o{ FILE : "possède"
 USER {
   uuid id PK
   varchar email UK
   varchar password_hash
   timestamp created_at
   timestamp updated_at
 }
 FILE {
   uuid id PK
   varchar original_name
   varchar storage_name UK
   varchar mime_type
   bigint size
   varchar download_token UK
   timestamp expires_at
   timestamp created_at
   uuid user_id FK
 }
```

## Cardinalités
- Un utilisateur possède 0 à N fichiers.
- Un fichier du MVP appartient à un et un seul utilisateur.
- `email`, `storage_name` et `download_token` sont uniques.
- `user_id` référence `USER.id`.
