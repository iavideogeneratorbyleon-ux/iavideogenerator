const { createHash } = require('node:crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const Video = require('../models/Video');
const { CREDIT_CONFIG } = require('../config/globals');
const { preparePipeline, runCompletePipeline } = require('./pipelineService');

function reject(statusCode, code, extra = {}) {
  return Object.assign(new Error(code), { statusCode, code, ...extra });
}

function resolveJobId(body) {
  const { jobId, meta } = body;
  const id = jobId ?? meta?.jobId;
  if (typeof id !== 'string' || !/^job_[a-zA-Z0-9-]{1,80}$/.test(id) ||
      (meta?.jobId !== undefined && meta.jobId !== id)) {
    throw reject(400, 'INVALID_JOB_ID');
  }
  return id;
}

function ordered(value) {
  if (Array.isArray(value)) return value.map(ordered);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map((key) => [key, ordered(value[key])]));
}

function requestFingerprint(body, entryPoint) {
  const input = { ...body, meta: { ...body.meta } };
  for (const key of ['jobId', 'userId', 'email', 'plan', 'userPlan', 'credits',
    'creditsRemaining', 'cost', 'adminOverrides', 'resolvedParams']) {
    delete input[key];
    delete input.meta[key];
  }
  return createHash('sha256').update(JSON.stringify(ordered([entryPoint, input]))).digest('hex');
}

let indexVerified;
async function verifyUniqueIndex() {
  if (indexVerified) return;
  const indexes = await Video.listIndexes();
  if (!indexes.some((index) => index.unique && index.key.jobId === 1 &&
      Object.keys(index.key).length === 1 && !index.partialFilterExpression)) {
    throw reject(503, 'CREDIT_STORAGE_UNAVAILABLE');
  }
  indexVerified = true;
}

function transaction(callback) {
  return mongoose.connection.transaction(callback, {
    readPreference: 'primary', readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }
  });
}

async function reserve({ identity, originalPlan, jobId, fingerprint, product }) {
  await verifyUniqueIndex();
  const policy = CREDIT_CONFIG.byPlan[identity.plan];
  const amount = policy.unlimitedCredits ? 0 : policy.videoCreditCost;
  const required = policy.unlimitedCredits ? 0 : Math.max(amount, policy.minCreditsToGenerate);

  return transaction(async (session) => {
    const existing = await Video.findOne({ jobId }).session(session);
    if (existing) return { existing };

    const accountFilter = { _id: identity.id, plan: originalPlan };
    const account = amount > 0
      ? await User.findOneAndUpdate(
        { ...accountFilter, credits: { $gte: required } },
        { $inc: { credits: -amount } },
        { session, returnDocument: 'after' }
      )
      : await User.findOne(accountFilter).session(session);
    if (!account) {
      const current = await User.findById(identity.id).session(session);
      if (!current || current.plan !== originalPlan) throw reject(409, 'ACCOUNT_PLAN_CHANGED');
      throw reject(403, 'INSUFFICIENT_GENERATION_CREDITS', {
        remainingCredits: current.credits, requiredCredits: required
      });
    }
    await Video.create([{
      jobId,
      userId: identity.id,
      email: identity.email,
      product,
      status: 'generating',
      creditReservation: { fingerprint, plan: identity.plan, amount, reservedAt: new Date() }
    }], { session });
    return {};
  });
}

function assertOwnerAndRequest(job, owner, fingerprint) {
  if (String(job.userId) !== owner.userId) throw reject(404, 'VIDEO_NOT_FOUND');
  if (!job.creditReservation || job.creditReservation.fingerprint !== fingerprint) {
    throw reject(409, 'JOB_PARAMETERS_CHANGED');
  }
}

