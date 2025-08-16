const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
  content: { type: String, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  recipeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Recipe' }
}, { timestamps: true });

module.exports = mongoose.model('Comment', commentSchema);
