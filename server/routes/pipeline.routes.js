// server/routes/pipeline.routes.js
const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const { runCompletePipeline } = require('../services/pipelineService');
const { getJobUsage, buildApiUsageBreakdown } = require('../services/usageCostService');

router.post('/generate-video-project', async (req, res) => {
  const body = req.body || {};
  const jobId =
    body.meta?.jobId ||
    body.jobId ||
    `job_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

  try {
    const masterPayload = {
      ...body,
      product: body.product || body.meta?.product || 'studio_lite',
      presetVariant:
        (body.product || body.meta?.product || 'studio_lite') === 'studio_lite'
          ? null
          : body.presetVariant ?? null,
      meta: {
        ...(body.meta || {}),
        jobId,
        product: body.product || body.meta?.product || 'studio_lite',
        presetVariant:
          (body.product || body.meta?.product || 'studio_lite') === 'studio_lite'
            ? null
            : body.meta?.presetVariant ?? body.presetVariant ?? null
      }
    };    

    const result = await runCompletePipeline(masterPayload);
    const usageSummary =
      result?.metrics?.usage ||
      getJobUsage(jobId) ||
      null;
    const usageCostByApi =
      result?.costs?.breakdownByApi ||
      (usageSummary ? buildApiUsageBreakdown(usageSummary) : null);

    const musicAsset = result?.assets?.music || result?.music || {};
    const finalVideoUrl =
      result?.output?.videoUrl ||
      result?.videoUrl ||
      result?.video?.videoUrl ||
      null;

    return res.status(200).json({
      success: true,
      jobId,
      message: 'Pipeline ejecutado de punta a punta y guardado en MongoDB',
      videoUrl: finalVideoUrl,
      musicApplied: Boolean(musicAsset.applied ?? result?.metrics?.musicApplied),
      trackKey: musicAsset.trackKey || null,
      duckingEnabled: Boolean(
        musicAsset.duckingEnabled ?? result?.settings?.music?.duckingEnabled
      ),
      resolvedParams: result?.resolvedParams || null,
      usageSummary,
      usageCostByApi,
      payload: result
    });
  } catch (error) {
    console.error(`❌ Error en el Pipeline Principal (${jobId}):`, error);
    return res.status(500).json({
      success: false,
      jobId,
      error: 'Error ejecutando el pipeline completo',
      details: error.message
    });
  }
});

module.exports = router;
