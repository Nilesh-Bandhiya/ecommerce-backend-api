import mongoose from 'mongoose';

/**
 * @desc    Sub-document schema for product variations (size, color, stock, custom price)
 */
const variantSchema = new mongoose.Schema({
  name: {
    type: String, // e.g., "M / Red", "8GB / 256GB"
    required: [true, 'Please enter variant name'],
    trim: true,
  },
  price: {
    type: Number,
    required: [true, 'Please enter variant price'],
    default: 0.0,
  },
  discountPrice: {
    type: Number,
    default: 0.0,
  },
  stock: {
    type: Number,
    required: [true, 'Please enter variant stock'],
    default: 0,
  },
  sku: {
    type: String,
    unique: true,
    sparse: true, // Allows multiple null/undefined values if no SKU is set
    trim: true,
  },
  attributes: {
    size: String,
    color: String,
    material: String,
    storage: String,
  },
});

/**
 * @desc    Main Product Schema
 */
const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please enter product name'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Please enter product description'],
    },
    price: {
      type: Number,
      required: [true, 'Please enter product price'],
      maxLength: [8, 'Price cannot exceed 8 characters'],
      default: 0.0,
    },
    discountPrice: {
      type: Number,
      default: 0.0,
    },
    ratings: {
      type: Number,
      default: 0,
    },
    images: [
      {
        url: {
          type: String,
          required: true,
        },
        public_id: {
          type: String,
          required: true,
        },
      },
    ],
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Please select category for this product'],
    },
    subcategory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category', // References parentCategory in Category model
      default: null,
    },
    stock: {
      type: Number,
      required: [true, 'Please enter product stock'],
      maxLength: [5, 'Stock cannot exceed 5 characters'],
      default: 1,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    variants: [variantSchema], // Sub-document variants
    numOfReviews: {
      type: Number,
      default: 0,
    },
    reviews: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        name: {
          type: String,
          required: true,
        },
        rating: {
          type: Number,
          required: [true, 'Please provide a rating'],
          min: [1, 'Rating must be at least 1'],
          max: [5, 'Rating cannot exceed 5'],
        },
        comment: {
          type: String,
          required: [true, 'Please provide a review comment'],
        },
      },
    ],
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true, // The admin who created this product
    },
  },
  { timestamps: true }
);

// --- High-Performance Database Indexing ---
// Text index on name and description to enable advanced catalog searches
productSchema.index({ name: 'text', description: 'text' });

// Compound index on category and price to optimize filtered category page lookups
productSchema.index({ category: 1, price: 1 });

// Index for subcategory mapping
productSchema.index({ subcategory: 1 });

// Index for rating sorts
productSchema.index({ ratings: -1 });

export const Product = mongoose.model('Product', productSchema);
