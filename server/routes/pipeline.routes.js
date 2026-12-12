// server/routes/pipeline.routes.js
const express = require('express');
const router = express.Router();
const { resolveJobId, generateWithCredits, sendGenerationError } = require('../services/generationCredits');
const { getJobUsage, buildApiUsageBreakdown } = require('../services/usageCostService');

router.post('/generate-video-project', async (req, res) => {
  const body = req.body || {};
  let jobId;

  try {
    jobId = resolveJobId(body);
    const masterPayload = {
      ...body,
      jobId,
      userId: req.identity.id,
      plan: req.identity.plan,
      userPlan: req.identity.plan,
      email: req.identity.email,
      adminOverrides: {},
      resolvedParams: undefined,
      product: body.product || body.meta?.product || 'studio_lite',
      presetVariant:
        (body.product || body.meta?.product || 'studio_lite') === 'studio_lite'
          ? null
          : body.presetVariant ?? null,
      meta: {
        ...(body.meta || {}),
        userId: req.identity.id,
        email: req.identity.email,
        userPlan: req.identity.plan,
        jobId,
        product: body.product || body.meta?.product || 'studio_lite',
        presetVariant:
          (body.product || body.meta?.product || 'studio_lite') === 'studio_lite'
            ? null
            : body.meta?.presetVariant ?? body.presetVariant ?? null
      }
    };    

    const { result, creditsRemaining } = await generateWithCredits(req, masterPayload, 'pipeline');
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
      creditsRemaining,
      usageSummary,
      usageCostByApi,
      payload: result
    });
  } catch (error) {
    return sendGenerationError(res, error, jobId);
  }
});

module.exports = router;
