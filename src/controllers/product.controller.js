import { Product } from '../models/product.model.js';
import { Category } from '../models/category.model.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { uploadOnCloudinary, deleteFromCloudinary } from '../utils/cloudinary.js';

/**
 * @desc    Create a new product (with optional subcategories, variants, and multi-images)
 * @route   POST /api/v1/products
 * @access  Private/Admin
 */
const createProduct = asyncHandler(async (req, res) => {
  const { name, description, price, discountPrice, category, subcategory, stock, isFeatured } = req.body;

  if (!name || !description || !price || !category || !stock) {
    throw new ApiError(400, 'All core fields are required');
  }

  // 1. Category and Subcategory verification
  const categoryExists = await Category.findById(category);
  if (!categoryExists) {
    throw new ApiError(404, 'Category not found');
  }

  let subcategoryId = null;
  if (subcategory) {
    const subcategoryExists = await Category.findById(subcategory);
    if (!subcategoryExists) {
      throw new ApiError(404, 'Subcategory not found');
    }
    // Verify that subcategory is actually a child of the primary category
    if (subcategoryExists.parentCategory?.toString() !== category.toString()) {
      throw new ApiError(400, 'Subcategory does not belong to the selected category');
    }
    subcategoryId = subcategoryExists._id;
  }

  // 2. Parse Variants if provided
  let variants = [];
  if (req.body.variants) {
    try {
      variants = typeof req.body.variants === 'string'
        ? JSON.parse(req.body.variants)
        : req.body.variants;
    } catch (error) {
      throw new ApiError(400, 'Invalid variants JSON format');
    }
  }

  // 3. Handle Multiple Image uploads to Cloudinary
  const imageFiles = req.files;
  if (!imageFiles || imageFiles.length === 0) {
    throw new ApiError(400, 'At least one product image is required');
  }

  const imageUploadPromises = imageFiles.map((file) => uploadOnCloudinary(file.path));
  const uploadResults = await Promise.all(imageUploadPromises);

  // Filter out any failed uploads
  const images = uploadResults
    .filter((result) => result !== null)
    .map((result) => ({
      url: result.url,
      public_id: result.public_id,
    }));

  if (images.length === 0) {
    throw new ApiError(500, 'Failed to upload images to Cloudinary');
  }

  // 4. Save Product to Database
  const product = await Product.create({
    name,
    description,
    price: Number(price),
    discountPrice: discountPrice ? Number(discountPrice) : 0.0,
    category: categoryExists._id,
    subcategory: subcategoryId,
    stock: Number(stock),
    isFeatured: isFeatured === 'true' || isFeatured === true,
    variants,
    images,
    user: req.user._id,
  });

  return res
    .status(201)
    .json(new ApiResponse(201, product, 'Product created successfully'));
});

/**
 * @desc    Get a single product details by ID
 * @route   GET /api/v1/products/:id
 * @access  Public
 */
const getProductById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const product = await Product.findById(id)
    .populate('category', 'name slug')
    .populate('subcategory', 'name slug')
    .populate('user', 'fullName email');

  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  return res
    .status(200)
    .json(new ApiResponse(200, product, 'Product details fetched successfully'));
});

/**
 * @desc    Update an existing product details
 * @route   PUT /api/v1/products/:id
 * @access  Private/Admin
 */
const updateProduct = asyncHandler(async (req, res) => {
  const { name, description, price, discountPrice, category, subcategory, stock, isFeatured, variants } = req.body;
  const { id } = req.params;

  const product = await Product.findById(id);
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  // 1. Perform relational validation if Category is modified
  if (category) {
    const categoryExists = await Category.findById(category);
    if (!categoryExists) {
      throw new ApiError(404, 'Category not found');
    }
    product.category = categoryExists._id;
  }

  // 2. Perform relational validation if Subcategory is modified
  if (subcategory !== undefined) {
    if (subcategory) {
      const subcategoryExists = await Category.findById(subcategory);
      if (!subcategoryExists) {
        throw new ApiError(404, 'Subcategory not found');
      }

      // Check relation link
      const activeCategoryId = category || product.category;
      if (subcategoryExists.parentCategory?.toString() !== activeCategoryId.toString()) {
        throw new ApiError(400, 'Subcategory does not belong to the product category');
      }
      product.subcategory = subcategoryExists._id;
    } else {
      product.subcategory = null;
    }
  }

  // 3. Update standard text and numerical fields
  if (name) product.name = name;
  if (description) product.description = description;
  if (price !== undefined) product.price = Number(price);
  if (discountPrice !== undefined) product.discountPrice = Number(discountPrice);
  if (stock !== undefined) product.stock = Number(stock);
  if (isFeatured !== undefined) product.isFeatured = isFeatured === 'true' || isFeatured === true;

  // 4. Update variants if provided
  if (variants !== undefined) {
    try {
      product.variants = typeof variants === 'string'
        ? JSON.parse(variants)
        : variants;
    } catch (error) {
      throw new ApiError(400, 'Invalid variants JSON format');
    }
  }

  await product.save();

  return res
    .status(200)
    .json(new ApiResponse(200, product, 'Product updated successfully'));
});

