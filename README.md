# DataShare

## 1. Présentation du projet

DataShare est une application web sécurisée de partage de fichiers développée dans le cadre de ma formation Expert DevOps.

Elle permet aux utilisateurs de téléverser des fichiers, de générer des liens de partage temporaires, de protéger leurs fichiers par mot de passe, de consulter leur historique et de supprimer leurs fichiers.

## 2. Technologies utilisées

### Backend

- NestJS
- TypeScript
- Prisma ORM
- PostgreSQL 17
- JWT pour l'authentification
- Argon2 pour le hachage des mots de passe
- Vitest pour les tests automatisés

### Frontend

- React
- TypeScript
- Vite
- CSS
- Interface inspirée de la maquette Figma

### Infrastructure

- Docker
- Docker Compose
- Git et GitHub
- npm

## 3. Architecture de l'application

```text
Utilisateur
     |
     v
Frontend React — Port 5173
     |
     | API REST / HTTP / JWT
     v
Backend NestJS — Port 3000
     |
     +---- Stockage physique des fichiers
     |
     | Prisma ORM
     v
PostgreSQL 17 — Port 5432
     |
     v
Volume Docker persistant
```

Le frontend gère les interactions avec l'utilisateur.

Le backend assure la logique métier, l'authentification, les autorisations et la gestion des fichiers.

PostgreSQL conserve les comptes utilisateurs et les métadonnées des fichiers.

## 4. Fonctionnalités

| User Story | Fonctionnalité | État |
|---|---|---|
| US01 | Téléverser un fichier | Implémentée |
| US02 | Télécharger un fichier partagé | Implémentée |
| US03 | Créer un compte utilisateur | Implémentée |
| US04 | Se connecter | Implémentée |
| US05 | Consulter l'historique de ses fichiers | Implémentée |
| US06 | Supprimer un fichier | Implémentée |

### Gestion des fichiers

- Taille maximale : 1 Go, soit 1 000 000 000 octets.
- Durée de validité configurable de 1 à 7 jours.
- Protection facultative par mot de passe.
- Génération d'un lien de partage.
- Gestion de l'expiration des fichiers.
- Conservation de l'historique des fichiers expirés.
- Suppression des fichiers par leur propriétaire.

## 5. Prérequis

Pour exécuter le projet localement :

- Git
- Node.js 22, dans une version compatible avec les dépendances
- npm
- Docker
- Docker Compose

## 6. Installation du projet

### 6.1. Cloner le dépôt

```bash
git clone https://github.com/djovan2017/datashare.git
cd datashare
```

### 6.2. Installer les dépendances

Backend :

```bash
cd backend
npm ci
```

Frontend :

```bash
cd ../frontend
npm ci
```

### 6.3. Configuration des variables d'environnement

Créer un fichier `.env` à la racine du projet pour Docker Compose.

```dotenv
POSTGRES_PASSWORD=replace_with_your_password
```

Configurer également le fichier `backend/.env` avec les paramètres nécessaires au backend.

Exemple de configuration :

```dotenv
DATABASE_URL="postgresql://datashare:replace_with_your_password@127.0.0.1:5432/datashare"
JWT_SECRET=replace_with_a_secure_random_secret
```

Ces valeurs sont des exemples et doivent être remplacées par des valeurs adaptées à l'environnement.

Le mot de passe PostgreSQL doit correspondre à celui utilisé lors de l'initialisation de la base.

Les fichiers contenant des secrets ne doivent jamais être publiés dans le dépôt Git.

Les variables complémentaires doivent être configurées selon les besoins du backend.

## 7. Démarrage de l'application

### 7.1. Démarrer PostgreSQL

Depuis la racine du projet :

```bash
docker compose up -d postgres
```

Vérifier la disponibilité de PostgreSQL :

```bash
docker exec datashare-postgres pg_isready -U datashare -d datashare
```

### 7.2. Initialiser Prisma

Depuis le dossier backend :

```bash
cd backend
npx prisma generate
npx prisma migrate deploy
```

### 7.3. Démarrer le backend

```bash
npm run start:dev
```

Adresse locale :

```text
http://localhost:3000
```

### 7.4. Démarrer le frontend

Dans un autre terminal, depuis la racine du projet :

```bash
cd frontend
npm run dev
```

Adresse locale :

```text
http://localhost:5173
```

## 8. API REST

