const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { after, before, test } = require('node:test');
const bcrypt = require('bcryptjs');
const { readFileSync } = require('node:fs');
const { OAuth2Client } = require('google-auth-library');

process.env.AUTH_SESSION_SECRET = randomBytes(32).toString('hex');
process.env.GOOGLE_CLIENT_ID = 'fixture-client';
process.env.AUTH_ALLOWED_ORIGINS = 'http://localhost:5173';
process.env.NODE_ENV = 'test';
delete process.env.AUTH_SESSION_SAME_SITE;
delete process.env.AUTH_SESSION_TTL_SECONDS;

const User = require('../models/User');
const Video = require('../models/Video');
const fixture = {
  _id: '123456789012345678901234',
  email: 'fixture@example.test',
  name: 'Fixture',
  credits: 50,
  plan: 'lite',
  password: bcrypt.hashSync('fixture-password', 4)
};
User.findOne = async ({ email }) => email === fixture.email ? fixture : null;
User.findById = async (id) => id === fixture._id ? fixture : null;
Video.exists = async ({ jobId, userId }) => jobId === 'own-job' && userId === fixture._id;
OAuth2Client.prototype.verifyIdToken = async () => ({
  getPayload: () => ({ email: fixture.email, email_verified: true, sub: 'fixture-google-sub' })
});

let engineCalls = 0;
const enginePath = require.resolve('../services/pipelineService');
require.cache[enginePath] = {
  id: enginePath, filename: enginePath, loaded: true,
  exports: {
    preparePipeline: (payload) => payload,
    runCompletePipeline: async (payload) => {
      engineCalls += 1;
      return { videoUrl: "/videos/fixture.mp4", fixturePayload: payload };
    }
  }
};

const { createSession } = require('../middleware/session');
const unexpectedProvider = () => {
  engineCalls += 1;
  throw new Error('A provider was called unexpectedly');
};
for (const [name, exports] of Object.entries({
  llmService: { generateStructuredScript: unexpectedProvider },
  audioService: { generateAllScenesAudio: unexpectedProvider },
  visualService: { generateAllScenesVisuals: unexpectedProvider },
  renderService: { renderFinalVideo: unexpectedProvider },
  musicService: { applyBackgroundMusic: unexpectedProvider, MUSIC_CATALOG: [] }
})) {
  const filename = require.resolve(`../services/${name}`);
  require.cache[filename] = { id: filename, filename, loaded: true, exports };
}
require('dotenv').config = () => ({});
// Paid lifecycle is verified separately against a replica set. These fixtures exercise HTTP auth.
const jobs = new Map();
Video.listIndexes = async () => [{ key: { jobId: 1 }, unique: true }];
Video.findOne = (query) => {
  const read = async () => {
    const job = jobs.get(query.jobId);
    return job && (!query.userId || query.userId === job.userId) ? job : null;
  };
  return Object.assign(read(), { session: read });
};
Video.create = async ([job]) => jobs.set(job.jobId, job);
Video.updateOne = async (query, update) => {
  const job = jobs.get(query.jobId);
  if (!job || job.status !== query.status) return { matchedCount: 0 };
  Object.assign(job, update.$set);
  return { matchedCount: 1 };
};
Video.findOneAndUpdate = async (query, update) => {
  const job = jobs.get(query.jobId);
  if (!job || job.status !== query.status) return null;
  return Object.assign(job, update.$set);
};
User.findOneAndUpdate = async () => fixture;
require('mongoose').connection.transaction = async (callback) => callback({});
const app = require('../server');
const origin = 'http://localhost:5173';

let server;
let url;
before(async () => {
  await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', (error) => error ? reject(error) : resolve());
  });
  url = `http://127.0.0.1:${server.address().port}`;
});
after(() => server?.close());

