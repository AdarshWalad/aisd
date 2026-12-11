const express = require('express');
const { authenticate, authorizeRoles } = require('../middleware/auth.middleware');
const jobRepo = require('../repositories/job.repository');

const router = express.Router();

router.get('/', authenticate, async (req, res) => {
  const jobs = await jobRepo.listJobs();
  return res.json({ jobs });
});

router.post('/', authenticate, authorizeRoles('recruiter', 'admin'), async (req, res) => {
  const { title, company, packageLpa, minCgpa, allowedBranches, maxBacklogs } = req.body || {};
  if (!title || !company || packageLpa == null || minCgpa == null || !allowedBranches) {
    return res.status(400).json({ error: 'Missing required job fields' });
  }

  const job = await jobRepo.createJob({
    title,
    company,
    packageLpa: Number(packageLpa),
    minCgpa: Number(minCgpa),
    allowedBranches,
    maxBacklogs: Number(maxBacklogs || 0),
    createdBy: req.user.userId
  });

  return res.status(201).json({ job });
});

module.exports = router;
