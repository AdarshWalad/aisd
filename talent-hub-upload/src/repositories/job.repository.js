const { getDb } = require('../config/db');

async function listJobs() {
  const db = getDb();
  const result = await db.query('SELECT * FROM jobs ORDER BY id DESC');
  return result.rows;
}

async function findJobById(jobId) {
  const db = getDb();
  const result = await db.query('SELECT * FROM jobs WHERE id = $1', [jobId]);
  return result.rows[0] || null;
}

async function createJob({ title, company, packageLpa, minCgpa, allowedBranches, maxBacklogs, createdBy }) {
  const db = getDb();
  const createdAt = new Date().toISOString();
  const result = await db.query(
    `INSERT INTO jobs (title, company, package_lpa, min_cgpa, allowed_branches, max_backlogs, created_by, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [title, company, packageLpa, minCgpa, allowedBranches, maxBacklogs ?? 0, createdBy, createdAt]
  );
  return findJobById(result.lastInsertRowid);
}

module.exports = {
  listJobs,
  findJobById,
  createJob
};
