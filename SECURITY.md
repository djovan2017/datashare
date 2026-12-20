# SECURITY.md — Security Audit and Practices

## 1. Purpose

This document describes the security measures implemented in DataShare, the dependency vulnerability audit results, identified risks, and recommended improvements.

The objectives are to:

- Protect user accounts and authentication tokens.
- Restrict access to private user data.
- Secure file uploads and downloads.
- Identify known vulnerabilities in project dependencies.
- Document security limitations and remediation priorities.
- Establish a continuous security maintenance strategy.

**Last security review: December 20, 2026.**

## 2. Application Overview

DataShare is a file-sharing application built with:

- **NestJS 12** and TypeScript for the backend.
- **React** and TypeScript for the frontend.
- **PostgreSQL 17** for data storage.
- **Prisma 7.10.1** for database access.
- **JWT** for user authentication.
- **Argon2id** for password verification.

The application supports user registration, login, file uploads, downloads, file history, and file deletion.

## 3. Dependency Vulnerability Audit

### 3.1. Audit Tools

The project uses the following tools to identify known vulnerabilities in its dependencies:

- npm audit.
- GitHub Dependabot.

The npm audit command checks dependency versions against vulnerability information available to npm.

GitHub Dependabot monitors dependencies detected in the GitHub repository and reports known security vulnerabilities.

These tools may produce different results depending on their vulnerability databases, dependency analysis scope, and update frequency.

### 3.2. Initial Backend Audit

Command executed from the backend directory:

```bash
npm audit
```

Result obtained on October 22, 2026:

```text
found 0 vulnerabilities
```

No known vulnerabilities were reported during the initial backend audit.

### 3.3. Initial Frontend Audit

Command executed from the frontend directory:

```bash
npm audit
```

Result obtained on October 22, 2026:

```text
found 0 vulnerabilities
```

No known vulnerabilities were reported during the initial frontend audit.

### 3.4. Initial Audit Summary — October 22, 2026

| Component | Tool | Reported Findings | Status |
|---|---|---:|---|
| Backend | npm audit | 0 | Passed |
| Frontend | npm audit | 0 | Passed |
| Overall | npm audit | 0 | Passed |

No dependency remediation was required based on these initial audit results.

However, a clean dependency audit does not guarantee that the application contains no security vulnerabilities.

Application-level security issues may exist independently of dependency vulnerabilities.

These results represent the initial security assessment. Refer to Section 11 for the latest vulnerability assessment and remediation results.

## 4. Authentication Security

### 4.1. JWT Authentication

DataShare uses JWT authentication to protect private API endpoints.

The `JwtAuthGuard` checks:

1. Whether the Authorization header is present.
2. Whether the header uses the Bearer scheme.
3. Whether the JWT can be verified.
4. Whether the JWT contains a valid user identifier in its `sub` claim.

Requests without a valid JWT are rejected with HTTP status `401 Unauthorized`.

After successful verification, the user identifier is made available through `request.user.id`.

### 4.2. Protected Endpoints

The following endpoints require JWT authentication:

| Endpoint | Purpose |
|---|---|
| GET /auth/profile | Access the authenticated profile endpoint |
| POST /files | Upload a file |
| GET /files/me | Retrieve the current user's file history |
| DELETE /files/:id | Delete a file owned by the current user |

### 4.3. JWT Security Tests

Automated HTTP tests verify:

- Rejection of requests without a token.
- Rejection of an incorrectly formatted authorization header.
- Rejection of an invalid JWT.
- Successful access with a valid JWT.

All four JWT HTTP security tests passed during the regression testing performed on December 20, 2026, following the initial dependency remediation.

These tests use a dedicated test secret and do not require a production database connection.

### 4.4. Secret Management

Sensitive configuration values must be managed through environment variables.

Examples include:

- JWT signing secrets.
- PostgreSQL credentials.
- Database connection strings.

Local environment files must not be committed to the GitHub repository.

The repository uses `.gitignore` rules to exclude local environment files.

A Git verification performed on December 20, 2026, found no tracked `.env` files or `.env` variants.

This verification does not constitute a comprehensive secret-scanning audit.

Production secrets should be stored using an appropriate secret management solution.

## 5. Input Validation

DataShare uses NestJS `ValidationPipe` with the following configuration:

```typescript
new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
})
```

This configuration helps reject invalid request data and unexpected properties.

### 5.1. Registration Validation

The registration DTO requires:

