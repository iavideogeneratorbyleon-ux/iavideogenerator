const assert = require('node:assert/strict');
const { after, before, beforeEach, test } = require('node:test');
const { randomBytes } = require('node:crypto');
const { spawn } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { mkdtemp, rm } = require('node:fs/promises');
const { createServer: createProbe } = require('node:net');
const { createServer } = require('node:http');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.AUTH_ALLOWED_ORIGINS = 'http://localhost:5173';
process.env.AUTH_SESSION_SECRET = randomBytes(32).toString('hex');
require('dotenv').config = () => ({});

const User = require('../models/User');
const Video = require('../models/Video');
const { getSession } = require('../middleware/session');

function stubService(name, exports) {
  const filename = require.resolve(`../services/${name}`);
  require.cache[filename] = { id: filename, filename, loaded: true, exports };
}

let calls = [];
let engine = async (payload) => ({ videoUrl: `/videos/${payload.jobId}.mp4`, settings: payload.userInputs });
const fakePipeline = {
  preparePipeline: null,
  runCompletePipeline: async ({ rawInput }) => {
    calls.push(rawInput);
    return engine(rawInput);
  }
};
for (const name of ['llmService', 'audioService', 'visualService', 'renderService', 'musicService']) {
  stubService(name, { MUSIC_CATALOG: [] });
}
const pipeline = require('../services/pipelineService');
fakePipeline.preparePipeline = pipeline.preparePipeline;
fakePipeline.resolveParametersSafe = pipeline.resolveParametersSafe;
stubService('pipelineService', fakePipeline);
const app = require('../server');

const origin = 'http://localhost:5173';
let root;
let mongo;
let api;
let owner;
let other;
let url;

async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}

before(async () => {
  root = await mkdtemp(join(tmpdir(), 'cempai-credit-'));
  const probe = createProbe();
  const port = await listen(probe);
  await new Promise((resolve) => probe.close(resolve));
  const uri = `mongodb://127.0.0.1:${port}`;
  mongo = spawn('mongod', ['--dbpath', root, '--bind_ip', '127.0.0.1', '--port', String(port),
    '--replSet', 'cempai-test', '--logpath', join(root, 'mongod.log')], { stdio: 'ignore' });
  let startupError;
  mongo.on('error', (error) => { startupError = error; });
  for (let attempt = 0; ; attempt += 1) {
    if (startupError || mongo.exitCode !== null) throw startupError || new Error('mongod exited during startup');
    const client = new mongoose.mongo.MongoClient(uri + '/?directConnection=true', {
      serverSelectionTimeoutMS: 500
    });
    try {
      await client.connect();
      await client.db('admin').command({ replSetInitiate: {
        _id: 'cempai-test', members: [{ _id: 0, host: `127.0.0.1:${port}` }]
      } });
      break;
    } catch (error) {
      if (attempt >= 25) throw error;
      await delay(100);
    } finally {
      await client.close();
    }
  }
  await mongoose.connect(uri + '/cempai_test?replicaSet=cempai-test', { serverSelectionTimeoutMS: 15000 });
  await Promise.all([User.init(), Video.init()]);
  api = createServer(app);
  url = `http://127.0.0.1:${await listen(api)}`;
});

after(async () => {
  if (api) await new Promise((resolve) => {
    api.close(resolve);
    api.closeAllConnections();
  });
  await mongoose.disconnect();
  if (mongo?.pid && mongo.exitCode === null) {
    const exited = once(mongo, 'exit');
    mongo.kill();
    await exited;
  }
  if (root) await rm(root, { recursive: true, force: true });
});

beforeEach(async () => {
  await Promise.all([User.deleteMany(), Video.deleteMany()]);
  calls = [];
  engine = async (payload) => ({ videoUrl: `/videos/${payload.jobId}.mp4`, settings: payload.userInputs });
  [owner, other] = await User.create([
    { email: 'owner@example.test', name: 'Owner', password: 'fixture' },
    { email: 'other@example.test', name: 'Other', password: 'fixture' }
  ]);
});

function cookie(account) {
  let value;
  getSession().issue({ set() {}, cookie: (name, data) => { value = `${name}=${data}`; } }, account);
  return value;
}

function post(path, body, account) {
  return fetch(url + path, {
    method: 'POST',
    signal: AbortSignal.timeout(6000),
    headers: { Origin: origin, 'Content-Type': 'application/json', ...(account ? { Cookie: cookie(account) } : {}) },
    body: JSON.stringify(body)
  });
}

function generate(name, account = owner, fields = {}) {
  return post('/api/pipeline/generate-video-project', {
    jobId: `job_${name}`, userInputs: { rawContent: 'fixture idea' }, ...fields
  }, account);
}

async function credits(account = owner) {
  return (await User.findById(account._id)).credits;
}

test('CREDIT-01/02/03/04: session and server terms, insufficient balance, one successful settlement', async () => {
  assert.equal((await generate('anon', null)).status, 401);
  const invalid = await generate('missing-input', owner, { userInputs: {} });
  assert.equal(invalid.status, 400, await invalid.text());
  assert.equal(await credits(), 50);
  await User.updateOne({ _id: owner.id }, { credits: 20 });
  const denied = await generate('insufficient');
  assert.equal(denied.status, 403, await denied.text());
  assert.equal(calls.length, 0);
  await User.updateOne({ _id: owner.id }, { credits: 50 });
  const response = await generate('ok', owner, { userId: other.id, plan: 'unlimited', cost: 0 });
  const result = await response.json();
  assert.equal(response.status, 200, JSON.stringify(result));
  assert.equal(result.creditsRemaining, 20);
  assert.equal(calls[0].userId, owner.id);
  assert.equal(calls[0].meta.userPlan, 'free_trial');
  const record = await Video.findOne({ jobId: 'job_ok' });
  assert.equal(record.creditReservation.amount, 30);
  assert.ok(record.creditReservation.settledAt);
});

