# TalentHub — Campus Placement & Recruitment Portal

A Node.js + Express + SQLite web application for managing campus job postings, student eligibility verification, student directory search, and offer-letter downloads.

## Tech Stack
- **Runtime:** Node.js (v24+, built-in `node:sqlite` & `node:test`)
- **Framework:** Express.js
- **Authentication:** JWT (`jsonwebtoken`) + `bcryptjs`
- **Frontend:** Vanilla HTML/CSS/JavaScript served from `public/`

## Quick Start
```bash
npm install
npm start
```
The server starts on `http://localhost:3000` (or `PORT` environment variable).

## Default Seed Accounts (Local Test / Dummy Data Only)
| Role | Email | Password |
|---|---|---|
| Student (CSE) | `aarav@talenthub.edu` | `Student@123` |
| Student (ECE) | `diya@talenthub.edu` | `Student@123` |
| Recruiter | `recruiter@talenthub.edu` | `Recruiter@123` |
| Placement Admin | `admin@talenthub.edu` | `Admin@123` |

## Running Tests
```bash
npm test
```