async function complete(owner) {
  const result = await Video.findOneAndUpdate(
    { ...owner, status: 'result_ready' },
    { $set: { status: 'completed', 'creditReservation.settledAt': new Date() } },
    { returnDocument: 'after', writeConcern: { w: 'majority' } }
  ) || await Video.findOne({ ...owner, status: 'completed' });
  if (!result) throw reject(503, 'JOB_FINALIZATION_PENDING');
  const account = await User.findById(owner.userId);
  if (!account) throw reject(401, 'SESSION_REQUIRED');
  return { result, creditsRemaining: account.credits };
}

async function resume(job, owner, fingerprint) {
  assertOwnerAndRequest(job, owner, fingerprint);
  if (job.status === 'completed' || job.status === 'result_ready') return complete(owner);
  throw reject(409, job.status === 'generating' ? 'JOB_IN_PROGRESS' : 'JOB_REVIEW_REQUIRED');
}

async function generateWithCredits(req, masterPayload, entryPoint) {
  const jobId = masterPayload.meta.jobId;
  const owner = { jobId, userId: req.identity.id };
  const fingerprint = requestFingerprint(req.body, entryPoint);
  const knownJob = await Video.findOne({ jobId });
  if (knownJob) return resume(knownJob, owner, fingerprint);

  const prepared = preparePipeline(masterPayload);
  let reservation;
  try {
    reservation = await reserve({
      identity: req.identity, originalPlan: req.account.plan, jobId,
      fingerprint, product: masterPayload.product
    });
  } catch (error) {
    if (error.code === 11000) {
      const winner = await Video.findOne({ jobId });
      if (winner) return resume(winner, owner, fingerprint);
    }
    if (error.statusCode) throw error;
    throw reject(503, 'CREDIT_STORAGE_UNAVAILABLE');
  }
  if (reservation.existing) return resume(reservation.existing, owner, fingerprint);

  try {
    const output = await runCompletePipeline(prepared);
    const { status, creditReservation, _id, ...persistable } = output;
    if (!persistable.videoUrl) throw reject(503, 'JOB_REVIEW_REQUIRED');
    const staged = await Video.updateOne(
      { ...owner, status: 'generating' },
      { $set: { ...persistable, ...owner, email: req.identity.email, status: 'result_ready' } },
      { writeConcern: { w: 'majority' } }
    );
    if (staged.matchedCount !== 1) throw reject(503, 'JOB_REVIEW_REQUIRED');
  } catch (error) {
    if (error?.code === 'STUDIO_LITE_CUSTOM_SCRIPT_CHANGED') {
      console.error('[Generation] Custom Script validation failed', { jobId, code: error.code });
    }
    if (typeof error?.code === 'string' && error.code.startsWith('SUBTITLE_')) {
      console.error('[Generation] Subtitle validation failed', { jobId, code: error.code });
    }
    // A provider or the result write may have succeeded before the failure was observed.
    // Only transition jobs still generating, leaving a committed result available for replay.
    await Video.updateOne(
      { ...owner, status: 'generating' },
      { $set: { status: 'generation_uncertain' } },
      { writeConcern: { w: 'majority' } }
    ).catch(() => {});
    throw reject(503, 'JOB_REVIEW_REQUIRED');
  }

  try {
    return await complete(owner);
  } catch {
    throw reject(503, 'JOB_FINALIZATION_PENDING');
  }
}

function requireGenerationJob(_req, res) {
  return res.status(409).json({ code: 'GENERATION_JOB_REQUIRED' });
}

function sendGenerationError(res, error, jobId) {
  if (!error.statusCode) console.error('Generation request failed:', error.name);
  return res.status(error.statusCode || 503).json({
    success: false,
    jobId,
    code: error.statusCode ? error.code : 'CREDIT_STORAGE_UNAVAILABLE',
    ...(error.requiredCredits !== undefined ? {
      requiredCredits: error.requiredCredits,
      remainingCredits: error.remainingCredits,
      needsUpgrade: true
    } : {})
  });
}

module.exports = { resolveJobId, generateWithCredits, requireGenerationJob, sendGenerationError };