| Méthode | Route | Description | Protection |
|---|---|---|---|
| GET | `/` | Route principale | Publique |
| POST | `/auth/register` | Inscription | Publique |
| POST | `/auth/login` | Connexion | Publique |
| GET | `/auth/profile` | Profil utilisateur | JWT |
| POST | `/files` | Téléversement | JWT |
| GET | `/files/me` | Historique des fichiers | JWT |
| DELETE | `/files/:id` | Suppression d'un fichier | JWT et propriété |
| GET | `/files/:token` | Informations du fichier partagé | Token de partage |
| GET | `/files/:token/download` | Téléchargement | Token de partage |
| POST | `/files/:token/download` | Téléchargement avec mot de passe | Token et mot de passe |

Les routes privées nécessitent un en-tête d'authentification :

```http
Authorization: Bearer <JWT>
```

Les fichiers partagés utilisent un token de téléchargement distinct du JWT d'authentification.

## 9. Tests automatisés

Depuis le dossier backend :

```bash
npm run test
```

Exécuter les tests avec couverture :

```bash
npm run test:cov
```

Exécuter les tests E2E :

```bash
npm run test:e2e
```

### Derniers résultats enregistrés

| Indicateur | Résultat |
|---|---:|
| Tests unitaires réussis | 64 |
| Tests E2E réussis | 15 |
| Total des tests réussis | 79 |
| Couverture des instructions | 73,59 % |
| Couverture des branches | 69,41 % |
| Couverture des fonctions | 73,17 % |
| Couverture des lignes | 73,59 % |

Les tests utilisant des services simulés ne remplacent pas une validation complète avec une base de données et un stockage réels.

Les résultats détaillés sont disponibles dans [TESTING.md](TESTING.md).

## 10. Sécurité

Les mécanismes de sécurité comprennent :

- Authentification par JWT.
- Hachage des mots de passe.
- Contrôle de propriété des fichiers.
- Validation des données.
- Limitation de la taille des fichiers.
- Restrictions sur certaines extensions.
- Génération de tokens de partage aléatoires.
- Expiration des liens de téléchargement.
- Protection facultative des fichiers par mot de passe.
- Gestion des erreurs HTTP.

Les audits de sécurité réalisés le 20 décembre 2026 ont initialement identifié 16 signalements de vulnérabilités dans les dépendances du frontend et du backend.

Après correction avec `npm audit fix`, les résultats sont les suivants :

| Gravité | Avant correction | Après correction |
|---|---:|---:|
| Critique | 3 | 0 |
| Élevée | 8 | 3 |
| Modérée | 5 | 0 |
| Faible | 0 | 2 |
| **Total** | **16** | **5** |

- **Frontend :** aucune vulnérabilité signalée.
- **Backend :** cinq signalements résiduels.
- **Réduction des signalements :** 68,75 %.
- **Vulnérabilités critiques signalées par npm audit :** aucune après correction.

La version Prisma 7.10.1 a été conservée afin d'éviter une régression liée à un changement majeur de version.

Les vulnérabilités résiduelles, les décisions de remédiation et les recommandations sont détaillées dans [SECURITY.md](SECURITY.md).

Ces résultats ne constituent pas une garantie d'absence de vulnérabilités. Une analyse complémentaire est nécessaire avant une mise en production.


## 11. Performances

Générer le build de production du frontend :

```bash
cd frontend
npm run build
```

Dernière mesure réalisée le 20 décembre 2026 :

| Ressource | Taille brute | Taille gzip |
|---|---:|---:|
| HTML | 0,45 kB | 0,29 kB |
| CSS | 7,62 kB | 1,95 kB |
| JavaScript | 271,22 kB | 85,42 kB |
| Total | 279,29 kB | 87,66 kB |

Le build Vite a été réalisé en 137 ms.

Le budget de performance total des ressources compressées est fixé à 185 kB.

Les tailles mesurées respectent ce budget.

Les audits Lighthouse et les tests de charge restent à réaliser.

Les résultats et objectifs sont détaillés dans [PERF.md](PERF.md).

## 12. Maintenance

La maintenance de DataShare comprend :

- La gestion du cycle de vie des fichiers.
- La persistance des données PostgreSQL.
- La surveillance des dépendances.
- La prévention des régressions.
- Les procédures de démarrage et de dépannage.
- Les stratégies de sauvegarde et de restauration.
- Le suivi des performances.

Les procédures et recommandations sont disponibles dans [MAINTENANCE.md](MAINTENANCE.md).

