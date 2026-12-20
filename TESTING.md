# TESTING.md — Testing Plan and Results

## 1. Purpose

This document describes the DataShare testing strategy, the tools used, the test scenarios, the results obtained, and the known limitations.

The main objectives are to:

- Verify the correct behavior of the application's core features.
- Validate authentication and authorization mechanisms.
- Ensure that invalid requests are properly rejected.
- Test error handling and file management operations.
- Measure backend code coverage.
- Document the results of automated testing.

**Last verification date: October 22, 2026.**

## 2. Testing Environment and Tools

DataShare uses the following technologies:

| Technology | Purpose |
|---|---|
| NestJS 12 | Backend API framework |
| TypeScript | Backend programming language |
| Vitest 4.1.12 | Automated test runner |
| Supertest | HTTP integration testing |
| V8 | Code coverage measurement |
| PostgreSQL 17 | Application database |
| Prisma | Database access |
| JWT | Authentication mechanism |

Unit tests and HTTP integration tests use mocked dependencies when necessary to prevent modifications to real application data.

## 3. Testing Strategy

### 3.1. Unit Tests

Unit tests verify individual backend components in isolation.

They cover:

- User authentication.
- JWT validation.
- User management.
- File uploads.
- File retrieval.
- File download password verification.
- File history.
- File deletion.
- Expired file cleanup.
- Error handling.

Database operations and selected filesystem operations are mocked in the relevant tests.

This approach allows business logic to be tested without requiring a running PostgreSQL database.

### 3.2. HTTP Integration Tests

HTTP integration tests use a NestJS testing application and Supertest.

They verify:

- HTTP routing.
- HTTP response status codes.
- Request payload validation.
- Rejection of unauthorized fields.
- JWT authentication rules.

Registration and login integration tests use a mocked `AuthService`.

JWT security tests use the actual `JwtAuthGuard` and `JwtService`, configured with a dedicated test secret.

These tests do not require a PostgreSQL connection.

### 3.3. End-to-End Testing

An existing E2E test verifies that:

- The `GET /` endpoint is accessible.
- The endpoint returns HTTP status `200`.
- The response contains the expected message.

This test loads the main NestJS application module.

**Limitation:** This test does not represent a complete business workflow involving a real PostgreSQL database.

## 4. Test Plan by User Story

| User Story | Tested Scenarios | Test Type |
|---|---|---|
| US01 — File Upload | Missing file, invalid expiration period, password too short | Unit |
| US02 — File Download | Valid token, unknown token, expired file, password verification | Unit |
| US03 — Registration | Valid registration, invalid email, short password, missing password, unexpected field | HTTP Integration |
| US04 — Login | Valid request, invalid email, empty password, missing password, unexpected field | HTTP Integration |
| US04 — JWT Authentication | Missing token, incorrect authorization format, invalid token, valid token | Unit and HTTP Integration |
| US05 — File History | Empty history, active files, expired files, user data isolation | Unit |
| US06 — File Deletion | File owner, unauthorized user, unknown file, filesystem errors, database errors | Unit |
| File Maintenance | Expired file cleanup and error handling | Unit |
| Main API Endpoint | `GET /` response | E2E |

## 5. Test Execution and Results

### 5.1. Unit Tests

Run the following command from the `backend` directory:

```bash
npm run test:cov
```

Results obtained on October 22, 2026:

```text
Test Files  7 passed (7)
     Tests  64 passed (64)
```

**Result: 64 out of 64 unit tests passed.**

### 5.2. HTTP Integration and E2E Tests

Run:

```bash
npm run test:e2e
```

Results obtained on October 22, 2026:

```text
test/auth-jwt.e2e-spec.ts       4 tests passed
test/auth-login.e2e-spec.ts     5 tests passed
test/auth-register.e2e-spec.ts  5 tests passed
test/app.e2e-spec.ts            1 test passed

Test Files  4 passed (4)
     Tests  15 passed (15)
```

**Result: 15 out of 15 HTTP tests passed.**

These tests include:

- 14 HTTP integration tests covering authentication.
- 1 E2E test covering the main API endpoint.

### 5.3. Overall Test Results

| Test Category | Passed | Failed |
|---|---:|---:|
| Unit Tests | 64 | 0 |
| HTTP Integration Tests | 14 | 0 |
| E2E Tests | 1 | 0 |
| **Total** | **79** | **0** |

