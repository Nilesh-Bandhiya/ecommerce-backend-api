import { Router } from 'express';
import { createProduct, getProducts } from '../controllers/product.controller.js';
import { verifyJWT, authorizeRoles } from '../middlewares/auth.middleware.js';
import { upload } from '../middlewares/multer.middleware.js';

const router = Router();

// Public routes
router.route('/').get(getProducts);

// Admin only routes
router.route('/').post(
  verifyJWT,
  authorizeRoles('admin'),
  upload.array('images', 10), // Allow up to 10 images
  createProduct
);

export default router;
