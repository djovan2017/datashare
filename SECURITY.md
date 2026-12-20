# SECURITY.md — Security Audit and Practices

## 1. Purpose

This document describes the security measures implemented in DataShare, the dependency vulnerability audit results, identified risks, and recommended improvements.

The objectives are to:

- Protect user accounts and authentication tokens.
- Restrict access to private user data.
- Secure file uploads and downloads.
- Identify known vulnerabilities in project dependencies.
- Document security limitations and remediation priorities.

**Last security review: October 22, 2026.**

## 2. Application Overview

DataShare is a file-sharing application built with:

- **NestJS 12** and TypeScript for the backend.
- **React** and TypeScript for the frontend.
- **PostgreSQL 17** for data storage.
- **Prisma** for database access.
- **JWT** for user authentication.
- **Argon2id** for password verification.

The application supports user registration, login, file uploads, downloads, file history, and file deletion.

## 3. Dependency Vulnerability Audit

### 3.1. Audit Tool

The project uses `npm audit` to identify known vulnerabilities in npm dependencies.

The audit checks installed dependency versions against vulnerability information available to npm.

### 3.2. Backend Audit

Command executed from the `backend` directory:

```bash
npm audit
```

Result obtained on October 22, 2026:

```text
found 0 vulnerabilities
```

**Backend result: No known vulnerabilities reported by npm audit.**

### 3.3. Frontend Audit

Command executed from the `frontend` directory:

```bash
npm audit
```

Result obtained on October 22, 2026:

```text
found 0 vulnerabilities
```

**Frontend result: No known vulnerabilities reported by npm audit.**

### 3.4. Audit Summary

| Component | Tool | Reported Vulnerabilities | Status |
|---|---|---:|---|
| Backend | npm audit | 0 | Passed |
| Frontend | npm audit | 0 | Passed |
| **Overall** | **npm audit** | **0** | **Passed** |

No dependency remediation was required based on these audit results.

However, a clean dependency audit does not guarantee that the application contains no security vulnerabilities.

Application-level security issues may exist independently of dependency vulnerabilities.

## 4. Authentication Security

### 4.1. JWT Authentication

DataShare uses JWT authentication to protect private API endpoints.

The `JwtAuthGuard` checks:

1. Whether the `Authorization` header is present.
2. Whether the header uses the `Bearer` scheme.
3. Whether the JWT can be verified.
4. Whether the JWT contains a valid user identifier in its `sub` claim.

Requests without a valid JWT are rejected with HTTP status `401 Unauthorized`.

After successful verification, the user identifier is made available through `request.user.id`.

### 4.2. Protected Endpoints

The following endpoints require JWT authentication:

| Endpoint | Purpose |
|---|---|
| `GET /auth/profile` | Access the authenticated profile endpoint |
| `POST /files` | Upload a file |
| `GET /files/me` | Retrieve the current user's file history |
| `DELETE /files/:id` | Delete a file owned by the current user |

### 4.3. JWT Security Tests

Automated HTTP tests verify:

- Rejection of requests without a token.
- Rejection of an incorrectly formatted authorization header.
- Rejection of an invalid JWT.
- Successful access with a valid JWT.

All four JWT HTTP security tests passed on October 22, 2026.

These tests use a dedicated test secret and do not require a production database connection.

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

### 6.4. Random Storage Names

Uploaded files receive randomly generated storage names using Node.js cryptographic random bytes.

This reduces reliance on user-provided filenames and makes stored filenames difficult to predict.

### 6.5. Upload Validation

The file service validates:

- The presence of an uploaded file.
- An expiration period between one and seven days.
- A minimum password length of six characters when file password protection is enabled.

Invalid uploads are rejected.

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

## 9. Identified Risks and Recommended Improvements

### 9.1. Missing or Unverified Rate Limiting

**Risk:** Repeated requests could be used to attempt password guessing or exhaust server resources.

No global rate-limiting mechanism was identified in the application files reviewed.

**Recommendation:**

- Consider adding request throttling to authentication endpoints.
- Apply stricter limits to password-protected download attempts.
- Monitor repeated authentication failures.
- Consider infrastructure-level rate limiting.

**Status:** Recommended improvement; not implemented or verified during this review.

### 9.2. File Content Validation

**Risk:** Extension-based filtering can be bypassed by renaming a file.

**Recommendation:**

- Validate file types using file signatures where appropriate.
- Consider malware scanning for uploaded content.
- Keep uploaded files outside publicly served static directories.
- Maintain restrictive filesystem permissions.

**Status:** Additional content validation and antivirus scanning were not identified during this review.

### 9.3. Secret Download Link Exposure

**Risk:** A leaked download token may grant access to an unprotected file.

**Recommendation:**

- Avoid exposing download tokens in application logs.
- Encourage password protection for sensitive files.
- Keep expiration periods short.
- Use HTTPS in deployed environments.
- Avoid unnecessarily sharing download URLs.

**Status:** High-entropy tokens and expiration checks are implemented.

### 9.4. Security Headers and Transport Protection

**Risk:** Missing transport or browser security controls may increase exposure in production.

**Recommendation:**

- Enforce HTTPS in production.
- Consider additional HTTP security headers.
- Review CORS settings for the deployed frontend domain.
- Keep secrets out of source control.

**Status:** The reviewed application configuration restricts CORS to the local frontend origin during development. Production HTTPS and additional security headers have not been verified.

### 9.5. Dependency Monitoring

**Risk:** New vulnerabilities may be disclosed after the current audit.

**Recommendation:**

- Run `npm audit` regularly.
- Review dependency updates before applying them.
- Test the application after security updates.
- Consider automated dependency scanning in CI.

**Status:** Both npm audits reported zero vulnerabilities on October 22, 2026.

## 10. Security Maintenance Procedure

The following procedure is recommended when a vulnerability is