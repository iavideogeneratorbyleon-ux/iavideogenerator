const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test } = require('node:test');

test('Studio Lite dispatches only the final budgeted silent motion scenes', async (t) => {
  const images = [];
  const motionBatches = [];
  const imageFiles = [];
  t.mock.method(require('dotenv'), 'config', () => ({}));
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected network request'));
  t.mock.method(fs, 'writeFileSync', (file, buffer) => {
    assert.match(file, /\/public\/images\/job_p06_scene_\d+\.jpg$/);
    assert.equal(buffer.toString(), 'fixture');
    imageFiles.push(file);
  });
  const mkdirSync = fs.mkdirSync;
  t.mock.method(fs, 'mkdirSync', (dir, options) => {
    if (!/\/public\/(images|videos)$/.test(dir)) return mkdirSync(dir, options);
  });

  function stub(name, exports) {
    const id = require.resolve(name);
    require.cache[id] = { id, filename: id, loaded: true, exports };
  }

  stub('@google/genai', {
    GoogleGenAI: class {
      models = {
        generateContent: ({ contents }) => {
          images.push(contents.at(-1).text);
          return { candidates: [{ content: { parts: [{
            inlineData: { data: Buffer.from('fixture').toString('base64') }
          }] } }] };
        }
      };
    }
  });
  stub('../services/motionService', {
    generateMotionBatch: async (batch) => {
      motionBatches.push(batch);
      assert.equal(batch.includeNativeAudio, false);
      assert.equal(batch.nativeAudio, false);
      return {
        resultsBySceneNumber: Object.fromEntries(batch.scenes.map((scene) => {
          assert.equal(scene.includeNativeAudio, false);
          assert.equal(scene.nativeAudio, false);
          assert.match(scene.motionPrompt, /silent/i);
          return [scene.sceneNumber, { videoUrl: '/synthetic/silent.mp4' }];
        }))
      };
    }
  });
  stub('../services/videoClipService', {
    generateShortVideoClipsBatch: () => assert.fail('Unexpected Short Video Clips dispatch')
  });

  const { generateAllScenesVisuals } = require('../services/visualService');
  const scenes = [
    { role: 'hook', mediaType: 'video_clip' },
    { role: 'body', mediaType: 'static_image' },
    { role: 'body', mediaType: 'motion_image' },
    { role: 'cta', mediaType: 'motion_image' },
    { role: 'cta' }
  ].map((scene, index) => ({
    ...scene, sceneNumber: index + 1, visualPrompt: 'A leaf in autumn'
  }));
  const payload = (plan, mediaMode, maxMotionImagesPerVideo) => ({
    canonicalContext: { jobId: 'job_p06', product: 'studio_lite', plan, mediaMode },
    meta: { jobId: 'job_p06', product: 'studio_lite', userPlan: plan },
    settings: { mediaMode, maxMotionImagesPerVideo },
    llmDirective: { structuredScript: { scenes } },
    resolvedParams: {}
  });

  for (const [plan, mode, limit, expected] of [
    ['free_trial', 'static_only', 12, []],
    ['pay_per_video', 'motion_image', undefined, [1, 2]],
    ['pay_per_video', 'motion_image', 12, [1, 2]],
    ['pro', 'motion_image', 1, [1]],
    ['pro', 'motion_image', 0, []],
    ['pro', 'mixed', undefined, [1, 3, 4, 5]],
    ['pay_per_video', 'mixed', undefined, [1, 3]],
    ['unlimited', 'motion_image', undefined, [1, 2, 3, 4, 5]]
  ]) {
    const previousImages = images.length;
    const previousBatches = motionBatches.length;
    const output = await generateAllScenesVisuals(payload(plan, mode, limit));
    const outputScenes = output.llmDirective.structuredScript.scenes;
    assert.equal(motionBatches.length - previousBatches, expected.length ? 1 : 0);
    assert.deepEqual(motionBatches.slice(previousBatches).flatMap(batch =>
      batch.scenes.map(scene => scene.sceneNumber)), expected);
    assert.equal(images.length - previousImages, scenes.length);
    assert.deepEqual(outputScenes.filter(scene => scene.mediaType === 'motion_image')
      .map(scene => scene.sceneNumber), expected);
    assert.ok(outputScenes.every(scene => ['motion_image', 'static_image'].includes(scene.mediaType)));
  }

  const before = [images.length, motionBatches.length, imageFiles.length];
  await assert.rejects(generateAllScenesVisuals(payload('free_trial', 'mixed', 12)), {
    code: 'PLAN_POLICY_VIOLATION'
  });
  await assert.rejects(generateAllScenesVisuals(payload('pro', 'video_clip')), {
    code: 'MEDIA_MODE_UNAVAILABLE'
  });
  assert.deepEqual([images.length, motionBatches.length, imageFiles.length], before);
  assert.equal(images.length, imageFiles.length);
});