- A valid email address.
- A password represented as a string.
- A password containing at least eight characters.

### 5.2. Login Validation

The login DTO requires:

- A valid email address.
- A non-empty password represented as a string.

### 5.3. Automated Validation Tests

HTTP integration tests verify that invalid emails, missing passwords, empty passwords, short registration passwords, and unexpected properties are rejected.

The tests also confirm that invalid requests do not reach the mocked authentication service.

These checks help reduce the risk of malformed requests and unintended property assignment.

## 6. File Upload Security

### 6.1. Authentication Requirement

The file upload endpoint requires a valid JWT.

The user identifier is obtained from the verified token rather than from a user-controlled request field.

### 6.2. File Size Limit

The upload controller defines a maximum file size of:

**1,000,000,000 bytes (approximately 1 GB).**

The Multer configuration also limits each upload request to:

- One file.
- Two additional form fields.

These restrictions help limit resource consumption and unexpected multipart request content.

### 6.3. Restricted File Extensions

The following extensions are blocked:

```text
.exe
.bat
.cmd
.com
.msi
.ps1
.sh
```

The extension comparison is case-insensitive.

**Limitation:** Extension filtering does not verify the actual contents of uploaded files.

A malicious file could potentially be renamed with an allowed extension.

Additional file content validation and malware scanning are recommended before production deployment.

### 6.4. Random Storage Names

Uploaded files receive randomly generated storage names using Node.js cryptographic random bytes.

This reduces reliance on user-provided filenames and makes stored filenames difficult to predict.

### 6.5. Upload Validation

The file service validates:

- The presence of an uploaded file.
- An expiration period between one and seven days.
- A minimum password length of six characters when file password protection is enabled.

Invalid uploads are rejected.

### 6.6. Uploaded File Storage

Uploaded files must not be committed to the source code repository.

The backend `.gitignore` includes a rule intended to exclude the uploads directory.

Production file storage should use restrictive filesystem permissions and appropriate access controls.

Storage capacity and resource consumption should also be monitored.

## 7. File Download Security

### 7.1. Secret Download Tokens

File download links use randomly generated tokens.

The file service generates each token using 32 cryptographically secure random bytes.

This provides a high-entropy token that is difficult to guess.

The download endpoints are intentionally accessible without JWT authentication when the requester possesses the corresponding link.

**Security consideration:** Anyone who obtains an unprotected download link may be able to access the file until it expires or is deleted.

Download links should therefore be treated as confidential.

### 7.2. Expiration Validation

Before returning file information or authorizing a download, the file service checks whether the file exists and whether it has expired.

Unknown or expired files are rejected.

### 7.3. Password-Protected Downloads

DataShare supports password-protected file downloads.

For protected files:

1. The direct download endpoint refuses access.
2. The requester must provide a password.
3. The file service verifies the password using Argon2id.
4. The file is returned only after successful verification.

Incorrect passwords are rejected.

### 7.4. Download Response Headers

The download controller sets the following headers:

```http
Content-Type: application/octet-stream
Content-Disposition: attachment
X-Content-Type-Options: nosniff
```

These headers encourage browsers to download the file rather than interpret it as active web content.

The original filename is encoded for inclusion in the download response.

## 8. Access Control and User Data Isolation

### 8.1. File History

The `GET /files/me` endpoint requires JWT authentication.

The backend obtains the user identifier from the verified JWT.

The file service retrieves files associated with that user.

Unit tests verify user-specific history filtering.

### 8.2. File Deletion

The `DELETE /files/:id` endpoint requires JWT authentication.

The service checks whether the requested file belongs to the authenticated user before deleting it.

Unit tests cover:

- Successful deletion by the owner.
- Rejection of deletion attempts involving another user's file.
- Unknown files.
- Filesystem deletion errors.
- Database errors.

**Limitation:** A complete manual cross-account deletion test has not been recorded as completed.

### 8.3. Broken Access Control Prevention

Ownership verification helps mitigate insecure direct object reference (IDOR) vulnerabilities.

The application must continue to enforce authorization checks on the backend, independently of frontend restrictions.

Additional integration tests involving multiple authenticated users are recommended.

## 9. Identified Risks and Recommended Improvements

### 9.1. Missing or Unverified Rate Limiting

**Risk:** Repeated requests could be used to attempt password guessing or exhaust server resources.

No global rate-limiting mechanism was identified in the application files reviewed.

**Recommendations:**

