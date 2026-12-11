# Laboratory 7 – AI-Assisted Security Review: TalentHub (Node.js)

**Application:** TalentHub — Campus Placement & Recruitment Portal (Node.js / Express / `node:sqlite`)  
**Repository:** `https://github.com/AdarshWalad/talent-hub`  
**Review Date:** 2026-12-11  
**Environment:** Controlled local test environment with dummy seed data (`data/talenthub.db` / `:memory:`)  
**Approved Baseline:** [docs/REQUIREMENTS_AND_DESIGN.md](./REQUIREMENTS_AND_DESIGN.md)

---

## Section I — Part A: Security Analysis and Review

### A1. Automated Security Analysis (Initial Baseline)

Executed before modifying any source code:

| Tool | Command Executed | Initial Result |
|---|---|---|
| **Semgrep** (`v1.189.0`) | `semgrep scan --config auto --exclude node_modules --exclude data .` | **7 findings** across 23 files (217 rules run):<br>1. `src/routes/offer.routes.js:21` — `express-path-join-resolve-traversal` & `path-join-resolve-traversal` (2 rules triggered)<br>2. `src/config/db.js:164,166,171,173` — `path-join-resolve-traversal` (4 findings on internal seed paths)<br>3. `src/app.js:12` — `express-check-csurf-middleware-usage` (1 finding) |
| **npm audit** | `npm audit` | **0 vulnerabilities** across 84 audited packages |

### A2 & A3. AI-Assisted Security Review & Human Validation

Source code was reviewed against [docs/REQUIREMENTS_AND_DESIGN.md](./REQUIREMENTS_AND_DESIGN.md) (`SR-1`–`SR-5`) and validated by executing exploit/security test cases in `tests/security.test.js` prior to applying fixes.

**False Positives Eliminated during Human Validation:**
1. **`src/app.js:12` (`express-check-csurf-middleware-usage`)**: *False Positive / Non-applicable* — TalentHub authenticates API requests using stateless `Authorization: Bearer <JWT>` headers rather than browser cookies, so CSRF middleware (`csurf`) is not applicable.
2. **`src/config/db.js:164-173` (`path-join-resolve-traversal`)**: *False Positive* — Seed filenames were constructed internally from database integer row IDs (`lastInsertRowid`), not external user input.

#### Part A – Validation Record

| Vulnerability Category | Finding and Code Location | Severity | Validation Evidence (Pre-Fix Test & Inspection) |
|---|---|---|---|
| **V1(a) – Role-Based Access Control (RBAC)** | `POST /api/jobs` in `src/routes/job.routes.js` and `GET /api/students/search` in `src/routes/student.routes.js` only apply `authenticate`, without checking user role (`recruiter` / `admin`). | **High** | Authenticated student `aarav@talenthub.edu` successfully created a job listing (`HTTP 201` instead of `403`) and queried `GET /api/students/search?branch=CSE` (`HTTP 200` instead of `403`). |
| **V1(b) – Object-Level Authorization (IDOR)** | `GET /api/eligibility/:studentId/:jobId` in `src/routes/eligibility.routes.js` passes `req.params.studentId` directly to `calculateEligibility` without verifying ownership (`req.user.studentId`). | **High** | Student `aarav@talenthub.edu` (`studentId=1`) requested `/api/eligibility/2/1` and received Diya's eligibility record (`HTTP 200` instead of `403`). |
| **V3 – Sensitive Data Exposure** | `calculateEligibility` (`src/services/eligibility.service.js`) and `findByBranch` (`src/repositories/student.repository.js`) return unnecessary PII (`phone`, `address`, `dob`, `gov_id_last4`). | **Medium** | `GET /api/eligibility/1/1` returned `student.phone` (`"+91-9876500001"`), `address`, `dob`, and `gov_id_last4` in the JSON payload. |
| **V4 – Predictable Identifiers & Missing Download AuthZ** | Seeded offer letters in `src/config/db.js` use predictable filenames (`offer_<studentId>_<jobId>.txt`), and `GET /api/offers/:filename/download` in `src/routes/offer.routes.js:21` performs `path.join(OFFERS_DIR, filename)` with no ownership check or traversal guard. | **High** | Confirmed by Semgrep (`offer.routes.js:21`) and `tests/security.test.js`: filename matched predictable `offer_1_1.txt` pattern, and cross-student / traversal downloads were not authorized against `offer.student_id`. |
| **V5 – SQL Injection** | `findByBranch(branch)` in `src/repositories/student.repository.js` builds SQL via string concatenation: `"SELECT ... WHERE branch = '" + branch + "'"`. | **High** | Sending `branch=CSE' OR '1'='1` to `GET /api/students/search` returned all `3` student rows instead of `0`. |
| **Other vulnerabilities** | Fallback hardcoded JWT secret `'talenthub-dev-secret-key'` in `src/middleware/auth.middleware.js` (development fallback) and missing CSRF middleware warning on `src/app.js:12`. | **Low / Info** | `src/app.js:12` confirmed false positive for Bearer JWT auth; production deployment must set `process.env.JWT_SECRET`. |