test('CREDIT-05/06/09/12: same ID, changed settings, another owner, compatibility save', async () => {
  const overlapping = await Promise.all([generate('same'), generate('same')]);
  assert.ok(overlapping.some(({ status }) => status === 200));
  assert.ok(overlapping.every(({ status }) => [200, 409].includes(status)));
  assert.equal((await generate('same')).status, 200);
  assert.equal((await generate('same', owner, { userInputs: { rawContent: 'changed' } })).status, 409);
  assert.equal((await generate('same', other)).status, 404);
  assert.equal((await post('/api/videos/save', { jobId: 'job_same' }, other)).status, 404);
  assert.equal((await post('/api/videos/save', { jobId: 'job_same' }, owner)).status, 201);
  assert.equal(await credits(), 20);
  assert.equal(calls.length, 1);
});

test('CREDIT-07/16: jobs racing for the same balance cannot overspend', async () => {
  const results = await Promise.all([generate('first'), generate('second')]);
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 403]);
  assert.equal(calls.length, 1);
  assert.equal(await credits(), 20);
  assert.equal(await Video.countDocuments(), 1);
});

test('CREDIT-08: provider uncertainty is retained and a staged result can finalize without a second provider call', async () => {
  engine = async () => { throw new Error('fixture provider failure'); };
  assert.equal((await generate('uncertain')).status, 503);
  assert.equal((await generate('uncertain')).status, 409);
  assert.equal((await Video.findOne({ jobId: 'job_uncertain' })).status, 'generation_uncertain');
  assert.equal(await credits(), 20);
  await User.updateOne({ _id: owner.id }, { credits: 50 });
  engine = async () => ({ videoUrl: '/videos/fixture.mp4' });
  const update = Video.findOneAndUpdate;
  Video.findOneAndUpdate = async () => { throw new Error('fixture settlement failure'); };
  try {
    assert.equal((await generate('staged')).status, 503);
    assert.equal((await Video.findOne({ jobId: 'job_staged' })).status, 'result_ready');
  } finally {
    Video.findOneAndUpdate = update;
  }
  assert.equal((await generate('staged')).status, 200);
  assert.equal(calls.length, 2);
  assert.equal(await credits(), 20);
});

test('CREDIT-08/16: a failed reservation write rolls back the debit and does not invoke a provider', async () => {
  const create = Video.create;
  Video.create = async () => { throw new Error('fixture reservation insertion failure'); };
  try {
    assert.equal((await generate('rollback')).status, 503);
  } finally {
    Video.create = create;
  }
  assert.equal(calls.length, 0);
  assert.equal(await credits(), 50);
  assert.equal(await Video.countDocuments(), 0);
});

test('CREDIT-10/11: standalone debit is disabled and Unlimited reserves zero', async () => {
  for (const amount of [-1, 0, null, 'Infinity', 1]) {
    assert.equal((await post('/api/auth/deduct-credit', { amount }, owner)).status, 400);
  }
  assert.equal((await post('/api/auth/deduct-credit', { amount: 30 }, owner)).status, 409);
  assert.equal((await post('/api/audio/generate-audio', {}, owner)).status, 409);
  await User.updateOne({ _id: owner.id }, { plan: 'unlimited', credits: 0 });
  assert.equal((await generate('unlimited')).status, 200);
  assert.equal(await credits(), 0);
  assert.equal((await Video.findOne({ jobId: 'job_unlimited' })).creditReservation.amount, 0);
});

test('alternate Studio Lite entry uses the same reservation and free dry run', async () => {
  const path = '/api/studio-lite/generate-video';
  const body = { jobId: 'job_alternate', userInputs: { rawContent: 'fixture idea' } };
  const dry = await post(path, { ...body, dryRun: true }, owner);
  assert.equal(dry.status, 200, await dry.text());
  assert.equal(calls.length, 0);
  assert.equal(await Video.countDocuments(), 0);
  const generated = await post(path, body, owner);
  assert.equal(generated.status, 200, await generated.text());
  assert.equal(await credits(), 20);
  assert.equal((await post(path, body, owner)).status, 200);
  assert.equal(calls.length, 1);
});

test('CREDIT-15: economic error codes exist in both dictionaries', () => {
  const service = readFileSync(join(__dirname, '../services/generationCredits.js'), 'utf8');
  const codes = [...service.matchAll(/'([A-Z]+(?:_[A-Z]+)+)'/g)].map((match) => match[1]);
  codes.push('GENERATION_INPUT_REQUIRED', 'PLAN_POLICY_VIOLATION', 'INVALID_DEBIT_AMOUNT');
  for (const lang of ['en', 'es']) {
    const dictionary = readFileSync(join(__dirname, '../../client/src/i18n', lang + '.ts'), 'utf8')
      .split('TranslationDictionary = {')[1];
    for (const code of codes) assert.match(dictionary, new RegExp(`^    ${code}: '.+'`, 'm'), lang);
  }
});
