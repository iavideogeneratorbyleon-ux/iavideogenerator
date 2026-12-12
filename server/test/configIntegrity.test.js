const assert = require('node:assert/strict');
const { test } = require('node:test');

test('one temporary public policy change reaches credits and the User default', () => {
  const source = require('../config/studioLitePlans.json');
  source.free_trial.credits.initialCredits = 57;
  const { CREDIT_CONFIG, PLAN_POLICIES, AI_MODELS, RETRY_DEFAULTS, SCENE_AUDIO_RETRY,
    RENDER_DEFAULTS, JOB_SETTINGS_DEFAULTS } = require('../config/globals');
  const User = require('../models/User');

  assert.equal(CREDIT_CONFIG.freeTrialInitialCredits, 57);
  assert.equal(new User().credits, 57);
  assert.equal(CREDIT_CONFIG.byPlan.free_trial.initialCredits, 57);
  assert.equal(PLAN_POLICIES.free_trial.maxDurationSeconds, 30);
  for (const plan of ['pay_per_video', 'pro', 'unlimited']) {
    assert.equal(PLAN_POLICIES[plan].maxDurationSeconds, 90);
    assert.strictEqual(PLAN_POLICIES[plan].allowedDurations, PLAN_POLICIES[plan].allowedDurationsSec);
  }
  assert.equal(AI_MODELS.image.provider, 'google-gemini');
  assert.equal(SCENE_AUDIO_RETRY.timeoutMs, RETRY_DEFAULTS.timeoutMs);
  assert.equal(JOB_SETTINGS_DEFAULTS.defaultFps, RENDER_DEFAULTS.defaultFps);
});
