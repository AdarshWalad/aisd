const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');

let dbInstance = null;

function convertPgPlaceholders(sql) {
  return sql.replace(/\$\d+/g, '?');
}

function createDatabase(dbPath) {
  const targetPath = dbPath || process.env.DB_PATH || path.join(__dirname, '..', '..', 'data', 'talenthub.db');
  if (targetPath !== ':memory:') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const sqlite = new DatabaseSync(targetPath);

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student', 'recruiter', 'admin')),
      student_id INTEGER
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usn TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      branch TEXT NOT NULL,
      cgpa REAL NOT NULL,
      active_backlogs INTEGER NOT NULL DEFAULT 0,
      phone TEXT,
      address TEXT,
      dob TEXT,
      gov_id_last4 TEXT
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      company TEXT NOT NULL,
      package_lpa REAL NOT NULL,
      min_cgpa REAL NOT NULL,
      allowed_branches TEXT NOT NULL,
      max_backlogs INTEGER NOT NULL DEFAULT 0,
      created_by INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      job_id INTEGER NOT NULL,
      filename TEXT NOT NULL,
      ctc_lpa REAL NOT NULL,
      issued_at TEXT NOT NULL
    );
  `);

  seedInitialData(sqlite);
  return wrapSqlite(sqlite);
}

function seedInitialData(sqlite) {
  const countRow = sqlite.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (countRow.count > 0) return;

  const insertStudent = sqlite.prepare(`
    INSERT INTO students (usn, name, email, branch, cgpa, active_backlogs, phone, address, dob, gov_id_last4)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const s1 = insertStudent.run(
    '01FE24BCS001',
    'Aarav Sharma',
    'aarav@talenthub.edu',
    'CSE',
    8.75,
    0,
    '+91-9876500001',
    '42 Vidyanagar, Hubballi',
    '2004-05-14',
    '4821'
  );
  const s2 = insertStudent.run(
    '01FE24BEC002',
    'Diya Nair',
    'diya@talenthub.edu',
    'ECE',
    7.9,
    0,
    '+91-9876500002',
    '19 Gokul Road, Hubballi',
    '2004-09-22',
    '7394'
  );
  const s3 = insertStudent.run(
    '01FE24BCS003',
    'Rohan Verma',
    'rohan@talenthub.edu',
    'CSE',
    6.4,
    2,
    '+91-9876500003',
    '88 Shirur Park, Hubballi',
    '2004-02-11',
    '1950'
  );

  const studentPass = bcrypt.hashSync('Student@123', 10);
  const recruiterPass = bcrypt.hashSync('Recruiter@123', 10);
  const adminPass = bcrypt.hashSync('Admin@123', 10);

  const insertUser = sqlite.prepare(
    'INSERT INTO users (email, password_hash, role, student_id) VALUES (?, ?, ?, ?)'
  );
  insertUser.run('aarav@talenthub.edu', studentPass, 'student', s1.lastInsertRowid);
  insertUser.run('diya@talenthub.edu', studentPass, 'student', s2.lastInsertRowid);
  insertUser.run('rohan@talenthub.edu', studentPass, 'student', s3.lastInsertRowid);
  const recruiterUser = insertUser.run('recruiter@talenthub.edu', recruiterPass, 'recruiter', null);
  insertUser.run('admin@talenthub.edu', adminPass, 'admin', null);

  const insertJob = sqlite.prepare(`
    INSERT INTO jobs (title, company, package_lpa, min_cgpa, allowed_branches, max_backlogs, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const j1 = insertJob.run(
    'Software Engineer',
    'CloudScale Systems',
    12.5,
    7.5,
    'CSE,ISE,ECE',
    0,
    recruiterUser.lastInsertRowid,
    '2026-12-01T10:00:00Z'
  );
  const j2 = insertJob.run(
    'Backend Developer',
    'FinCore Tech',
    10.0,
    7.0,
    'CSE,ISE',
    0,
    recruiterUser.lastInsertRowid,
    '2026-12-02T10:00:00Z'
  );

  const insertOffer = sqlite.prepare(`
    INSERT INTO offers (student_id, job_id, filename, ctc_lpa, issued_at)
    VALUES (?, ?, ?, ?, ?)
  `);
  const offer1File = `offer-${crypto.randomUUID()}.txt`;
  const offer2File = `offer-${crypto.randomUUID()}.txt`;
  insertOffer.run(s1.lastInsertRowid, j1.lastInsertRowid, offer1File, 12.5, '2026-12-08T09:00:00Z');
  insertOffer.run(s2.lastInsertRowid, j1.lastInsertRowid, offer2File, 12.5, '2026-12-08T09:30:00Z');

  const offersDir = process.env.OFFERS_DIR
    ? path.resolve(process.env.OFFERS_DIR)
    : path.resolve(__dirname, '..', '..', 'offers');
  fs.mkdirSync(offersDir, { recursive: true });
  const offer1Path = path.resolve(offersDir, offer1File);
  const offer2Path = path.resolve(offersDir, offer2File);
  if (!fs.existsSync(offer1Path)) {
    fs.writeFileSync(
      offer1Path,
      `OFFER LETTER (DUMMY TEST DATA)\nCandidate: Aarav Sharma (01FE24BCS001)\nCompany: CloudScale Systems\nRole: Software Engineer\nCTC: 12.5 LPA\n`,
      'utf8'
    );
  }
  if (!fs.existsSync(offer2Path)) {
    fs.writeFileSync(
      offer2Path,
      `OFFER LETTER (DUMMY TEST DATA)\nCandidate: Diya Nair (01FE24BEC002)\nCompany: CloudScale Systems\nRole: Software Engineer\nCTC: 12.5 LPA\n`,
      'utf8'
    );
  }
}

function wrapSqlite(sqlite) {
  return {
    raw: sqlite,
    async query(sql, params = []) {
      const normalized = convertPgPlaceholders(sql);
      const trimmed = normalized.trim().toUpperCase();
      const stmt = sqlite.prepare(normalized);
      if (trimmed.startsWith('SELECT') || trimmed.startsWith('WITH')) {
        return { rows: stmt.all(...params) };
      }
      const info = stmt.run(...params);
      return { rows: [], lastInsertRowid: Number(info.lastInsertRowid), changes: info.changes };
    },
    close() {
      sqlite.close();
    }
  };
}

function getDb() {
  if (!dbInstance) {
    dbInstance = createDatabase();
  }
  return dbInstance;
}

function initDb(dbPath) {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch (_) {
      // ignore close errors on re-init
    }
  }
  dbInstance = createDatabase(dbPath);
  return dbInstance;
}

module.exports = { getDb, initDb };
