const mongoose = require('mongoose');

const treeCatalogEntrySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  genus: { type: String, required: true, trim: true },
  disease: { type: String, required: true, trim: true },
}, { timestamps: true, collection: 'tree_catalog' });

treeCatalogEntrySchema.index({ name: 1, genus: 1 }, { unique: true });

module.exports = mongoose.model('TreeCatalogEntry', treeCatalogEntrySchema);
