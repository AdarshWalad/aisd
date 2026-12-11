const express = require('express');
const { authenticate, authorizeRoles } = require('../middleware/auth.middleware');
const studentRepo = require('../repositories/student.repository');

const router = express.Router();

router.get('/search', authenticate, authorizeRoles('recruiter', 'admin'), async (req, res) => {
  const branch = req.query.branch;
  if (!branch) {
    const students = await studentRepo.listAll();
    return res.json({ students });
  }

  const students = await studentRepo.findByBranch(String(branch));
  return res.json({ students });
});

module.exports = router;
