import { Category } from '../models/category.model.js';
import { Product } from '../models/product.model.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';

/**
 * @desc    Create a new category or subcategory
 * @route   POST /api/v1/categories
 * @access  Private/Admin
 */
const createCategory = asyncHandler(async (req, res) => {
  const { name, description, parentCategory } = req.body;

  if (!name || !description) {
    throw new ApiError(400, 'Name and description are required');
  }

  // 1. If parentCategory is provided, verify it exists in the database
  let parentId = null;
  if (parentCategory) {
    const parent = await Category.findById(parentCategory);
    if (!parent) {
      throw new ApiError(404, 'Parent category not found');
    }
    parentId = parent._id;
  }

  // 2. Check if category with exact name already exists
  const existingCategory = await Category.findOne({ name });
  if (existingCategory) {
    throw new ApiError(400, 'Category already exists');
  }

  // 3. Create the Category (or Subcategory)
  const category = await Category.create({
    name,
    description,
    parentCategory: parentId,
  });

  return res
    .status(201)
    .json(new ApiResponse(201, category, 'Category created successfully'));
});

/**
 * @desc    Get all categories (with filtering for roots vs subcategories)
 * @route   GET /api/v1/categories
 * @access  Public
 */
const getAllCategories = asyncHandler(async (req, res) => {
  const { type } = req.query;
  let filter = {};

  if (type === 'root') {
    filter = { parentCategory: null };
  } else if (type === 'sub') {
    filter = { parentCategory: { $ne: null } };
  }

  // Fetch categories and populate parentCategory info (lean for performance)
  const categories = await Category.find(filter)
    .populate('parentCategory', 'name slug')
    .lean();

  return res
    .status(200)
    .json(new ApiResponse(200, categories, 'Categories fetched successfully'));
});

/**
 * @desc    Get a single category by ID or Slug
 * @route   GET /api/v1/categories/:id
 * @access  Public
 */
const getCategoryById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Find by ID, if not a valid ObjectId then find by Slug
  const isObjectId = id.match(/^[0-9a-fA-F]{24}$/);
  const query = isObjectId ? { _id: id } : { slug: id };

  const category = await Category.findOne(query).populate('parentCategory', 'name slug');

  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  return res
    .status(200)
    .json(new ApiResponse(200, category, 'Category details fetched successfully'));
});

/**
 * @desc    Update a category
 * @route   PUT /api/v1/categories/:id
 * @access  Private/Admin
 */
const updateCategory = asyncHandler(async (req, res) => {
  const { name, description, parentCategory } = req.body;
  const { id } = req.params;

  const category = await Category.findById(id);

  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  // 1. Update basic fields if provided
  if (name) category.name = name;
  if (description) category.description = description;

  // 2. Safely handle hierarchical updates
  if (parentCategory !== undefined) {
    if (parentCategory) {
      // Prevent a category from being its own parent
      if (parentCategory === id) {
        throw new ApiError(400, 'A category cannot be its own parent');
      }

      const parent = await Category.findById(parentCategory);
      if (!parent) {
        throw new ApiError(404, 'Parent category not found');
      }
      category.parentCategory = parent._id;
    } else {
      category.parentCategory = null;
    }
  }

  // 3. Save standard document to trigger pre-save hooks (slug modification)
  await category.save();

  return res
    .status(200)
    .json(new ApiResponse(200, category, 'Category updated successfully'));
});

/**
 * @desc    Get all subcategories under a specific category
 * @route   GET /api/v1/categories/:id/subcategories
 * @access  Public
 */
const getSubcategories = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Verify category exists
  const parent = await Category.findById(id).lean();
  if (!parent) {
    throw new ApiError(404, 'Category not found');
  }

  const subcategories = await Category.find({ parentCategory: id }).lean();

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { parent, subcategories },
        'Subcategories fetched successfully'
      )
    );
});

/**
 * @desc    Delete a category (with relational guards)
 * @route   DELETE /api/v1/categories/:id
 * @access  Private/Admin
 */
const deleteCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const category = await Category.findById(id);
  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  // 1. Find all nested subcategories
  const subcategories = await Category.find({ parentCategory: id });
  const subcategoryIds = subcategories.map((sub) => sub._id);
  const allTargetIds = [id, ...subcategoryIds];

  // 2. Database Integrity Check: Verify if any products reference the category or its subcategories
  const linkedProductsCount = await Product.countDocuments({
    $or: [
      { category: { $in: allTargetIds } },
      { subcategory: { $in: allTargetIds } },
    ],
  });

  if (linkedProductsCount > 0) {
    throw new ApiError(
      400,
      `Cannot delete category. It (or its child subcategories) is currently associated with ${linkedProductsCount} products. Please reassign the products first.`
    );
  }

  // 3. Perform cascade deletes of child subcategories, followed by the category itself
  if (subcategoryIds.length > 0) {
    await Category.deleteMany({ _id: { $in: subcategoryIds } });
  }
  await Category.findByIdAndDelete(id);

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        null,
        'Category and associated subcategories deleted successfully'
      )
    );
});

export {
  createCategory,
  getAllCategories,
  getCategoryById,
  updateCategory,
  getSubcategories,
  deleteCategory,
};
