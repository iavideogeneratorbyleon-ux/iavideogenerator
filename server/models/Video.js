const mongoose = require('mongoose');

const Mixed = mongoose.Schema.Types.Mixed;

const VideoSchema = new mongoose.Schema(
  {
    // Identificadores y compatibilidad con vistas/consultas existentes
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      default: 'Studio Lite Video',
    },
    product: {
      type: String,
      default: 'studio_lite',
      index: true,
    },
    mode: {
      type: String,
      default: 'idea',
    },
    aspectRatio: {
      type: String,
      default: '9:16',
    },
    videoUrl: {
      type: String,
      default: null,
    },
    jobId: {
      type: String,
      sparse: true,
      unique: true,
    },
    creditReservation: {
      type: new mongoose.Schema({
        fingerprint: { type: String, required: true },
        plan: { type: String, required: true },
        amount: { type: Number, required: true, min: 0 },
        reservedAt: { type: Date, required: true },
        settledAt: Date
      }, { _id: false }),
      default: undefined
    },
    status: {
      type: String,
      default: 'saved',
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },

    // Campos legados conservados para compatibilidad gradual
    parameters: {
      type: Object,
      default: {},
    },
    resolvedParams: {
      type: Object,
      default: null,
    },
    usageCostByApi: {
      type: Mixed,
      default: null,
    },
    meta: {
      userId: { type: String },
      userPlan: { type: String, default: 'free_trial' },
      language: { type: String, default: 'en' },
      product: { type: String, default: 'studio_lite' },
    },
    userInputs: {
      mode: { type: String },
      rawContent: { type: String },
      tone: { type: String },
    },
    config: {
      aspectRatio: { type: String, default: '9:16' },
      visualStyle: { type: String, default: 'cinematic' },
    },
    llmDirective: {
      provider: { type: String },
      model: { type: String },
      structuredScript: {
        title: { type: String },
        totalDurationSeconds: { type: Number },
        scenes: { type: Mixed, default: [] },
      },
    },

    // 12 bloques canónicos (Cempa.ai)
    job: { type: Mixed, default: {} },
    versioning: { type: Mixed, default: {} },
    input: { type: Mixed, default: {} },
    settings: { type: Mixed, default: {} },
    capabilities: { type: Mixed, default: {} },
    runtime: { type: Mixed, default: {} },
    metrics: { type: Mixed, default: {} },
    costs: { type: Mixed, default: {} },
    assets: { type: Mixed, default: {} },
    output: { type: Mixed, default: {} },
    audit: { type: Mixed, default: {} },
    diagnostics: { type: Mixed, default: {} },
  },
  {
    strict: false,
    timestamps: false,
  }
);

module.exports = mongoose.model('Video', VideoSchema);