- Consider adding request throttling to authentication endpoints.
- Apply stricter limits to password-protected download attempts.
- Monitor repeated authentication failures.
- Consider infrastructure-level rate limiting.

**Status:** Recommended improvement; not implemented or verified during this review.

### 9.2. File Content Validation

**Risk:** Extension-based filtering can be bypassed by renaming a file.

**Recommendations:**

- Validate file types using file signatures where appropriate.
- Consider malware scanning for uploaded content.
- Keep uploaded files outside publicly served static directories.
- Maintain restrictive filesystem permissions.

**Status:** Additional content validation and antivirus scanning were not identified during this review.

### 9.3. Secret Download Link Exposure

**Risk:** A leaked download token may grant access to an unprotected file.

**Recommendations:**

- Avoid exposing download tokens in application logs.
- Encourage password protection for sensitive files.
- Keep expiration periods short.
- Use HTTPS in deployed environments.
- Avoid unnecessarily sharing download URLs.

**Status:** High-entropy tokens and expiration checks are implemented.

### 9.4. Security Headers and Transport Protection

**Risk:** Missing transport or browser security controls may increase exposure in production.

**Recommendations:**

- Enforce HTTPS in production.
- Consider additional HTTP security headers.
- Review CORS settings for the deployed frontend domain.
- Keep secrets out of source control.
- Consider implementing a Content Security Policy.

**Status:** The reviewed application configuration restricts CORS to the local frontend origin during development. Production HTTPS and additional security headers have not been verified.

### 9.5. Dependency Monitoring

**Risk:** New vulnerabilities may be disclosed after an audit.

**Recommendations:**

- Run npm audit regularly.
- Review GitHub Dependabot alerts.
- Review dependency updates before applying them.
- Test the application after security updates.
- Consider automated dependency scanning in CI.

**Status:** Dependency vulnerabilities were identified and partially remediated on December 20, 2026. Remaining findings are documented in Section 11.

### 9.6. Security Risk Summary

| Risk | Existing Protection | Recommended Improvement |
|---|---|---|
| Unauthorized API access | JWT authentication | Additional authentication monitoring |
| Unauthorized file deletion | Ownership verification | Cross-account integration testing |
| Password guessing | Password verification | Rate limiting |
| Malicious file uploads | Extension filtering | Content validation and malware scanning |
| Resource exhaustion | Upload size restrictions | Quotas and infrastructure monitoring |
| Download token exposure | Random tokens and expiration | HTTPS and confidential link handling |
| Dependency vulnerabilities | npm audit and Dependabot | Continuous monitoring and remediation |
| Secret exposure | Environment variables and Git exclusions | Automated secret scanning |

## 10. Security Maintenance Procedure

The following procedure is recommended when a vulnerability is identified:

1. Identify the affected dependency and its installed version.
2. Review the security advisory and its severity.
3. Identify the affected direct and transitive dependencies.
4. Assess the potential impact and exploitability within DataShare.
5. Identify available compatible security updates.
6. Apply dependency updates in a controlled environment.
7. Run dependency vulnerability audits again.
8. Execute automated unit and end-to-end tests.
9. Verify frontend and backend production builds.
10. Document the remediation results and remaining risks.
11. Commit and publish validated security updates.

### 10.1. Security Maintenance Commands

Backend dependency audit:

```bash
cd backend
npm audit
```

Backend production dependency audit:

```bash
npm audit --omit=dev
```

Frontend dependency audit, from the project root:

```bash
cd frontend
npm audit
```

Compatible automated remediation:

```bash
npm audit fix
```

Forced remediation must not be performed without reviewing potential breaking changes.

Backend regression testing:

```bash
npm run build
npm run test:cov
npm run test:e2e
```

Frontend production build:

```bash
npm run build
```

### 10.2. Preventive Security Maintenance

The following maintenance activities are recommended:

| Activity | Frequency |
|---|---|
| Dependency vulnerability audit | Weekly |
| GitHub Dependabot alert review | Weekly |
| Dependency update review | Monthly |
| Automated regression testing | After every update |
| Application security review | Quarterly |
| Critical vulnerability assessment | Immediately after detection |
| Secret management review | Quarterly |
| Access control review | Quarterly |

These activities represent a recommended maintenance schedule. Their automated execution has not been verified.

### 10.3. Security Acceptance Criteria

Before production deployment:

