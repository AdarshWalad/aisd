const express = require('express');
const { authenticate } = require('../middleware/auth.middleware');
const { calculateEligibility } = require('../services/eligibility.service');

const router = express.Router();

router.get('/:jobId', authenticate, async (req, res) => {
  if (req.user.role !== 'student' || !req.user.studentId) {
    return res.status(403).json({ error: 'Student session required; use /:studentId/:jobId as recruiter/admin' });
  }

  const jobId = Number(req.params.jobId);
  if (Number.isNaN(jobId)) {
    return res.status(400).json({ error: 'Invalid jobId' });
  }

  const eligibility = await calculateEligibility(req.user.studentId, jobId);
  if (!eligibility) {
    return res.status(404).json({ error: 'Student or job not found' });
  }

  return res.json(eligibility);
});

router.get('/:studentId/:jobId', authenticate, async (req, res) => {
  const studentId = Number(req.params.studentId);
  const jobId = Number(req.params.jobId);

  if (Number.isNaN(studentId) || Number.isNaN(jobId)) {
    return res.status(400).json({ error: 'Invalid studentId or jobId' });
  }

  if (req.user.role === 'student' && req.user.studentId !== studentId) {
    return res.status(403).json({ error: 'Forbidden: cannot view another student eligibility' });
  }

  const eligibility = await calculateEligibility(studentId, jobId);
  if (!eligibility) {
    return res.status(404).json({ error: 'Student or job not found' });
  }

  return res.json(eligibility);
});

module.exports = router;
