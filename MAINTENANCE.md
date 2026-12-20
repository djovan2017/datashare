# DataShare — Maintenance Guide

## 1. Introduction

This document describes the maintenance procedures, operational requirements, troubleshooting strategies, and recommended improvements for the DataShare application.

Its purpose is to ensure application reliability, security, maintainability, and long-term availability.

## 2. Technical Stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript |
| Frontend build tool | Vite |
| Backend | NestJS, TypeScript |
| Database | PostgreSQL 17 |
| ORM | Prisma |
| Authentication | JSON Web Token (JWT) |
| Containerization | Docker and Docker Compose |
| Version control | Git and GitHub |
| Automated testing | Vitest |
| Package management | npm |

## 3. Application Architecture

The application consists of three main components:

- A React frontend providing the user interface.
- A NestJS backend exposing REST API endpoints.
- A PostgreSQL database storing users and file metadata.

Uploaded file content is stored separately from database metadata.

The local development architecture is:

```text
React Frontend (port 5173)
           |
           | HTTP REST API
           |
NestJS Backend (port 3000)
           |
           | Prisma ORM
           |
PostgreSQL 17 (port 5432)
```

## 4. Application Startup Procedure

The application components must be started in the correct order.

### 4.1. Start PostgreSQL

From the project root:

```bash
docker compose up -d postgres
```

Verify database availability:

```bash
docker exec datashare-postgres pg_isready -U datashare -d datashare
```

Expected result:

```text
/var/run/postgresql:5432 - accepting connections
```

### 4.2. Start the Backend

```bash
cd backend
npm install
npm run start:dev
```

Expected startup message:

```text
Nest application successfully started
```

### 4.3. Start the Frontend

From the project root, in a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

The application is accessible locally at:

```text
http://localhost:5173
```

The backend API is accessible locally on port 3000.

These commands are intended for local development. A production deployment requires an appropriate production configuration.

## 5. Database Maintenance

### 5.1. Persistent Storage

PostgreSQL runs inside a Docker container named:

```text
datashare-postgres
```

Database persistence is provided by the Docker volume:

```text
datashare_postgres_data
```

The volume preserves database information independently of the container lifecycle.

### 5.2. Database Availability

Check container status:

```bash
docker ps -a
```

List available Docker volumes:

```bash
docker volume ls
```

Inspect database tables:

```bash
docker exec datashare-postgres psql -U datashare -d datashare -c '\dt'
```

The main database tables are:

- `User`
- `File`
- `_prisma_migrations`

### 5.3. Database Migrations

Prisma manages database schema changes.

Development migration command:

```bash
cd backend
npx prisma migrate dev
```

Migration status verification:

```bash
npx prisma migrate status
```

Prisma client generation:

```bash
npx prisma generate
```

For controlled production deployments, existing migrations should be applied using:

```bash
npx prisma migrate deploy
```

Database backups must be created before significant schema changes.

## 6. Backup and Recovery Strategy

### 6.1. Database Backup

Create a database backup using PostgreSQL tools:

```bash
mkdir -p backups

docker exec datashare-postgres pg_dump \
  -U datashare \
  -d datashare \
  -Fc > backups/datashare_$(date +%Y%m%d_%H%M%S).dump
```

Verify that the backup file exists and is not empty:

```bash
ls -lh backups/
```

Database backups should be stored securely outside the application repository.

### 6.2. File Storage Backup

Database backups do not include the physical content of uploaded files.

A complete backup strategy must therefore include:

- PostgreSQL database contents.
- Uploaded file storage.
- Application configuration.
- Required environment variables and secrets.

The exact file storage location must be identified from the backend configuration before implementing automated backups.

Database and file storage backups should be coordinated to maintain consistency.

### 6.3. Recovery Procedure

In the event of data loss:

1. Identify the latest valid backup.
2. Stop application writes.
3. Restore the database in an isolated recovery environment.
4. Restore the corresponding uploaded files.
5. Verify database and file consistency.
6. Test authentication, upload, download, and file history.
7. Resume application availability after validation.

Backup restoration should be tested regularly.

Automated backups and disaster recovery tests are recommended but have not yet been validated.

### 6.4. Data Protection

The following commands must not be executed without an approved data removal procedure:

```bash
docker compose down -v
docker volume prune
docker volume rm datashare_postgres_data
```

These commands may permanently remove persistent application data.

## 7. Dependency Maintenance

Application dependencies must be reviewed regularly.

Check outdated dependencies:

```bash
npm outdated
```

Check known security vulnerabilities:

```bash
npm audit
```

These commands should be executed separately in the frontend and backend directories.

Dependency updates must be reviewed and tested before being committed.

Major dependency upgrades should not be applied automatically without compatibility verification.

## 8. Security Maintenance

Security maintenance includes:

- Reviewing authentication and authorization mechanisms.
- Monitoring dependency vulnerabilities.
- Protecting JWT secrets.
- Protecting database credentials.
- Reviewing file upload restrictions.
- Verifying file ownership checks.
- Reviewing download token expiration.
- Monitoring suspicious application activity.
- Preventing unauthorized access to uploaded files.

Sensitive configuration files must not be committed to Git.

Additional security recommendations are documented in `SECURITY.md`.

## 9. File Lifecycle Maintenance

DataShare implements file expiration management.

The backend identifies expired files and performs physical file cleanup.

The maintenance process should verify:

- Expired files are no longer downloadable.
- Physical storage consumption remains controlled.
- File metadata remains consistent with storage state.
- Cleanup failures are detected and investigated.
- Active files are not accidentally removed.

File expiration and manual deletion are distinct operations.

The current implementation should be monitored to ensure cleanup remains reliable as the number of files increases.

## 10. Testing and Regression Prevention

Automated tests should be executed before each release.