- Critical vulnerabilities must be resolved.
- High-severity vulnerabilities must be investigated and remediated or formally assessed.
- Automated regression tests must pass.
- Production builds must succeed.
- Secrets must not be committed to the repository.
- Remaining security risks must be documented.
- Production transport security must be configured.
- Access control mechanisms must be validated.

### 10.4. Security Incident Management

If a security incident is identified:

1. Assess the scope and severity of the incident.
2. Contain the affected components.
3. Preserve relevant logs and evidence.
4. Identify and remediate the root cause.
5. Rotate compromised credentials or secrets when necessary.
6. Validate application security and functionality.
7. Document the incident and preventive actions.

### 10.5. Continuous Security Improvement

Security is an ongoing process throughout the application lifecycle.

Regular dependency monitoring, automated testing, access control reviews, and preventive maintenance should be integrated into the DataShare development and deployment workflow.

## 11. Final Security Audit and Dependency Remediation — December 20, 2026

### 11.1. GitHub Dependabot Alerts

Following the GitHub push associated with commit `5bcf6d1`, Dependabot reported 12 vulnerability alerts on the default branch.

| Severity | Reported Alerts |
|---|---:|
| Critical | 2 |
| High | 5 |
| Moderate | 3 |
| Low | 2 |
| Total | 12 |

Additional local npm audits were performed to investigate these findings.

The exact reason for the difference between Dependabot and npm audit counts has not been established.

### 11.2. Local Audit Before Remediation

The backend audit reported 13 findings:

- Two critical.
- Six high.
- Five moderate.

The frontend audit reported three findings:

- One critical.
- Two high.

| Component | Critical | High | Moderate | Low | Total |
|---|---:|---:|---:|---:|---:|
| Backend | 2 | 6 | 5 | 0 | 13 |
| Frontend | 1 | 2 | 0 | 0 | 3 |
| Total | 3 | 8 | 5 | 0 | 16 |

These counts include transitive dependency findings and may include the same vulnerability across multiple components.

### 11.3. Identified Vulnerable Dependencies

| Dependency | Reported Severity | Vulnerability Category |
|---|---|---|
| cross-spawn | Critical | Command and argument injection |
| vite | Critical | Remote code execution affecting exposed development servers |
| body-parser | High | Denial of service |
| effect | High | Regular expression denial of service |
| multer | High | Denial of service |
| react-router | High | Denial of service and prototype pollution |
| fast-uri | Moderate | URI interpretation and normalization issues |
| minimatch | Moderate | Denial of service and matching issues |
| qs | Moderate | Denial of service |
| semver | Moderate | Regular expression denial of service |

### 11.4. Remediation Strategy

Dependency remediation was performed using:

```bash
npm audit fix
```

The command was executed in both the frontend and backend directories.

A second non-forced remediation attempt was performed in the backend.

Forced dependency updates were intentionally avoided to reduce the risk of breaking changes.

The following dependency lock files were modified:

```text
backend/package-lock.json
frontend/package-lock.json
```

No application source code changes were required for this dependency remediation.

### 11.5. Audit Results After Remediation

| Component | Critical | High | Moderate | Low | Total |
|---|---:|---:|---:|---:|---:|
| Backend | 0 | 3 | 0 | 2 | 5 |
| Frontend | 0 | 0 | 0 | 0 | 0 |
| Total | 0 | 3 | 0 | 2 | 5 |

Comparison with the initial December 20 audit:

| Severity | Before Remediation | After Remediation |
|---|---:|---:|
| Critical | 3 | 0 |
| High | 8 | 3 |
| Moderate | 5 | 0 |
| Low | 0 | 2 |
| Total | 16 | 5 |

The total number of npm audit findings decreased by 68.75%.

All critical findings were resolved.

All moderate findings were resolved.

The frontend audit reported zero vulnerabilities after remediation.

### 11.6. Residual Vulnerabilities

| Dependency | Severity | Advisory | Status |
|---|---|---|---|
| effect | High | GHSA-7589-6fvf-x4pw | Pending compatible remediation |
| minimatch | Low | GHSA-3924-r96c-gp9w | Pending effective remediation |

The `effect` vulnerability affects the following dependency chain:

```text
prisma
└── @prisma/config
    └── effect
```

The vulnerability concerns regular expression denial of service in Schema.TemplateLiteral compiled regular expressions.

The `minimatch` vulnerability affects the following dependency chain:

```text
@nestjs/cli
└── minimatch
```