/**
 * @desc    Delete a product (including physically scrubbing Cloudinary assets)
 * @route   DELETE /api/v1/products/:id
 * @access  Private/Admin
 */
const deleteProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const product = await Product.findById(id);
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  // 1. Safely delete all product images from Cloudinary storage to prevent waste
  if (product.images && product.images.length > 0) {
    const deletePromises = product.images.map((img) => deleteFromCloudinary(img.public_id));
    await Promise.all(deletePromises);
  }

  // 2. Perform DB deletion
  await Product.findByIdAndDelete(id);

  return res
    .status(200)
    .json(new ApiResponse(200, null, 'Product and all associated images deleted successfully'));
});

/**
 * @desc    Get all products (Advanced Search, Filtering, Sorting, and Pagination)
 * @route   GET /api/v1/products
 * @access  Public
 */
const getProducts = asyncHandler(async (req, res) => {
  // 1. Build Smart Text & Description Search Query
  const keywordQuery = req.query.keyword
    ? {
        $or: [
          { name: { $regex: req.query.keyword, $options: 'i' } },
          { description: { $regex: req.query.keyword, $options: 'i' } },
        ],
      }
    : {};

  // 2. Deep-filtering Pipeline parsing
  const queryCopy = { ...req.query };
  const excludedFields = ['keyword', 'page', 'limit', 'sort', 'inStock'];
  excludedFields.forEach((key) => delete queryCopy[key]);

  // Convert numerical filters (e.g., price[gte]=50) to mongo syntax ($gte)
  let queryStr = JSON.stringify(queryCopy);
  queryStr = queryStr.replace(/\b(gt|gte|lt|lte|in)\b/g, (match) => `$${match}`);
  const filterQuery = JSON.parse(queryStr);

  // 3. Handle specific inventory stock availability filter
  if (req.query.inStock === 'true') {
    filterQuery.stock = { $gt: 0 };
  } else if (req.query.inStock === 'false') {
    filterQuery.stock = 0;
  }

  // 4. Sorting Pipeline
  let sortBy = { createdAt: -1 }; // default newest
  if (req.query.sort) {
    const sortOption = req.query.sort;
    if (sortOption === 'price-asc') sortBy = { price: 1 };
    else if (sortOption === 'price-desc') sortBy = { price: -1 };
    else if (sortOption === 'ratings-desc') sortBy = { ratings: -1 };
    else if (sortOption === 'oldest') sortBy = { createdAt: 1 };
    else if (sortOption === 'name-asc') sortBy = { name: 1 };
    else if (sortOption === 'name-desc') sortBy = { name: -1 };
  }

  // 5. Pagination pipeline calculations
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  // 6. DB operations (leveraging lean queries for extreme speed)
  const totalResults = await Product.countDocuments({ ...keywordQuery, ...filterQuery });
  const totalPages = Math.ceil(totalResults / limit);

  const products = await Product.find({ ...keywordQuery, ...filterQuery })
    .sort(sortBy)
    .limit(limit)
    .skip(skip)
    .populate('category', 'name slug')
    .populate('subcategory', 'name slug')
    .lean();

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        products,
        totalResults,
        totalPages,
        page,
        limit,
      },
      'Products catalog fetched successfully'
    )
  );
});

/**
 * @desc    Get Featured Products (homepage lookups)
 * @route   GET /api/v1/products/featured
 * @access  Public
 */
const getFeaturedProducts = asyncHandler(async (req, res) => {
  const limit = Number(req.query.limit) || 8;
  const products = await Product.find({ isFeatured: true })
    .limit(limit)
    .populate('category subcategory', 'name slug')
    .lean();

  return res
    .status(200)
    .json(new ApiResponse(200, products, 'Featured products fetched successfully'));
});

/**
 * @desc    Upload and add new images to an existing product
 * @route   POST /api/v1/products/:id/images
 * @access  Private/Admin
 */
