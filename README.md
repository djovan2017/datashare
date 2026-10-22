# DataShare

## Présentation du projet

DataShare est une application web de partage de fichiers développée
dans le cadre de ma formation Expert DevOps.

Elle permet aux utilisateurs de téléverser des fichiers,
de générer des liens de partage et de consulter leur historique.

## Technologies utilisées

### Backend
- NestJS
- TypeScript
- Prisma ORM
- PostgreSQL
- JWT pour l'authentification

### Frontend
- React
- TypeScript
- Vite

### Infrastructure
- Docker
- Docker Compose
- Git et GitHub

## Fonctionnalités

- US01 : Téléverser un fichier
- US02 : Télécharger un fichier partagé
- US03 : Créer un compte utilisateur
- US04 : Se connecter
- US05 : Consulter l'historique de ses fichiers
- US06 : Supprimer un fichier (à développer)


## Utilisation de l'IA dans le développement

### Objectif

L'intelligence artificielle générative a été utilisée pour accompagner
le développement de DataShare, notamment pour l'implémentation de
la User Story US05 : « Consulter l'historique de mes fichiers ».

Cette User Story a fait l'objet d'un travail spécifique de génération
de code, de revue, de tests et de corrections.

### Tâches confiées à l'IA pour US05

L'IA a été sollicitée pour :

- Proposer une route NestJS permettant à un utilisateur authentifié
  de consulter son historique de fichiers.
- Implémenter la récupération des fichiers avec Prisma.
- Ajouter l'affichage de l'historique dans le Dashboard React.
- Proposer des tests unitaires pour le contrôleur et le service.
- Adapter la gestion des fichiers expirés afin de conserver
  leur historique.

### Supervision et vérifications

Le code proposé a été examiné et testé pendant le développement.

Les vérifications ont notamment porté sur :

- La protection de la route `/files/me` par JWT.
- Le filtrage des fichiers selon l'utilisateur authentifié.
- L'absence de données sensibles dans les réponses de l'API.
- La conservation des fichiers expirés dans l'historique.
- L'impossibilité d'utiliser un lien de téléchargement expiré.
- Le comportement de l'interface avec plusieurs comptes utilisateurs.

Les validations réalisées comprennent :

- 37 tests automatisés réussis.
- Une vérification TypeScript sans erreur.
- Une compilation du frontend réussie.
- Des tests manuels de téléversement, d'historique et d'expiration.

### Corrections apportées pendant la revue

Plusieurs ajustements ont été réalisés au cours de la revue
du code généré :

1. Conservation des métadonnées des fichiers expirés dans PostgreSQL,
   au lieu de supprimer complètement leurs enregistrements.
2. Ajout du champ `storageDeletedAt` et d'une migration Prisma
   pour suivre la suppression physique des fichiers.
3. Adaptation des tests unitaires au nouveau fonctionnement
   du nettoyage.
4. Correction des objets simulés dans les tests du contrôleur
   pour résoudre des erreurs TypeScript.

### Traçabilité Git

Le développement de US05 est enregistré sur la branche :

`feat/us05-ai-file-history`

Commit principal :

`88dda64` — `feat(ai): implement US05 file history`

Ce commit regroupe l'implémentation assistée par l'IA,
les tests et les corrections réalisées pendant la revue.

### Limites et transparence

Les tests unitaires utilisent des services simulés et ne remplacent
pas des tests d'intégration complets.

L'assistance de l'IA ne s'est pas limitée exclusivement à US05 :
elle a également été utilisée ponctuellement pour accompagner
d'autres étapes du projet, notamment du code frontend de US03.

La traçabilité présentée ici distingue donc la User Story
spécifiquement confiée à l'IA et les autres formes d'assistance
reçues pendant le développement.