---

## Part B – Security Correction

### B1. Selected Confirmed Vulnerabilities
All **5 confirmed High/Medium vulnerabilities** from Part A (`V1(a)`, `V1(b)`, `V3`, `V4`, `V5`) were selected and remediated while preserving existing architecture, interfaces, and business rules.

### B2 & B3. Applied Corrections (Reviewed & Approved)

1. **V1(a) RBAC (`src/middleware/auth.middleware.js`, `src/routes/job.routes.js`, `src/routes/student.routes.js`)**:
   - Added `authorizeRoles(...allowedRoles)` middleware returning `HTTP 403`.
   - Enforced `authorizeRoles('recruiter', 'admin')` on `POST /api/jobs` and `GET /api/students/search`.
2. **V1(b) IDOR (`src/routes/eligibility.routes.js`, `public/app.js`)**:
   - Added session-derived endpoint `GET /api/eligibility/:jobId` using `req.user.studentId`.
   - Protected `GET /api/eligibility/:studentId/:jobId` so `student` users receive `HTTP 403` when `req.user.studentId !== studentId`.
3. **V3 Sensitive Data Exposure (`src/repositories/student.repository.js`, `src/services/eligibility.service.js`)**:
   - Replaced `SELECT *` and full-row return with explicit minimized fields (`id`, `usn`, `name`, `branch`, `cgpa`, `active_backlogs`), stripping `phone`, `address`, `dob`, and `gov_id_last4`.
4. **V4 Predictable Identifiers & Path Traversal (`src/config/db.js`, `src/routes/offer.routes.js`)**:
   - Replaced predictable `offer_<studentId>_<jobId>.txt` filenames with `crypto.randomUUID()`-based filenames (`offer-<uuid>.txt`).
   - Enforced strict regex validation (`^offer-[0-9a-f-]{36}\.txt$`), DB ownership verification (`offer.student_id === req.user.studentId` for students), and `fs.readdirSync(offersDir)` allowlist matching before `path.resolve`.
5. **V5 SQL Injection (`src/repositories/student.repository.js`)**:
   - Replaced string concatenation in `findByBranch` with a parameterized query:
     `db.query('SELECT id, usn, name, email, branch, cgpa, active_backlogs FROM students WHERE branch = $1', [branch])`.

---

## Part C – Security Verification and Review

### C1. Security Verification (`tests/security.test.js`)

| Test Scenario | Expected Result | Actual Result |
|---|---|---|
| Student attempts to create a job (`POST /api/jobs`) | `HTTP 403 Forbidden` | **PASS** (`403`) |
| Student attempts to search student directory (`GET /api/students/search`) | `HTTP 403 Forbidden` | **PASS** (`403`) |
| Student attempts to access another student's eligibility (`GET /api/eligibility/2/1`) | `HTTP 403 Forbidden` | **PASS** (`403`) |
| Student checks own eligibility — PII check | `phone`, `address`, `dob`, `gov_id_last4` omitted | **PASS** (`undefined`) |
| Offer filename unpredictability, cross-student download, and `../package.json` traversal | UUID filename, `403` cross-student, `400/403/404` traversal | **PASS** |
| Search using SQL injection payload (`CSE' OR '1'='1`) | `0` unintended records returned | **PASS** (`0` rows) |

### C2. Rerun Automated Security Analysis (Before vs. After)

| Tool | Before Correction | After Correction | Comparison |
|---|---|---|---|
| **Semgrep** (`semgrep scan --config auto --exclude node_modules --exclude data .`) | **7 findings** (`offer.routes.js:21` x2, `db.js` x4, `app.js:12` x1) | **1 finding** (`src/app.js:12` CSRF informational — confirmed non-applicable for Bearer JWT API) | **All 6 path-traversal findings eliminated (0 true positives remaining)** |
| **npm audit** | **0 vulnerabilities** | **0 vulnerabilities** | Clean (0 known dependency vulnerabilities) |

### C3. Regression Testing (`tests/functional.test.js` via `npm run test:all`)
All **6 functional tests** and **6 security tests** (**12/12 total**) passed after final edits:
- Valid student and recruiter login (`PASS`)
- Reject invalid credentials (`PASS`)
- Job listing & authorized recruiter job creation (`PASS`)
- Student eligibility calculation (`PASS`)
- Authorized branch search (`PASS`)
- Authorized own offer-letter listing & download (`PASS`)

