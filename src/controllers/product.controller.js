import { Product } from '../models/product.model.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { uploadOnCloudinary, deleteFromCloudinary } from '../utils/cloudinary.js';

/**
 * @desc    Create a new product
 * @route   POST /api/v1/products
 * @access  Private/Admin
 */
const createProduct = asyncHandler(async (req, res) => {
  const { name, description, price, category, stock } = req.body;

  if (!name || !description || !price || !category || !stock) {
    throw new ApiError(400, 'All fields are required');
  }

  // 1. Handle Multiple Images
  const imageFiles = req.files;
  if (!imageFiles || imageFiles.length === 0) {
    throw new ApiError(400, 'At least one product image is required');
  }

  const imageUploadPromises = imageFiles.map((file) => uploadOnCloudinary(file.path));
  const uploadResults = await Promise.all(imageUploadPromises);

  const images = uploadResults.map((result) => ({
    url: result.url,
    public_id: result.public_id,
  }));

  // 2. Create Product
  const product = await Product.create({
    name,
    description,
    price,
    category,
    stock,
    images,
    user: req.user._id, // The admin who created it
  });

  return res
    .status(201)
    .json(new ApiResponse(201, product, 'Product created successfully'));
});

/**
 * @desc    Get all products (with Filters, Search, and Pagination)
 * @route   GET /api/v1/products
 * @access  Public
 */
const getProducts = asyncHandler(async (req, res) => {
  // 1. Basic Search
  const keyword = req.query.keyword
    ? {
        name: {
          $regex: req.query.keyword,
          $options: 'i',
        },
      }
    : {};

  // 2. Filtering by Category, Price, etc.
  const queryCopy = { ...req.query };
  const removeFields = ['keyword', 'page', 'limit'];
  removeFields.forEach((key) => delete queryCopy[key]);

  // Advanced filter for price (range: gt, gte, lt, lte)
  let queryStr = JSON.stringify(queryCopy);
  queryStr = queryStr.replace(/\b(gt|gte|lt|lte)\b/g, (key) => `$${key}`);

  // 3. Pagination
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  const productsCount = await Product.countDocuments();
  const products = await Product.find({ ...keyword, ...JSON.parse(queryStr) })
    .limit(limit)
    .skip(skip)
    .populate('category', 'name');

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        products,
        productsCount,
        page,
        limit,
      },
      'Products fetched successfully'
    )
  );
});

export { createProduct, getProducts };
