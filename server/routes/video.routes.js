// server/routes/video.routes.js
const express = require('express');
const router = express.Router();
const Video = require('../models/Video');
// Compatibility acknowledgement for clients that still save a completed generation.
router.post('/save', async (req, res) => {
  const jobId = typeof req.body?.jobId === 'string' ? req.body.jobId.trim() : '';
  const video = jobId && await Video.findOne({
    jobId,
    userId: req.account._id,
    status: { $nin: ['generating', 'result_ready', 'generation_uncertain'] }
  });
  if (!video) return res.status(404).json({ code: 'VIDEO_NOT_FOUND' });
  return res.status(201).json({
    success: true,
    video,
    remainingCredits: req.identity.credits
  });
});

router.get('/:email', async (req, res) => {
  try {
    const email = req.identity.email;
    if (String(req.params.email).trim().toLowerCase() !== email.toLowerCase()) {
      return res.status(404).json({ code: 'VIDEO_NOT_FOUND' });
    }
    const videos = await Video.find({ $or: [
      { userId: req.account._id },
      { userId: null, email }
    ], status: { $nin: ['generating', 'result_ready', 'generation_uncertain'] } }).sort({ createdAt: -1 });
    const dbUser = req.identity;

    return res.status(200).json({
      success: true,
      videos,
      ...(typeof dbUser?.credits === 'number'
        ? { credits: dbUser.credits, remainingCredits: dbUser.credits }
        : {})
    });
  } catch (error) {
    console.error('Error al obtener videos:', error);
    return res.status(500).json({ error: 'Error al obtener los videos' });
  }
});

module.exports = router;
