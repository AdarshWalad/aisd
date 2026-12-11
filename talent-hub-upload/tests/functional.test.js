const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { initDb } = require('../src/config/db');
const { createApp } = require('../src/app');

let server;
let baseUrl;
let tempOffersDir;

async function login(email, password) {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();
  return { status: res.status, data };
}

describe('TalentHub Functional Test Suite', () => {
  before(async () => {
    tempOffersDir = fs.mkdtempSync(path.join(os.tmpdir(), 'talenthub-func-'));
    process.env.OFFERS_DIR = tempOffersDir;
    initDb(':memory:');
    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    delete process.env.OFFERS_DIR;
    fs.rmSync(tempOffersDir, { recursive: true, force: true });
  });

  it('allows valid student and recruiter login', async () => {
    const student = await login('aarav@talenthub.edu', 'Student@123');
    assert.equal(student.status, 200);
    assert.ok(student.data.token);
    assert.equal(student.data.user.role, 'student');

    const recruiter = await login('recruiter@talenthub.edu', 'Recruiter@123');
    assert.equal(recruiter.status, 200);
    assert.equal(recruiter.data.user.role, 'recruiter');
  });

  it('rejects invalid credentials', async () => {
    const res = await login('aarav@talenthub.edu', 'WrongPass');
    assert.equal(res.status, 401);
  });

  it('lists jobs and allows recruiter to create a job', async () => {
    const recruiter = await login('recruiter@talenthub.edu', 'Recruiter@123');
    const createRes = await fetch(`${baseUrl}/api/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${recruiter.data.token}`
      },
      body: JSON.stringify({
        title: 'Platform Engineer',
        company: 'Vertex Cloud',
        packageLpa: 14.0,
        minCgpa: 7.5,
        allowedBranches: 'CSE,ISE',
        maxBacklogs: 0
      })
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.job.title, 'Platform Engineer');

    const listRes = await fetch(`${baseUrl}/api/jobs`, {
      headers: { Authorization: `Bearer ${recruiter.data.token}` }
    });
    assert.equal(listRes.status, 200);
    const listData = await listRes.json();
    assert.ok(listData.jobs.length >= 3);
  });

  it('calculates student eligibility accurately', async () => {
    const student = await login('aarav@talenthub.edu', 'Student@123');
    const res = await fetch(`${baseUrl}/api/eligibility/${student.data.user.studentId}/1`, {
      headers: { Authorization: `Bearer ${student.data.token}` }
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.eligible, true);
    assert.equal(data.job.id, 1);
  });

  it('searches students by valid branch name', async () => {
    const recruiter = await login('recruiter@talenthub.edu', 'Recruiter@123');
    const res = await fetch(`${baseUrl}/api/students/search?branch=CSE`, {
      headers: { Authorization: `Bearer ${recruiter.data.token}` }
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.students.length >= 2);
    assert.ok(data.students.every((s) => s.branch === 'CSE'));
  });

  it('lists and downloads own offer letter', async () => {
    const student = await login('aarav@talenthub.edu', 'Student@123');
    const listRes = await fetch(`${baseUrl}/api/offers`, {
      headers: { Authorization: `Bearer ${student.data.token}` }
    });
    assert.equal(listRes.status, 200);
    const listData = await listRes.json();
    assert.equal(listData.offers.length, 1);

    const filename = listData.offers[0].filename;
    const dlRes = await fetch(`${baseUrl}/api/offers/${encodeURIComponent(filename)}/download`, {
      headers: { Authorization: `Bearer ${student.data.token}` }
    });
    assert.equal(dlRes.status, 200);
    const body = await dlRes.text();
    assert.match(body, /Aarav Sharma/);
  });
});
