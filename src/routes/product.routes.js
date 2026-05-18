import { Router } from 'express';
import {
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
} from '../controllers/product.controller.js';
import { verifyJWT, authorizeRoles } from '../middlewares/auth.middleware.js';
import { upload } from '../middlewares/multer.middleware.js';

const router = Router();

// --- PUBLIC ROUTES ---
router.route('/').get(getProducts);
router.route('/featured').get(getFeaturedProducts); // Must be above /:id to prevent parameter conflict
router.route('/:id').get(getProductById);
router.route('/:id/reviews').get(getProductReviews);

// --- PRIVATE CUSTOMER ROUTES ---
router.route('/:id/reviews')
  .put(verifyJWT, createOrUpdateProductReview)
  .delete(verifyJWT, deleteProductReview);

// --- PRIVATE ADMIN ONLY ROUTES ---
router.route('/').post(
  verifyJWT,
  authorizeRoles('admin'),
  upload.array('images', 10), // Limit upload to 10 files
  createProduct
);

router.route('/:id')
  .put(verifyJWT, authorizeRoles('admin'), updateProduct)
  .delete(verifyJWT, authorizeRoles('admin'), deleteProduct);

router.route('/:id/images')
  .post(
    verifyJWT,
    authorizeRoles('admin'),
    upload.array('images', 10),
    addProductImage
  );

router.route('/:id/images/:public_id')
  .delete(verifyJWT, authorizeRoles('admin'), deleteProductImage);

export default router;
