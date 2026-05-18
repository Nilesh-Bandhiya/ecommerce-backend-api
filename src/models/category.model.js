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
    parentCategory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
  },
  { timestamps: true }
);

// Middleware to create slug from name before saving
categorySchema.pre('save', function () {
  if (this.isModified('name')) {
    this.slug = this.name
      .toLowerCase()
      .split(' ')
      .join('-');
  }
});

export const Category = mongoose.model('Category', categorySchema);
