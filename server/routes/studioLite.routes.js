// server/routes/studioLite.js
const express = require('express');
const crypto = require('crypto');
const router = express.Router();

const { resolvePresetKey } = require('../config/globals');
const { resolvePipelineParameters } = require('../config/params/pipelineRegistry');
const { runCompletePipeline } = require('../services/pipelineService');
const { getJobUsage, buildApiUsageBreakdown } = require('../services/usageCostService');
const { resolveUserInputMode } = require('../utils/sharedHelpers');

router.post('/generate-video', async (req, res) => {
  const body = req.body || {};
  console.log(body.voiceConfig)
  const jobId =
    body.meta?.jobId ||
    body.jobId ||
    `job_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

  try {
    const resolvedPreset = resolvePresetKey(
      body.userInputs?.preset ??
        body.settings?.preset ??
        body.videoConfig?.preset ??
        body.preset ??
        body.meta?.preset
    );

    const resolvedPresetVariant =
      body.userInputs?.presetVariant ??
      body.settings?.presetVariant ??
      body.videoConfig?.presetVariant ??
      body.presetVariant ??
      body.meta?.presetVariant ??
      null;

    const resolvedVisualStyle =
      body.userInputs?.visualStyle ??
      body.settings?.visualStyle ??
      body.videoConfig?.visualStyle ??
      body.visualStyle ??
      body.meta?.visualStyle ??
      null;

    const resolvedMediaMode =
      body.userInputs?.mediaMode ??
      body.settings?.mediaMode ??
      body.videoConfig?.mediaMode ??
      body.mediaMode ??
      body.meta?.mediaMode ??
      null;


    const resolvedContentPurpose =
    body.userInputs?.contentPurpose ??
    body.contentPurpose ??
    body.settings?.narration?.contentPurpose ??
    null;

  const resolvedNarrationMode =
    body.userInputs?.narrationMode ??
    body.narrationMode ??
    body.videoConfig?.narrationMode ??
    body.meta?.narrationMode ??
    null;

  const resolvedOpeningMode =
    body.userInputs?.openingMode ??
    body.userInputs?.hookMode ??
    body.openingMode ??
    body.hookMode ??
    body.settings?.narration?.opening?.mode ??
    null;

  const resolvedClosingMode =
    body.userInputs?.closingMode ??
    body.userInputs?.ctaMode ??
    body.closingMode ??
    body.ctaMode ??
    body.settings?.narration?.closing?.mode ??
    null;

  const resolvedHookText =
    body.userInputs?.hook ??
    body.userInputs?.customNarrationHook ??
    body.userInputs?.introHookText ??
    body.hook ??
    body.customNarrationHook ??
    body.introHookText ??
    body.settings?.narration?.opening?.text ??
    '';

  const resolvedCtaText =
    body.userInputs?.cta ??
    body.userInputs?.customOutroCta ??
    body.userInputs?.outroText ??
    body.cta ??
    body.customOutroCta ??
    body.outroText ??
    body.settings?.narration?.closing?.text ??
    '';

  const userInputs = {
    ...(body.userInputs || {}),
    mode: resolveUserInputMode(body.userInputs?.mode ?? body.mode),
    rawContent:
      body.userInputs?.rawContent ??
      body.settings?.rawContent ??
      body.rawContent ??
      '',
    tone:
      body.userInputs?.tone ||
      body.settings?.tone ||
      body.voiceConfig?.tone ||
      body.voice?.tone ||
      body.tone ||
      'storytelling',
    ...(resolvedContentPurpose ? { contentPurpose: resolvedContentPurpose } : {}),
    ...(resolvedNarrationMode ? { narrationMode: resolvedNarrationMode } : {}),
    ...(resolvedOpeningMode
      ? { openingMode: resolvedOpeningMode, hookMode: resolvedOpeningMode }
      : {}),
    ...(resolvedClosingMode
      ? { closingMode: resolvedClosingMode, ctaMode: resolvedClosingMode }
      : {}),
    hook: resolvedHookText,
    cta: resolvedCtaText,
    aspectRatio:
      body.userInputs?.aspectRatio ||
      body.settings?.aspectRatio ||
      body.visualConfig?.aspectRatio ||
      body.visual?.aspectRatio ||
      body.video?.aspectRatio ||
      body.aspectRatio ||
      '9:16',
    preset: resolvedPreset,
    ...(resolvedPresetVariant ? { presetVariant: resolvedPresetVariant } : {}),
    ...(resolvedVisualStyle ? { visualStyle: resolvedVisualStyle } : {}),
    ...(resolvedMediaMode ? { mediaMode: resolvedMediaMode } : {}),
    voiceId:
      body.userInputs?.voiceId ||
      body.voiceConfig?.voiceId ||
      body.voice?.voiceId ||
      process.env.ELEVENLABS_DEFAULT_VOICE_ID
  };

    const masterPayload = {
      ...body,
      product: 'studio_lite',
      userId: body.userId || body.meta?.userId || null,
      meta: {
        ...(body.meta || {}),
        jobId,
        product: 'studio_lite',
        userPlan:
          body.meta?.userPlan ||
          body.userPlan ||
          body.llmDirective?.planApplied ||
          'free_trial',
        language:
          body.meta?.language ||
          body.userInputs?.language ||
          body.settings?.language ||
          body.llmDirective?.language ||
          'es',
        preset: resolvedPreset,
        ...(resolvedPresetVariant ? { presetVariant: resolvedPresetVariant } : {}),
        ...(resolvedVisualStyle ? { visualStyle: resolvedVisualStyle } : {}),
        ...(resolvedMediaMode ? { mediaMode: resolvedMediaMode } : {}),
        targetDurationSeconds:
          body.meta?.targetDurationSeconds ??
          body.targetDurationSeconds ??
          body.durationSeconds
      },
      userInputs,
      videoConfig: {
        ...(body.videoConfig || {}),
        preset: resolvedPreset,
        ...(resolvedPresetVariant ? { presetVariant: resolvedPresetVariant } : {}),
        ...(resolvedVisualStyle ? { visualStyle: resolvedVisualStyle } : {}),
        ...(resolvedMediaMode ? { mediaMode: resolvedMediaMode } : {}),
        resolution:
          body.videoConfig?.resolution ||
          body.settings?.resolution ||
          body.video?.resolution,
        subtitles: {
          ...(typeof body.videoConfig?.subtitles === 'object'
            ? body.videoConfig.subtitles
            : {}),
          enabled:
            typeof body.videoConfig?.subtitles?.enabled === 'boolean'
              ? body.videoConfig.subtitles.enabled
              : typeof body.videoConfig?.subtitles === 'boolean'
                ? body.videoConfig.subtitles
                : typeof body.video?.subtitles?.enabled === 'boolean'
                  ? body.video.subtitles.enabled
                  : true
        }
      },
      visualConfig: {
        ...(body.visualConfig || {}),
        aspectRatio: userInputs.aspectRatio,
        ...(resolvedVisualStyle ? { visualStyle: resolvedVisualStyle } : {}),
        ...(resolvedMediaMode ? { mediaMode: resolvedMediaMode } : {})
      },
      voiceConfig: {
        ...(body.voiceConfig || {}),
        voiceId: userInputs.voiceId
      }
    };

    // Modo rápido de inspección de parámetros sin disparar generación de medios ni render
    if (body.dryRun === true) {
      const resolvedParams = resolvePipelineParameters(masterPayload);
      return res.status(200).json({
        success: true,
        dryRun: true,
        jobId,
        product: 'studio_lite',
        resolvedParams
      });
    }

    const result = await runCompletePipeline(masterPayload);
    const usageSummary =
      result?.metrics?.usage ||
      getJobUsage(jobId) ||
      result?.usage ||
      null;
    const usageCostByApi =
      result?.costs?.breakdownByApi ||
      result?.usageCostByApi ||
      (usageSummary ? buildApiUsageBreakdown(usageSummary) : null);

    const musicAsset = result?.assets?.music || result?.music || {};
    const finalVideoFileName =
      result?.output?.fileName ||
      result?.video?.fileName ||
      `${jobId}_final_with_music.mp4`;
    const finalVideoUrl =
      result?.output?.videoUrl ||
      result?.videoUrl ||
      result?.video?.videoUrl ||
      `/videos/${finalVideoFileName}`;

    return res.status(200).json({
      success: true,
      jobId,
      product: 'studio_lite',
      videoFileName: finalVideoFileName,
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
    console.error(`❌ Error en /api/studio-lite/generate-video (${jobId}):`, error);
    return res.status(500).json({
      success: false,
      jobId,
      error: error.message || 'Error al generar el video en studioLite.'
    });
  }
});

module.exports = router;