function request(path, { body, cookie, requestOrigin = origin } = {}) {
  return fetch(url + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      Origin: requestOrigin,
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}

function login(password = 'fixture-password') {
  return request('/api/auth/login', { body: { email: fixture.email, password } });
}

function cookieOf(response) {
  return response.headers.get('set-cookie').split(';')[0];
}

test('AUTH-01 and AUTH-02: email and simulated Google login issue the same verified account contract', async () => {
  for (const response of [await login(), await request('/api/auth/google', { body: { credential: 'fixture' } })]) {
    assert.equal(response.status, 200);
    const verified = await request('/api/auth/session', { cookie: cookieOf(response) });
    assert.equal(verified.status, 200);
    assert.equal((await verified.json()).user.plan, 'pay_per_video');
  }
});

test('AUTH-03: invalid password does not issue a cookie', async () => {
  const response = await login('incorrect');
  assert.equal(response.status, 400);
  assert.equal(response.headers.get('set-cookie'), null);
});

test('AUTH-04: missing, modified and expired sessions fail', async () => {
  const cookie = cookieOf(await login());
  assert.equal((await request('/api/auth/session')).status, 401);
  assert.equal((await request('/api/auth/session', { cookie: cookie + 'x' })).status, 401);
  const { AUTH_SESSION } = require('../config/globals');
  const expired = createSession(AUTH_SESSION, process.env.AUTH_SESSION_SECRET, User, () => 0);
  let expiredCookie;
  expired.issue({ set() {}, cookie(name, value) { expiredCookie = `${name}=${value}`; } }, fixture);
  assert.equal((await request('/api/auth/session', { cookie: expiredCookie })).status, 401);
});

test('AUTH-05 and AUTH-12: session determines pipeline identity and unauthenticated calls never invoke Engine', async () => {
  const path = '/api/pipeline/generate-video-project';
  const body = { jobId: 'job_session-test', userId: 'other-user', plan: 'unlimited', meta: { userPlan: 'unlimited' } };
  for (const endpoint of [path, '/api/studio-lite/generate-video', '/api/llm/generate-script',
    '/api/audio/generate-audio', '/api/visual/generate-images', '/api/render/video-generator',
    '/api/music/add-music']) {
    assert.equal((await request(endpoint, { body })).status, 401, endpoint);
  }
  assert.equal((await request('/api/studio-lite/catalog')).status, 200);
  assert.equal((await request('/api/music/catalog')).status, 200);
  assert.equal(engineCalls, 0);
  const response = await request(path, { body, cookie: cookieOf(await login()) });
  assert.equal(response.status, 200);
  const { payload: { fixturePayload: payload } } = await response.json();
  assert.equal(payload.userId, fixture._id);
  assert.equal(payload.meta.userPlan, 'pay_per_video');
});

test('AUTH-06: another account’s gallery or job is unavailable', async () => {
  const cookie = cookieOf(await login());
  assert.equal((await request('/api/videos/other@example.test', { cookie })).status, 404);
  assert.equal((await request('/api/videos/save', {
    cookie, body: { jobId: 'other-job', userId: 'other-user' }
  })).status, 404);
  Video.exists = async ({ videoUrl, userId }) =>
    videoUrl === '/videos/own.mp4' && userId === fixture._id;
  assert.equal((await request('/videos/other.mp4', { cookie })).status, 404);
  assert.equal(fixture.credits, 50);
});

test('AUTH-07 and AUTH-08: clearing cookie, restrictive CORS, CSRF and production cookie flags', async () => {
  const loginResponse = await login();
  assert.equal(loginResponse.headers.get('access-control-allow-origin'), origin);
  assert.equal(loginResponse.headers.get('access-control-allow-credentials'), 'true');
  const cookie = cookieOf(loginResponse);
  const forbidden = await request('/api/auth/logout', { body: {}, cookie, requestOrigin: 'https://other.example' });
  assert.equal(forbidden.status, 403);
  assert.equal(forbidden.headers.get('access-control-allow-origin'), null);
  const logout = await request('/api/auth/logout', { body: {}, cookie });
  assert.equal(logout.status, 204);
  assert.match(logout.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/);
  const { AUTH_SESSION } = require('../config/globals');
  const production = createSession({
    ...AUTH_SESSION, secure: true, sameSite: 'none', allowedOrigins: ['https://fixture.example']
  }, process.env.AUTH_SESSION_SECRET, User);
  let options;
  production.issue({ set() {}, cookie(_name, _value, config) { options = config; } }, fixture);
  assert.equal(options.secure, true);
  assert.equal(options.httpOnly, true);
  assert.equal(options.sameSite, 'none');
  assert.equal(options.path, '/');
  assert.equal(options.domain, undefined);
});

test('AUTH-10: session error codes are in both dictionaries', () => {
  const codes = ['SESSION_REQUIRED', 'ORIGIN_NOT_ALLOWED', 'INVALID_CREDENTIALS',
    'AUTH_UNAVAILABLE', 'VIDEO_NOT_FOUND', 'ACCESS_DENIED', 'INVALID_DEBIT_AMOUNT', 'LOGOUT_FAILED'];
  for (const lang of ['en', 'es']) {
    const dictionary = readFileSync(new URL(`../../client/src/i18n/${lang}.ts`, `file://${__filename}`), 'utf8');
    for (const code of codes) assert.match(dictionary, new RegExp(`^ {4}${code}: '.+'`, 'm'), lang);
  }
});