The remaining minimatch advisory concerns a cache-key weighting bypass in its shared matcher cache.

Repeated non-forced remediation attempts did not resolve these remaining findings.

### 11.7. Production Dependency Audit

The following command was executed in the backend directory:

```bash
npm audit --omit=dev
```

Result:

```text
3 high severity vulnerabilities
```

The three reported findings are associated with the Prisma dependency chain.

This confirms that excluding development dependencies does not eliminate all reported backend vulnerabilities.

The presence of these dependencies in the production dependency tree does not, by itself, establish that the vulnerable functionality is reachable through the application.

Further exploitability analysis is required.

### 11.8. Risk Management Decision

Prisma 7.10.1 was retained because the automated forced remediation proposed a downgrade to Prisma 6.12.0.

Such a downgrade represents a breaking change and introduces significant compatibility and regression risks.

The following command was intentionally not executed:

```bash
npm audit fix --force
```

The selected remediation strategy prioritizes:

- Resolving critical dependency vulnerabilities.
- Applying compatible dependency updates.
- Preserving application functionality.
- Maintaining Prisma compatibility.
- Validating changes through automated regression testing.
- Documenting unresolved security risks.

The exploitability of the remaining vulnerabilities within DataShare has not been established.

The decision to retain Prisma 7.10.1 represents a temporary risk management decision for project delivery, not permanent acceptance of the vulnerabilities.

Further investigation and compatible dependency updates are required before production deployment.

### 11.9. Regression Testing

Following the initial dependency remediation, automated regression tests and production builds were executed.

| Verification | Result |
|---|---|
| Frontend production build | Successful |
| Backend production build | Successful |
| Prisma Client generation | Successful |
| Prisma version | 7.10.1 |
| Unit test suites | 7 passed |
| Unit tests | 64 passed |
| End-to-end test suites | 4 passed |
| End-to-end tests | 15 passed |
| Total automated tests | 79 passed |

Code coverage results:

| Metric | Coverage |
|---|---:|
| Statements | 73.59% |
| Branches | 69.41% |
| Functions | 73.17% |
| Lines | 73.59% |

No regressions were detected by the automated tests following the initial dependency remediation.

Final regression testing following the second backend dependency remediation attempt was successful on December 20, 2026. All 79 automated tests passed.

### 11.10. Security Remediation Follow-up

| Action | Priority | Status |
|---|---|---|
| Resolve critical npm audit findings | Critical | Completed |
| Resolve frontend dependency findings | High | Completed |
| Investigate the effect vulnerability | High | Pending |
| Identify a compatible Prisma remediation | High | Pending |
| Resolve the remaining minimatch advisory | Low | Pending |
| Run final backend regression tests | High | Completed |
| Review updated GitHub Dependabot alerts | High | Pending |
| Implement authentication rate limiting | High | Recommended |
| Implement additional file content validation | High | Recommended |
| Configure production HTTPS | High | Required before production |
| Implement automated dependency scanning | Medium | Recommended |
| Implement automated secret scanning | Medium | Recommended |

## 12. Conclusion

DataShare implements several security mechanisms to protect user accounts, restrict access to private data, and secure file-sharing operations.

The implemented security controls include:

- JWT authentication.
- Request data validation.
- File ownership verification.
- User-specific file history.
- File upload size restrictions.
- Restricted file extensions.
- Random storage filenames.
- Cryptographically secure download tokens.
- Password-protected downloads using Argon2id.
- File expiration validation.
- Secure download response headers.
- Local environment file exclusions from source control.

Dependency vulnerability remediation performed on December 20, 2026, reduced the total number of npm audit findings from 16 to 5.

All critical npm audit findings were resolved.

The frontend reports zero known vulnerabilities according to the latest npm audit.

The backend retains five findings, including three high-severity findings associated with the Prisma dependency chain and two low-severity findings associated with the NestJS CLI dependency chain.

The initial post-remediation regression tests confirmed that all 79 automated tests passed and that both application components compiled successfully.

However, the application must not be considered fully secure or production-ready solely on the basis of these results.

Residual dependency vulnerabilities, additional security controls and production security configuration require further attention.

Continuous security monitoring, regular dependency updates, automated testing, and preventive maintenance remain essential throughout the DataShare application lifecycle.

---

**Project:** DataShare

**Author:** Djovan Miehakanda

**Training:** OpenClassrooms — Expert DevOps

**Document:** Security Audit and Practices
