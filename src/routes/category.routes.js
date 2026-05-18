import { Router } from 'express';
import {
  createCategory,
  getAllCategories,
  getCategoryById,
  updateCategory,
  getSubcategories,
  deleteCategory,
} from '../controllers/category.controller.js';
import { verifyJWT, authorizeRoles } from '../middlewares/auth.middleware.js';

const router = Router();

// Public routes
router.route('/').get(getAllCategories);
router.route('/:id').get(getCategoryById);
router.route('/:id/subcategories').get(getSubcategories);

// Admin only routes
router.route('/').post(verifyJWT, authorizeRoles('admin'), createCategory);
router.route('/:id').put(verifyJWT, authorizeRoles('admin'), updateCategory);
router.route('/:id').delete(verifyJWT, authorizeRoles('admin'), deleteCategory);

export default router;