## 13. Utilisation de l'IA dans le développement

### Objectif

L'intelligence artificielle générative a été utilisée pour accompagner le développement de DataShare, notamment pour l'implémentation de la User Story US05 : « Consulter l'historique de mes fichiers ».

Cette User Story a fait l'objet d'un travail spécifique de génération de code, de revue, de tests et de corrections.

### Tâches confiées à l'IA pour US05

L'IA a été sollicitée pour :

- Proposer une route NestJS permettant à un utilisateur authentifié de consulter son historique de fichiers.
- Implémenter la récupération des fichiers avec Prisma.
- Ajouter l'affichage de l'historique dans le Dashboard React.
- Proposer des tests unitaires pour le contrôleur et le service.
- Adapter la gestion des fichiers expirés afin de conserver leur historique.

### Supervision et vérifications

Le code proposé a été examiné et testé pendant le développement.

Les vérifications ont notamment porté sur :

- La protection de la route `/files/me` par JWT.
- Le filtrage des fichiers selon l'utilisateur authentifié.
- L'absence de données sensibles dans les réponses de l'API.
- La conservation des fichiers expirés dans l'historique.
- L'impossibilité d'utiliser un lien de téléchargement expiré.
- Le comportement de l'interface avec plusieurs comptes utilisateurs.

Les validations réalisées lors du développement de US05 comprennent :

- 37 tests automatisés réussis à cette étape.
- Une vérification TypeScript sans erreur.
- Une compilation du frontend réussie.
- Des tests manuels de téléversement, d'historique et d'expiration.

La suite de tests a ensuite été enrichie pour atteindre 79 tests réussis lors des dernières mesures enregistrées.

### Corrections apportées pendant la revue

Plusieurs ajustements ont été réalisés au cours de la revue du code généré :

1. Conservation des métadonnées des fichiers expirés dans PostgreSQL, au lieu de supprimer complètement leurs enregistrements.
2. Ajout du champ `storageDeletedAt` et d'une migration Prisma pour suivre la suppression physique des fichiers.
3. Adaptation des tests unitaires au nouveau fonctionnement du nettoyage.
4. Correction des objets simulés dans les tests du contrôleur pour résoudre des erreurs TypeScript.

### Traçabilité Git

Le développement de US05 est enregistré sur la branche :

`feat/us05-ai-file-history`

Commit principal :

`88dda64` — `feat(ai): implement US05 file history`

Ce commit regroupe l'implémentation assistée par l'IA, les tests et les corrections réalisées pendant la revue.

### Limites et transparence

Les tests unitaires utilisent des services simulés et ne remplacent pas des tests d'intégration complets.

L'assistance de l'IA ne s'est pas limitée exclusivement à US05. Elle a également été utilisée pour accompagner d'autres étapes du projet, notamment le code frontend de US03, les tests, les ajustements de l'interface, le dépannage et la rédaction de la documentation technique.

La traçabilité présentée ici distingue donc la User Story spécifiquement confiée à l'IA et les autres formes d'assistance reçues pendant le développement.

## 14. Documentation technique

| Document | Description |
|---|---|
| [TESTING.md](TESTING.md) | Stratégie de tests et couverture |
| [SECURITY.md](SECURITY.md) | Sécurité, audits et recommandations |
| [PERF.md](PERF.md) | Performances et budget frontend |
| [MAINTENANCE.md](MAINTENANCE.md) | Maintenance, exploitation et dépannage |
| [Architecture](docs/architecture/architecture.md) | Architecture technique de DataShare |
| [Schéma d'architecture](docs/architecture/overview.png) | Représentation graphique de l'architecture |
| [MCD](docs/database/mcd.md) | Modèle conceptuel de données |
| [Contrat API](docs/api/openapi.yaml) | Spécification OpenAPI |

## 15. Améliorations futures

- Mise en place d'une intégration continue.
- Automatisation des audits de sécurité.
- Renforcement des tests d'intégration.
- Tests complémentaires d'autorisation entre utilisateurs.
- Automatisation des sauvegardes.
- Mise en place du monitoring et des alertes.
- Audits Lighthouse.
- Tests de charge.
- Automatisation du contrôle du budget de performance.
- Finalisation de la conformité graphique à la maquette Figma.
- Configuration adaptée à un déploiement en production.

## 16. Auteur

**Djovan Miehakanda**

Formation Expert DevOps — OpenClassrooms.

Projet DataShare.