**All 79 automated tests passed successfully.**

## 6. Code Coverage

Code coverage is measured using Vitest with the V8 coverage provider.

### 6.1. Coverage Command

From the project root:

```bash
cd backend
npm run test:cov
```

### 6.2. Coverage Results

The following results were obtained on October 22, 2026:

| Coverage Metric | Result |
|---|---:|
| Statements | 73.59% |
| Branches | 69.41% |
| Functions | 73.17% |
| Lines | **73.59%** |

The backend achieves **73.59% line coverage**, exceeding the project's 70% target.

Branch coverage remains slightly below 70%.

### 6.3. Coverage Scope

The Vitest configuration includes TypeScript source files located in the `src` directory.

The following files are excluded:

- Test files matching `*.spec.ts`.
- Prisma-generated files located in `src/generated`.
- The application entry point `src/main.ts`.
- NestJS module files matching `*.module.ts`.

These exclusions must be considered when interpreting the coverage results.

HTTP tests executed using `npm run test:e2e` are not included in this coverage report.

### 6.4. Areas for Improvement

Some components have lower coverage:

| Component | Line Coverage |
|---|---:|
| `files.controller.ts` | 57.89% |
| `files.service.ts` | 72.22% |
| `prisma.service.ts` | 22.22% |

Future tests should focus on:

- Additional file controller scenarios.
- Database lifecycle and error handling.
- Untested conditional branches.
- More complete upload and download workflows.

## 7. Security Testing

Automated security-related tests verify:

- Rejection of requests without JWT authentication.
- Rejection of invalid JWTs.
- Rejection of incorrectly formatted authorization headers.
- Successful access with a valid JWT.
- Rejection of invalid registration data.
- Rejection of invalid login data.
- Rejection of unexpected request properties.
- File ownership checks during deletion at the unit-test level.
- User-specific file history isolation at the unit-test level.

These tests help validate application security controls.

However, automated functional tests do not replace a dedicated security audit.

Dependency vulnerability scanning and remediation results will be documented separately in `SECURITY.md`.

## 8. Expected Error Logs During Testing

Some unit tests intentionally simulate failure scenarios.

Examples include:

```text
Permission denied
Database unavailable
```

These messages may appear in the NestJS logs during test execution.

They are expected because the tests deliberately simulate:

- Filesystem permission errors.
- Database failures.
- File deletion errors.
- Expired file cleanup failures.

These logs do not indicate a failed test suite.

The final Vitest summary should be used to determine whether tests passed or failed.

A non-blocking warning concerning `vite-tsconfig-paths` may also appear during execution.

## 9. Known Limitations

The following limitations have been identified:

1. Registration and login HTTP integration tests use a mocked authentication service and do not verify actual PostgreSQL persistence.
2. JWT integration tests use a dedicated test secret rather than production credentials.
3. The existing E2E test only covers the `GET /` endpoint.
4. Complete file upload and download workflows are not yet covered by automated E2E tests using real storage and database services.
5. File ownership checks are covered by unit tests, but a complete manual cross-account deletion test has not been recorded as completed.
6. Branch coverage is currently 69.41%.
7. Performance benchmarks and dependency vulnerability scans are documented separately.

These limitations should be addressed in future testing iterations.

## 10. Testing Commands

All commands below should be executed from the `backend` directory unless otherwise specified.

### Run Unit Tests

```bash
npm test
```

### Run Unit Tests with Coverage

```bash
npm run test:cov
```

### Run HTTP Integration and E2E Tests

```bash
npm run test:e2e
```

### Build the Backend

```bash
npm run build
```

The build command provides an additional compilation check.

Its result must be verified separately from the automated test results documented above.

## 11. Conclusion

As of October 22, 2026, DataShare has achieved the following results:

- **64 unit tests passed.**
- **14 HTTP integration tests passed.**
- **1 E2E test passed.**
- **79 automated tests passed in total.**
- **73.59% backend line coverage**, within the configured coverage scope.

These results demonstrate that DataShare has an established automated testing foundation covering its main business rules and authentication controls.

Further improvements should focus on comprehensive E2E workflows, database integration testing, additional branch coverage, and performance and security validation.

The next quality assurance activities will be documented in:

- `SECURITY.md` — Security audit and vulnerability management.
- `PERF.md` — Performance testing and analysis.
- `MAINTENANCE.md` — Maintenance and bug-fixing procedures.