const addProductImage = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const product = await Product.findById(id);

  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  const imageFiles = req.files;
  if (!imageFiles || imageFiles.length === 0) {
    throw new ApiError(400, 'Please upload images');
  }

  // Upload to Cloudinary
  const uploadPromises = imageFiles.map((file) => uploadOnCloudinary(file.path));
  const uploadResults = await Promise.all(uploadPromises);

  const newImages = uploadResults
    .filter((res) => res !== null)
    .map((res) => ({
      url: res.url,
      public_id: res.public_id,
    }));

  if (newImages.length === 0) {
    throw new ApiError(500, 'Error while uploading images');
  }

  // Append new images to existing array
  product.images.push(...newImages);
  await product.save();

  return res
    .status(200)
    .json(new ApiResponse(200, product, 'Images added to product successfully'));
});

/**
 * @desc    Delete a specific image from product (with Cloudinary sync)
 * @route   DELETE /api/v1/products/:id/images/:public_id
 * @access  Private/Admin
 */
const deleteProductImage = asyncHandler(async (req, res) => {
  const { id, public_id } = req.params;

  const product = await Product.findById(id);
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  // Ensure product has at least one image remaining
  if (product.images.length <= 1) {
    throw new ApiError(400, 'A product must have at least one image left');
  }

  // Check if image exists in the product document
  const imageExists = product.images.some((img) => img.public_id === public_id);
  if (!imageExists) {
    throw new ApiError(404, 'Image not found on this product');
  }

  // 1. Physically delete from Cloudinary
  await deleteFromCloudinary(public_id);

  // 2. Filter out from Mongoose sub-document array
  product.images = product.images.filter((img) => img.public_id !== public_id);
  await product.save();

  return res
    .status(200)
    .json(new ApiResponse(200, product, 'Product image deleted successfully'));
});

// ==========================================
// ====== REVIEWS & RATINGS ENGINE ==========
// ==========================================

/**
 * @desc    Add or Update a product review (recalculates aggregate ratings math)
 * @route   PUT /api/v1/products/:id/reviews
 * @access  Private
 */
const createOrUpdateProductReview = asyncHandler(async (req, res) => {
  const { rating, comment } = req.body;
  const { id } = req.params;

  if (!rating || !comment) {
    throw new ApiError(400, 'Rating and comment fields are required');
  }

  const product = await Product.findById(id);
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  // 1. Check if user already submitted a review
  const alreadyReviewed = product.reviews.find(
    (rev) => rev.user.toString() === req.user._id.toString()
  );

  if (alreadyReviewed) {
    // Update existing review values
    alreadyReviewed.rating = Number(rating);
    alreadyReviewed.comment = comment;
  } else {
    // Append new review sub-document
    product.reviews.push({
      user: req.user._id,
      name: req.user.fullName,
      rating: Number(rating),
      comment,
    });
  }

  // 2. Dynamic aggregate ratings recalculations
  product.numOfReviews = product.reviews.length;
  
  // Calculate average rating
  const totalRatingSum = product.reviews.reduce((sum, rev) => sum + rev.rating, 0);
  product.ratings = Number((totalRatingSum / product.numOfReviews).toFixed(2));

  await product.save();

  return res
    .status(200)
    .json(new ApiResponse(200, product, 'Review submitted and rating aggregated successfully'));
});

/**
 * @desc    Get all reviews of a single product
 * @route   GET /api/v1/products/:id/reviews
 * @access  Public
 */
const getProductReviews = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const product = await Product.findById(id).select('reviews numOfReviews ratings').lean();

  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  return res
    .status(200)
    .json(new ApiResponse(200, product, 'Product reviews fetched successfully'));
});

/**
 * @desc    Delete a review from a product (recalculates aggregates)
 * @route   DELETE /api/v1/products/:id/reviews
 * @access  Private
 */
const deleteProductReview = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const product = await Product.findById(id);
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  // Check if review exists for this user
  const reviewIndex = product.reviews.findIndex(
    (rev) => rev.user.toString() === req.user._id.toString()
  );

  if (reviewIndex === -1) {
    throw new ApiError(404, 'Review not found for this user');
  }

  // 1. Remove the review
  product.reviews.splice(reviewIndex, 1);

  // 2. Re-calculate aggregate reviews math
  product.numOfReviews = product.reviews.length;

  if (product.numOfReviews > 0) {
    const totalRatingSum = product.reviews.reduce((sum, rev) => sum + rev.rating, 0);
    product.ratings = Number((totalRatingSum / product.numOfReviews).toFixed(2));
  } else {
    product.ratings = 0.0;
  }

  await product.save();

  return res
    .status(200)
    .json(new ApiResponse(200, product, 'Review deleted and ratings recalculated successfully'));
});

export {
  createProduct,
  getProductById,
  updateProduct,
  deleteProduct,
  getProducts,
  getFeaturedProducts,
  addProductImage,
  deleteProductImage,
  createOrUpdateProductReview,
  getProductReviews,
  deleteProductReview,
};
