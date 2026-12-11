const { getDb } = require('../config/db');

async function findById(studentId) {
  const db = getDb();
  const result = await db.query(
    'SELECT id, usn, name, branch, cgpa, active_backlogs FROM students WHERE id = $1',
    [studentId]
  );
  return result.rows[0] || null;
}

async function findByBranch(branch) {
  const db = getDb();
  const result = await db.query(
    'SELECT id, usn, name, email, branch, cgpa, active_backlogs FROM students WHERE branch = $1',
    [branch]
  );
  return result.rows;
}

async function listAll() {
  const db = getDb();
  const result = await db.query(
    'SELECT id, usn, name, email, branch, cgpa, active_backlogs FROM students ORDER BY id ASC'
  );
  return result.rows;
}

module.exports = {
  findById,
  findByBranch,
  listAll
};