### 10.1. Backend Tests

```bash
cd backend
npm run test
npm run test:cov
npm run test:e2e
```

### 10.2. Frontend Production Build

```bash
cd frontend
npm run build
```

### 10.3. Manual Functional Verification

The following user stories should be verified before delivery:

| User Story | Verification |
|---|---|
| US01 | Upload a file |
| US02 | Download a shared file |
| US03 | Register a new account |
| US04 | Authenticate an existing user |
| US05 | Display file history |
| US06 | Delete a disposable test file |

Deletion tests must use dedicated test files rather than important user documents.

Detailed automated test results are documented in `TESTING.md`.

## 11. Performance Maintenance

Performance measurements should be repeated after significant application changes.

The maintenance process should include:

- Monitoring frontend bundle sizes.
- Reviewing the frontend performance budget.
- Measuring API response times.
- Monitoring database performance.
- Monitoring memory and CPU consumption.
- Monitoring uploaded file storage.
- Performing browser performance audits.
- Evaluating concurrent file transfers.

Performance objectives and measured build results are documented in `PERF.md`.

## 12. Monitoring and Logging

The backend uses NestJS logging mechanisms.

Recommended monitoring indicators include:

| Indicator | Purpose |
|---|---|
| API availability | Detect application outages |
| HTTP error rates | Identify application failures |
| API response times | Detect performance degradation |
| CPU usage | Identify processing bottlenecks |
| Memory usage | Detect excessive resource consumption |
| Disk usage | Prevent storage exhaustion |
| Database availability | Detect PostgreSQL failures |
| Authentication failures | Identify suspicious activity |
| File cleanup failures | Detect storage maintenance issues |

A centralized monitoring and alerting solution is recommended for future production deployments.

Monitoring tools such as Prometheus, Grafana, and centralized logging solutions may be evaluated.

These tools are recommendations and are not currently documented as implemented in DataShare.

## 13. Troubleshooting Guide

### 13.1. Prisma Error P1001

Observed error:

```text
Can't reach database server at 127.0.0.1:5432
```

This error indicates that Prisma cannot reach PostgreSQL.

Recommended diagnostic commands:

```bash
docker ps -a
docker volume ls
docker compose up -d postgres
```

Verify database readiness:

```bash
docker exec datashare-postgres pg_isready -U datashare -d datashare
```

Restart the backend after database availability has been confirmed.

### 13.2. Frontend Network Error

Observed error:

```text
NetworkError when attempting to fetch resource.
```

Possible causes:

- Backend service unavailable.
- Incorrect API configuration.
- Database connection failure preventing backend startup.
- CORS configuration issues.

Verify PostgreSQL availability, backend startup logs, and API connectivity.

### 13.3. Authentication Failure

Possible causes:

- Invalid credentials.
- Expired JWT.
- Missing authorization header.
- Incorrect authentication configuration.

Verify the login request and authentication configuration without exposing passwords or tokens.

### 13.4. File Download Failure

Possible causes:

- Invalid download token.
- Expired file.
- Incorrect download password.
- Missing physical file.
- Storage access failure.

Review the file metadata and backend logs.

### 13.5. Documented Incident — December 20, 2026

During local development, the frontend displayed a network error.

The backend compilation completed successfully, but Prisma reported error P1001 because PostgreSQL was unavailable.

The following recovery actions were performed:

1. Checked existing Docker containers.
2. Identified the persistent PostgreSQL volume.
3. Reviewed the Docker Compose configuration.
4. Recreated and started the PostgreSQL container.
5. Verified PostgreSQL readiness.
6. Verified the existing database tables.
7. Confirmed the presence of five user records and three file records.
8. Restarted the backend.
9. Verified that the dashboard and file history were accessible.

The database structure and existing records were preserved.

This incident demonstrates the importance of persistent storage and correct service startup order.

Physical file availability was not independently verified during this recovery procedure.

## 14. Preventive Maintenance Schedule

| Frequency | Maintenance activity |
|---|---|
| Daily in production | Check application availability and error logs |
| Weekly | Review storage consumption and backup status |
| Weekly | Review dependency security alerts |
| Monthly | Review outdated dependencies |
| Monthly | Review application performance |
| Quarterly | Test backup restoration procedures |
| Before each release | Execute automated tests and production builds |
| After each release | Verify critical application functionality |

This schedule is a proposed operational maintenance plan.

## 15. Version Control and Release Management

Git and GitHub are used to manage application source code.

Recommended release procedure:

1. Review pending changes using `git status`.
2. Execute automated tests.
3. Verify frontend and backend builds.
4. Review security and performance documentation.
5. Verify that sensitive files are excluded.
6. Create a descriptive Git commit.
7. Push the validated changes to GitHub.
8. Document significant changes.
9. Verify application functionality after deployment.

Example commands:

```bash
git status
git diff
git log --oneline
git push origin main
```

Only reviewed and validated changes should be included in a release.

## 16. Future Maintenance Improvements

| Improvement | Priority |
|---|---|
| Automated database and file backups | High |
| Backup restoration testing | High |
| Improved startup error handling | High |
| Continuous integration | High |
| Automated security scanning | High |
| Centralized monitoring and alerting | High |
| Automated performance budget verification | Medium |
| Structured application logging | Medium |
| File history pagination | Medium |
| Automated release management | Medium |

## 17. Conclusion

DataShare provides a maintainable application architecture based on React, NestJS, Prisma, PostgreSQL, and Docker.

Persistent database storage, automated testing, file lifecycle management, and technical documentation provide a foundation for reliable maintenance.

Future improvements should focus on automated backups, continuous integration, monitoring, security scanning, and disaster recovery validation.

Regular maintenance is essential to ensure the application's long-term reliability, security, and performance.