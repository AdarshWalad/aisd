const studentRepo = require('../repositories/student.repository');
const jobRepo = require('../repositories/job.repository');

async function calculateEligibility(studentId, jobId) {
  const student = await studentRepo.findById(studentId);
  if (!student) {
    return null;
  }

  const job = await jobRepo.findJobById(jobId);
  if (!job) {
    return null;
  }

  const allowedBranches = job.allowed_branches
    .split(',')
    .map((b) => b.trim().toUpperCase())
    .filter(Boolean);

  const reasons = [];
  if (student.cgpa < job.min_cgpa) {
    reasons.push(`CGPA ${student.cgpa} is below minimum required ${job.min_cgpa}`);
  }
  if (!allowedBranches.includes(student.branch.toUpperCase())) {
    reasons.push(`Branch ${student.branch} is not in allowed branches (${allowedBranches.join(', ')})`);
  }
  if (student.active_backlogs > job.max_backlogs) {
    reasons.push(`Active backlogs (${student.active_backlogs}) exceed maximum allowed (${job.max_backlogs})`);
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    job: {
      id: job.id,
      title: job.title,
      company: job.company,
      min_cgpa: job.min_cgpa,
      allowed_branches: allowedBranches,
      max_backlogs: job.max_backlogs
    },
    student: {
      id: student.id,
      usn: student.usn,
      name: student.name,
      branch: student.branch,
      cgpa: student.cgpa,
      active_backlogs: student.active_backlogs
    }
  };
}

module.exports = {
  calculateEligibility
};
