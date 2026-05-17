import { Router } from 'express';
import {
  createCategory,
  getAllCategories,
  deleteCategory,
} from '../controllers/category.controller.js';
import { verifyJWT, authorizeRoles } from '../middlewares/auth.middleware.js';

const router = Router();

// Public routes
router.route('/').get(getAllCategories);

// Admin only routes
router.route('/').post(verifyJWT, authorizeRoles('admin'), createCategory);
router.route('/:id').delete(verifyJWT, authorizeRoles('admin'), deleteCategory);

export default router;
