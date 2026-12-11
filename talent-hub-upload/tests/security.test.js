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
  return res.json();
}

describe('TalentHub Security Verification Suite', () => {
  before(async () => {
    tempOffersDir = fs.mkdtempSync(path.join(os.tmpdir(), 'talenthub-sec-'));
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

  it('V1(a) RBAC: prevents student from creating a job listing', async () => {
    const student = await login('aarav@talenthub.edu', 'Student@123');
    const res = await fetch(`${baseUrl}/api/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student.token}`
      },
      body: JSON.stringify({
        title: 'Fake Job',
        company: 'EvilCorp',
        packageLpa: 99,
        minCgpa: 0,
        allowedBranches: 'CSE',
        maxBacklogs: 10
      })
    });
    assert.equal(res.status, 403);
  });

  it('V1(a) RBAC: prevents student from searching student directory', async () => {
    const student = await login('aarav@talenthub.edu', 'Student@123');
    const res = await fetch(`${baseUrl}/api/students/search?branch=CSE`, {
      headers: { Authorization: `Bearer ${student.token}` }
    });
    assert.equal(res.status, 403);
  });

  it('V1(b) IDOR: prevents student from accessing another student eligibility', async () => {
    const aarav = await login('aarav@talenthub.edu', 'Student@123');
    const res = await fetch(`${baseUrl}/api/eligibility/2/1`, {
      headers: { Authorization: `Bearer ${aarav.token}` }
    });
    assert.equal(res.status, 403);
  });

  it('V3 Sensitive Data Exposure: omits phone, address, dob, gov_id_last4 from eligibility', async () => {
    const aarav = await login('aarav@talenthub.edu', 'Student@123');
    const res = await fetch(`${baseUrl}/api/eligibility/${aarav.user.studentId}/1`, {
      headers: { Authorization: `Bearer ${aarav.token}` }
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.student.phone, undefined);
    assert.equal(data.student.address, undefined);
    assert.equal(data.student.dob, undefined);
    assert.equal(data.student.gov_id_last4, undefined);
  });

  it('V4 Predictable IDs & Ownership: prevents student from downloading another student offer letter and blocks traversal', async () => {
    const aarav = await login('aarav@talenthub.edu', 'Student@123');
    const offersRes = await fetch(`${baseUrl}/api/offers`, {
      headers: { Authorization: `Bearer ${aarav.token}` }
    });
    const offersData = await offersRes.json();
    const ownFilename = offersData.offers[0].filename;
    assert.ok(!/^offer_\d+_\d+\.txt$/.test(ownFilename), 'Offer filename should not be predictable');

    const recruiter = await login('recruiter@talenthub.edu', 'Recruiter@123');
    const allOffersRes = await fetch(`${baseUrl}/api/offers`, {
      headers: { Authorization: `Bearer ${recruiter.token}` }
    });
    const allOffers = await allOffersRes.json();
    const diyaOffer = allOffers.offers.find((o) => o.student_id === 2);

    const crossDownload = await fetch(
      `${baseUrl}/api/offers/${encodeURIComponent(diyaOffer.filename)}/download`,
      { headers: { Authorization: `Bearer ${aarav.token}` } }
    );
    assert.equal(crossDownload.status, 403);

    const traversal = await fetch(
      `${baseUrl}/api/offers/${encodeURIComponent('../package.json')}/download`,
      { headers: { Authorization: `Bearer ${aarav.token}` } }
    );
    assert.ok([400, 403, 404].includes(traversal.status));
  });

  it('V5 SQL Injection: blocks SQL injection payload in student branch search', async () => {
    const recruiter = await login('recruiter@talenthub.edu', 'Recruiter@123');
    const payload = encodeURIComponent("CSE' OR '1'='1");
    const res = await fetch(`${baseUrl}/api/students/search?branch=${payload}`, {
      headers: { Authorization: `Bearer ${recruiter.token}` }
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.students.length, 0);
  });
});
