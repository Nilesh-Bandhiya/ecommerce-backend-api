import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide a category name'],
      unique: true,
      trim: true,
      maxLength: [32, 'Category name cannot exceed 32 characters'],
    },
    description: {
      type: String,
      required: [true, 'Please provide a category description'],
    },
    slug: {
      type: String,
      lowercase: true,
      unique: true,
      index: true,
    },
  },
  { timestamps: true }
);

// Middleware to create slug from name before saving
categorySchema.pre('save', function (next) {
  this.slug = this.name.toLowerCase().split(' ').join('-');
  next();
});

export const Category = mongoose.model('Category', categorySchema);
