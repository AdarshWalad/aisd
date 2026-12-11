const fs = require('fs');
const path = require('path');
const express = require('express');
const { authenticate } = require('../middleware/auth.middleware');
const offerRepo = require('../repositories/offer.repository');

const router = express.Router();
function getOffersDir() {
  return process.env.OFFERS_DIR
    ? path.resolve(process.env.OFFERS_DIR)
    : path.resolve(__dirname, '..', '..', 'offers');
}
const SAFE_FILENAME_RE = /^offer-[0-9a-f-]{36}\.txt$/i;

router.get('/', authenticate, async (req, res) => {
  if (req.user.role === 'student') {
    const offers = await offerRepo.listOffersByStudent(req.user.studentId);
    return res.json({ offers });
  }
  const offers = await offerRepo.listAllOffers();
  return res.json({ offers });
});

router.get('/:filename/download', authenticate, async (req, res) => {
  const filename = req.params.filename;
  if (!SAFE_FILENAME_RE.test(filename)) {
    return res.status(400).json({ error: 'Invalid offer filename' });
  }

  const offer = await offerRepo.findOfferByFilename(filename);
  if (!offer) {
    return res.status(404).json({ error: 'Offer letter not found' });
  }

  if (req.user.role === 'student' && offer.student_id !== req.user.studentId) {
    return res.status(403).json({ error: 'Forbidden: cannot download another student offer letter' });
  }

  const offersDir = getOffersDir();
  const availableFiles = fs.existsSync(offersDir) ? fs.readdirSync(offersDir) : [];
  const verifiedFile = availableFiles.find((entry) => entry === offer.filename);
  if (!verifiedFile) {
    return res.status(404).json({ error: 'Offer letter file missing' });
  }

  const resolvedPath = path.resolve(offersDir, verifiedFile);
  return res.download(resolvedPath, verifiedFile);
});

module.exports = router;
