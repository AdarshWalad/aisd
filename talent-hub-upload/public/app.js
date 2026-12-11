let authToken = localStorage.getItem('talenthub_token') || '';
let currentUser = null;

const loginCard = document.getElementById('loginCard');
const dashboard = document.getElementById('dashboard');
const userBar = document.getElementById('userBar');
const userInfo = document.getElementById('userInfo');

async function apiFetch(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  if (options.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
  const res = await fetch(url, { ...options, headers });
  return res;
}

document.querySelectorAll('.chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    document.getElementById('loginEmail').value = chip.dataset.email;
    document.getElementById('loginPassword').value = chip.dataset.pass;
  });
});

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value;
  const password = document.getElementById('loginPassword').value;
  const res = await apiFetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();
  if (!res.ok) {
    document.getElementById('loginError').textContent = data.error || 'Login failed';
    return;
  }
  authToken = data.token;
  localStorage.setItem('talenthub_token', authToken);
  currentUser = data.user;
  document.getElementById('loginError').textContent = '';
  await loadDashboard();
});

document.getElementById('logoutBtn').addEventListener('click', () => {
  authToken = '';
  currentUser = null;
  localStorage.removeItem('talenthub_token');
  loginCard.classList.remove('hidden');
  dashboard.classList.add('hidden');
  userBar.classList.add('hidden');
});

document.getElementById('createJobForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    title: document.getElementById('jobTitle').value,
    company: document.getElementById('jobCompany').value,
    packageLpa: Number(document.getElementById('jobLpa').value),
    minCgpa: Number(document.getElementById('jobCgpa').value),
    allowedBranches: document.getElementById('jobBranches').value,
    maxBacklogs: Number(document.getElementById('jobBacklogs').value)
  };
  const res = await apiFetch('/api/jobs', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  const statusEl = document.getElementById('jobStatus');
  if (!res.ok) {
    statusEl.className = 'error';
    statusEl.textContent = data.error || 'Failed to create job';
    return;
  }
  statusEl.className = 'status';
  statusEl.textContent = `Created job #${data.job.id}: ${data.job.title}`;
  await loadJobs();
});

document.getElementById('eligibilityForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const jobId = document.getElementById('eligJobId').value;
  const endpoint =
    currentUser?.role === 'student'
      ? `/api/eligibility/${jobId}`
      : `/api/eligibility/${currentUser?.studentId || 1}/${jobId}`;
  const res = await apiFetch(endpoint);
  const data = await res.json();
  document.getElementById('eligibilityOutput').textContent = JSON.stringify(data, null, 2);
});

document.getElementById('searchForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const branch = document.getElementById('searchBranch').value;
  const res = await apiFetch(`/api/students/search?branch=${encodeURIComponent(branch)}`);
  const data = await res.json();
  const container = document.getElementById('studentsOutput');
  if (!res.ok) {
    container.innerHTML = `<div class="error">${data.error || 'Search failed'}</div>`;
    return;
  }
  container.innerHTML = (data.students || [])
    .map(
      (s) => `
      <div class="item">
        <div>
          <strong>${s.name}</strong> (${s.usn})
          <div class="muted">${s.branch} · CGPA ${s.cgpa} · Backlogs ${s.active_backlogs}</div>
        </div>
      </div>`
    )
    .join('');
});

async function loadJobs() {
  const res = await apiFetch('/api/jobs');
  const data = await res.json();
  document.getElementById('jobsList').innerHTML = (data.jobs || [])
    .map(
      (j) => `
      <div class="item">
        <div>
          <strong>#${j.id} ${j.title}</strong> — ${j.company}
          <div class="muted">${j.package_lpa} LPA · Min CGPA ${j.min_cgpa} · Branches: ${j.allowed_branches}</div>
        </div>
      </div>`
    )
    .join('');
}

async function loadOffers() {
  const res = await apiFetch('/api/offers');
  const data = await res.json();
  document.getElementById('offersList').innerHTML = (data.offers || [])
    .map(
      (o) => `
      <div class="item">
        <div>
          <strong>${o.company}</strong> — ${o.job_title} (${o.ctc_lpa} LPA)
          <div class="muted">File: ${o.filename}</div>
        </div>
        <button class="btn btn-secondary" onclick="downloadOffer('${o.filename}')">Download</button>
      </div>`
    )
    .join('');
}

window.downloadOffer = async function downloadOffer(filename) {
  const res = await apiFetch(`/api/offers/${encodeURIComponent(filename)}/download`);
  if (!res.ok) {
    alert('Failed to download offer letter');
    return;
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

async function loadDashboard() {
  if (!currentUser && authToken) {
    const meRes = await apiFetch('/api/auth/me');
    if (meRes.ok) {
      const meData = await meRes.json();
      currentUser = meData.user;
    } else {
      authToken = '';
      localStorage.removeItem('talenthub_token');
      return;
    }
  }
  if (!currentUser) return;

  loginCard.classList.add('hidden');
  dashboard.classList.remove('hidden');
  userBar.classList.remove('hidden');
  userInfo.textContent = `${currentUser.email} (${currentUser.role})`;

  await Promise.all([loadJobs(), loadOffers()]);
}

loadDashboard();
