const { getDb } = require('../config/db');

async function listAllOffers() {
  const db = getDb();
  const result = await db.query(`
    SELECT o.id, o.student_id, o.job_id, o.filename, o.ctc_lpa, o.issued_at,
           j.title AS job_title, j.company, s.name AS student_name, s.usn
    FROM offers o
    JOIN jobs j ON j.id = o.job_id
    JOIN students s ON s.id = o.student_id
    ORDER BY o.id ASC
  `);
  return result.rows;
}

async function listOffersByStudent(studentId) {
  const db = getDb();
  const result = await db.query(
    `SELECT o.id, o.student_id, o.job_id, o.filename, o.ctc_lpa, o.issued_at,
            j.title AS job_title, j.company
     FROM offers o
     JOIN jobs j ON j.id = o.job_id
     WHERE o.student_id = $1
     ORDER BY o.id ASC`,
    [studentId]
  );
  return result.rows;
}

async function findOfferByFilename(filename) {
  const db = getDb();
  const result = await db.query('SELECT * FROM offers WHERE filename = $1', [filename]);
  return result.rows[0] || null;
}

module.exports = {
  listAllOffers,
  listOffersByStudent,
  findOfferByFilename
};