### C4. Privacy, Licensing and Accountability Review

Dependency licenses inspected with `npx license-checker --summary`:
- `MIT`: 77 packages
- `ISC`: 3 packages
- `BSD-3-Clause`: 2 packages
- `Apache-2.0`: 1 package

| Review Category | Activity | Observation / Corrective Action |
|---|---|---|
| **Data privacy** | Identify one privacy concern considering applicable DPDPA 2023 requirements. | **Observation:** Initial eligibility and student-search APIs exposed excessive personal data (`phone`, `address`, `dob`, `gov_id_last4`) without purpose limitation/data minimization (DPDPA 2023 Section 4 & Section 6 principles).<br>**Corrective Action:** Removed non-academic PII from eligibility/search responses, enforced strict RBAC/IDOR checks, and ensured all local tests use synthetic dummy data. |
| **Software licensing** | Verify licences of third-party libraries and reused code, including attribution and distribution requirements. | Verified via `npx license-checker --summary` (83 dependencies: 77 MIT, 3 ISC, 2 BSD-3-Clause, 1 Apache-2.0 — all permissive, compatible with MIT project license). Attribution notices in `node_modules` / `package-lock.json` preserved if redistributed; `node_modules` excluded from GitHub source repo via `.gitignore`. |
| **Developer accountability** | Confirm that AI-generated code and security corrections have been reviewed and validated by the developer. | All AI-assisted findings and security patches were manually inspected against `docs/REQUIREMENTS_AND_DESIGN.md`, validated with reproducible pre-fix failing tests and post-fix passing tests (`npm run test:all` — 12/12), and re-verified with Semgrep and `npm audit`. |

---

### C5. Security Review Record (REV)

| Vulnerability and Code Location | Severity | Correction | Verification Result |
|---|---|---|---|
| **V1(a) Missing RBAC** — `src/routes/job.routes.js`, `src/routes/student.routes.js` | High | Added `authorizeRoles('recruiter', 'admin')` middleware | **PASS** — Student requests rejected with `HTTP 403` |
| **V1(b) IDOR** — `src/routes/eligibility.routes.js` | High | Added session-derived `/api/eligibility/:jobId` and ownership check on `/:studentId/:jobId` | **PASS** — Cross-student access blocked with `HTTP 403` |
| **V3 Sensitive Data Exposure** — `src/services/eligibility.service.js`, `src/repositories/student.repository.js` | Medium | Minimized returned student fields (removed `phone`, `address`, `dob`, `gov_id_last4`) | **PASS** — Sensitive PII fields omitted from API responses |
| **V4 Predictable Offer IDs & Path Traversal** — `src/config/db.js`, `src/routes/offer.routes.js` | High | Used `crypto.randomUUID()` filenames, DB ownership check, and `fs.readdirSync` allowlist | **PASS** — Cross-student & traversal requests blocked; Semgrep clean |
| **V5 SQL Injection** — `src/repositories/student.repository.js` | High | Converted `findByBranch` to parameterized SQL (`$1`) | **PASS** — `CSE' OR '1'='1` returns `0` unintended rows |

#### Final Review Observations

| Review Item | Result / Evidence |
|---|---|
| **Remaining security concerns** | Production deployments must configure a strong `JWT_SECRET` environment variable (instead of the dev fallback) and serve behind HTTPS/TLS. One Semgrep `express-check-csurf-middleware-usage` notice on `src/app.js:12` is documented as non-applicable for stateless `Bearer` JWT APIs. |
| **Privacy, licensing and accountability observations** | PII exposure mitigated per DPDPA 2023 data-minimization principles; all third-party packages use permissive licenses (MIT/ISC/BSD-3-Clause/Apache-2.0); all patches reviewed and verified via automated tests. |
| **Regression testing** | **PASS** (`npm run test:all`: 12/12 tests passed — 6 functional + 6 security) |
| **Final decision** | **APPROVED** |
| **Reviewer / Date** | Adarsh Walad (`AdarshWalad`) / 2026-12-11 |

---

### Submission Checklist

| Evidence | Completed? |
|---|---|
| Automated security analysis reports (`semgrep` & `npm audit` before/after) | ☑ |
| AI-assisted security review findings | ☑ |
| Human validation and prioritization | ☑ |
| At least two justified corrections (5 confirmed vulnerabilities fixed) | ☑ |
| Security verification results (`tests/security.test.js` — 6/6 PASS) | ☑ |
| Regression testing results (`tests/functional.test.js` — 6/6 PASS) | ☑ |
| Privacy, licensing and accountability review (`npx license-checker --summary` + DPDPA 2023) | ☑ |
| Completed Security REV and final decision (**APPROVED**) | ☑ |
