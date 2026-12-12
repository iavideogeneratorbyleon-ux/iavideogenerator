const mongoose = require('mongoose');
const { CREDIT_CONFIG } = require('../config/globals');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  credits: { type: Number, default: CREDIT_CONFIG.byPlan.free_trial.initialCredits },
  plan: {
    type: String,
    enum: ['free_trial', 'lite', 'pro', 'unlimited'],
    default: 'free_trial',
  },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
