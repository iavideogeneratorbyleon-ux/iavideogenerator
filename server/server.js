// Solución compatible con versiones de Node.js para crypto.getRandomValues
const { webcrypto } = require('crypto');
if (!globalThis.crypto) {
  globalThis.crypto = webcrypto;
} else if (!globalThis.crypto.getRandomValues) {
  globalThis.crypto.getRandomValues = webcrypto.getRandomValues.bind(webcrypto);
}

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();
const path = require('path');

const authRoutes = require('./routes/auth.routes');
const videoRoutes = require('./routes/video.routes'); 
const llmRoutes = require('./routes/llm.routes');
const audioRoutes = require('./routes/audio.routes');
const pipelineRoutes = require('./routes/pipeline.routes');
const visualRoutes = require('./routes/visual.routes');
const renderRoutes = require('./routes/render.routes');
const musicRoutes = require('./routes/music.routes');
const studioLiteRoutes = require('./routes/studioLite.routes');
const usageRoutes = require('./routes/usage.routes');




const { getSession } = require('./middleware/session');
const { requireGenerationJob } = require('./services/generationCredits');
const session = getSession();
const app = express();
const PORT = process.env.PORT || 3030;

// Middlewares
app.use(cors({
  origin: (origin, callback) => callback(null, session.supportsOrigin(origin)),
  credentials: true
}));
app.use('/api', session.csrf);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
const Video = require('./models/Video');
app.use(async (req, res, next) => {
  let assetPath;
  try {
    assetPath = path.posix.normalize(decodeURIComponent(req.path));
  } catch {
    return res.sendStatus(400);
  }
  if (!assetPath.startsWith('/videos/')) return next();
  if (assetPath !== req.path) return res.sendStatus(404);
  return session.requireSession(req, res, next);
});
app.use('/videos', async (req, res, next) => {
  if (!req.account) return res.sendStatus(404);
  const videoUrl = '/videos' + req.path;
  const owner = { $or: [
    { userId: req.account._id },
    { userId: null, email: req.identity.email }
  ] };
  if (!await Video.exists({ videoUrl, ...owner, status: { $nin: ['generating', 'result_ready', 'generation_uncertain'] } })) {
    return res.status(404).json({ code: 'VIDEO_NOT_FOUND' });
  }
  return next();
});
app.use(express.static(path.join(__dirname, 'public')));
app.use('/audio/music', express.static(path.join(__dirname, 'public/music')));

app.post('/api/llm/generate-script', session.requireSession, requireGenerationJob);
app.post('/api/audio/generate-audio', session.requireSession, requireGenerationJob);
app.post('/api/visual/generate-images', session.requireSession, requireGenerationJob);
app.post('/api/render/video-generator', session.requireSession, requireGenerationJob);
app.post('/api/music/add-music', session.requireSession, requireGenerationJob);

// Rutas de la API
app.use('/api/auth', authRoutes)
app.use('/api/videos', session.requireSession, videoRoutes); // <--- 2. Monta las rutas en /api/videos
app.use('/api/llm', session.requireSession, llmRoutes); //Monta las rutas del llm en /api/llm
app.use('/api/audio', session.requireSession, audioRoutes);
app.use('/api/pipeline', session.requireSession, pipelineRoutes);
app.use('/api/visual', session.requireSession, visualRoutes);
app.use('/api/render', session.requireSession, renderRoutes);
app.use('/api/music', musicRoutes);
app.use('/api/studio-lite', studioLiteRoutes);
app.use('/api/usage', session.requireSession, usageRoutes);

app.get('/', (req, res) => {
  res.send('API de cempa.ai funcionando al 100% 🚀');
});

if (require.main === module) {
  mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log('Conectado a MongoDB'))
    .catch((err) => console.error('Error conectando a MongoDB:', err));
  app.listen(PORT, () => {
    console.log(`Servidor corriendo en el puerto ${PORT}`);
  });
}

module.exports = app;
