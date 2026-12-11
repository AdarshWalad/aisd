const path = require('path');
const express = require('express');
const { getDb } = require('./config/db');
const authRoutes = require('./routes/auth.routes');
const jobRoutes = require('./routes/job.routes');
const eligibilityRoutes = require('./routes/eligibility.routes');
const studentRoutes = require('./routes/student.routes');
const offerRoutes = require('./routes/offer.routes');

function createApp() {
  getDb();
  const app = express();

  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', service: 'talenthub' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/jobs', jobRoutes);
  app.use('/api/eligibility', eligibilityRoutes);
  app.use('/api/students', studentRoutes);
  app.use('/api/offers', offerRoutes);

  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

module.exports = { createApp };
