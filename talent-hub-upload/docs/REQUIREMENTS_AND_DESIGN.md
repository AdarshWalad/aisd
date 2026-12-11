# TalentHub — Approved Requirements & Design Specification

## 1. Purpose
TalentHub is a campus placement portal allowing recruiters/placement officers to post job openings, search eligible students, and issue offer letters, while allowing students to browse jobs, verify their own eligibility, and download their own offer letters.

## 2. User Roles
- **`student`**: View job listings, check own eligibility for jobs, view and download own offer letters.
- **`recruiter`**: Create job listings, search students by branch/criteria, view student eligibility, issue/view offers.
- **`admin`** (Placement Officer): Full access to manage jobs, search students, and oversee offers.

## 3. Functional Requirements
1. **Authentication (`FR-1`)**: Users authenticate via email and password to receive a signed JWT containing `userId`, `role`, and (for students) `studentId`.
2. **Job Management (`FR-2`)**:
   - Any authenticated user can list available jobs (`GET /api/jobs`).
   - Only `recruiter` or `admin` users may create job listings (`POST /api/jobs`).
3. **Eligibility Verification (`FR-3`)**:
   - Eligibility compares a student's `cgpa`, `branch`, and `active_backlogs` against a job's `min_cgpa`, `allowed_branches`, and `max_backlogs`.
4. **Student Search (`FR-4`)**:
   - Recruiters and admins can search students by `branch` (`GET /api/students/search?branch=...`).
5. **Offer Letter Download (`FR-5`)**:
   - Students can view and download only their own offer letters.

## 4. Approved Security Requirements (`SR-1` – `SR-5`)
- **`SR-1` (Role-Based Access Control - V1a)**: Privileged operations (job creation, student directory search) must enforce server-side role checks (`recruiter` / `admin`).
- **`SR-2` (Object-Level Authorization / IDOR - V1b)**: Students must only access their own eligibility results and their own offer letters. Ownership must be derived from or verified against `req.user.studentId`.
- **`SR-3` (Data Minimization / Sensitive Data Exposure - V3)**: APIs must return only necessary fields (data minimization per DPDPA 2023); internal PII (`phone`, `gov_id_last4`, `address`, `password_hash`) must never be exposed in eligibility or search responses.
- **`SR-4` (Unpredictable Identifiers & Safe File Access - V4)**: Offer-letter filenames/tokens must use unguessable cryptographic identifiers (e.g., UUID v4) and enforce ownership verification + path traversal prevention on download.
- **`SR-5` (SQL Injection Prevention - V5)**: All database queries must use parameterized prepared statements instead of string concatenation.
