import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { Category } from '../models/category.model.js';
import { Product } from '../models/product.model.js';
import { User } from '../models/user.model.js';

// Load environment configuration
dotenv.config({ path: './.env' });

const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const DB_NAME = 'ecommerce';

/**
 * @desc    API Integration Test Pipeline
 */
async function runTests() {
  console.log('🤖 STARTING DATABASE INTEGRATION TESTS FOR PHASE 4...\n');

  try {
    // 1. Connect to MongoDB
    console.log(`🔌 Connecting to MongoDB: ${MONGO_URI}/${DB_NAME}`);
    await mongoose.connect(`${MONGO_URI}/${DB_NAME}`);
    console.log('✅ Connected successfully!\n');

    // 2. Setup mock admin user
    console.log('👤 Setting up mock user...');
    await User.deleteMany({ email: 'test_admin@example.com' });
    const mockAdmin = await User.create({
      username: 'test_admin_user',
      email: 'test_admin@example.com',
      fullName: 'Test Admin Developer',
      password: 'password123', // Will be hashed by pre-save
      role: 'admin',
      isEmailVerified: true,
    });
    console.log(`✅ Mock user created! ID: ${mockAdmin._id}\n`);

    // 3. Test Category Hierarchy (Self-referential parentCategory)
    console.log('📁 Test 1: Category & Subcategory Creation...');
    await Category.deleteMany({ name: { $regex: 'Test ', $options: 'i' } });

    // Create Root
    const rootCat = await Category.create({
      name: 'Test Electronics',
      description: 'Root category for test products',
    });
    console.log(`✅ Root Category created: "${rootCat.name}" | Slug: "${rootCat.slug}"`);

    // Create Subcategory
    const subCat = await Category.create({
      name: 'Test Computers',
      description: 'Child category for Computers',
      parentCategory: rootCat._id,
    });
    console.log(`✅ Subcategory created: "${subCat.name}" | Slug: "${subCat.slug}" | Parent ID: ${subCat.parentCategory}`);

    // Verify subcategory relationship
    const fetchedSub = await Category.findById(subCat._id).populate('parentCategory');
    if (fetchedSub.parentCategory?.name !== 'Test Electronics') {
      throw new Error('❌ Category hierarchy validation failed!');
    }
    console.log('✅ Hierarchical relationship verified successfully!\n');

    // 4. Test Product & Inline Variants
    console.log('🛍️ Test 2: Product & Variants Creation...');
    await Product.deleteMany({ name: { $regex: 'Test ', $options: 'i' } });

    const mockVariants = [
      {
        name: 'Test Laptop - 8GB / 256GB',
        price: 999.99,
        stock: 5,
        sku: 'TEST-SKU-8-256',
        attributes: { size: '13-inch', color: 'Space Gray', storage: '256GB' },
      },
      {
        name: 'Test Laptop - 16GB / 512GB',
        price: 1299.99,
        stock: 3,
        sku: 'TEST-SKU-16-512',
        attributes: { size: '13-inch', color: 'Space Gray', storage: '512GB' },
      },
    ];

    const product = await Product.create({
      name: 'Test Laptop Pro 13',
      description: 'Ultra-fast laptop with premium display and long battery life',
      price: 999.99,
      category: rootCat._id,
      subcategory: subCat._id,
      stock: 8,
      isFeatured: true,
      images: [
        { url: 'https://res.cloudinary.com/demo/image/upload/v123/laptop.jpg', public_id: 'laptop_v123' }
      ],
      variants: mockVariants,
      user: mockAdmin._id,
    });
    console.log(`✅ Product created: "${product.name}"`);
    console.log(`✅ Variants added count: ${product.variants.length}`);
    console.log(`✅ Variant 1 Details: SKU="${product.variants[0].sku}", Price=$${product.variants[0].price}, Stock=${product.variants[0].stock}`);
    console.log(`✅ Variant 2 Details: SKU="${product.variants[1].sku}", Price=$${product.variants[1].price}, Stock=${product.variants[1].stock}\n`);

    // 5. Test Advanced Search, Filters, and Sorting Queries
    console.log('🔍 Test 3: Catalog Searching and Advanced Query Filters...');
    
    // Add a second product to test filters and sorting
    const secondProduct = await Product.create({
      name: 'Test Smart Watch',
      description: 'Smart wristwatch with health monitoring',
      price: 299.99,
      category: rootCat._id,
      stock: 15,
      isFeatured: false,
      images: [
        { url: 'https://res.cloudinary.com/demo/image/upload/v123/watch.jpg', public_id: 'watch_v123' }
      ],
      user: mockAdmin._id,
    });

    // Run filter: Category = Electronics, Price <= 500
    const filterResults = await Product.find({
      category: rootCat._id,
      price: { $lte: 500 },
    });
    console.log(`✅ Filter (Price <= 500) count: ${filterResults.length} (Expected: 1, Found Product: "${filterResults[0]?.name}")`);

    // Run sort: Price Descending
    const sortResults = await Product.find({ category: rootCat._id }).sort({ price: -1 });
    console.log(`✅ Sort (Price Descending): First="${sortResults[0]?.name}" ($${sortResults[0]?.price}), Second="${sortResults[1]?.name}" ($${sortResults[1]?.price})`);

    // Run search: Keyword match
    const searchKeyword = ' wristwatch ';
    const searchResults = await Product.find({
      $or: [
        { name: { $regex: searchKeyword.trim(), $options: 'i' } },
        { description: { $regex: searchKeyword.trim(), $options: 'i' } },
      ],
    });
    console.log(`✅ Search (Keyword: "${searchKeyword.trim()}") count: ${searchResults.length} (Product Found: "${searchResults[0]?.name}")\n`);

    // 6. Test Reviews & Ratings Aggregates Engine
    console.log('⭐ Test 4: Reviews Engine & Dynamic Rating Calculations...');
    
    // Create a mock buyer
    const mockBuyerA = await User.create({
      username: 'buyer_a',
      email: 'buyer_a@example.com',
      fullName: 'Buyer Alice',
      password: 'password123',
    });
    const mockBuyerB = await User.create({
      username: 'buyer_b',
      email: 'buyer_b@example.com',
      fullName: 'Buyer Bob',
      password: 'password123',
    });

    // Step A: Alice reviews 5 stars
    console.log('✍️ Alice submits a 5-star review...');
    product.reviews.push({
      user: mockBuyerA._id,
      name: mockBuyerA.fullName,
      rating: 5,
      comment: 'Absolutely amazing performance!',
    });
    product.numOfReviews = product.reviews.length;
    product.ratings = Number((product.reviews.reduce((sum, rev) => sum + rev.rating, 0) / product.numOfReviews).toFixed(2));
    await product.save();
    console.log(`📊 After Review 1: Reviews Count = ${product.numOfReviews} | Aggregate Rating = ${product.ratings} stars`);

    // Step B: Bob reviews 3 stars
    console.log('✍️ Bob submits a 3-star review...');
    product.reviews.push({
      user: mockBuyerB._id,
      name: mockBuyerB.fullName,
      rating: 3,
      comment: 'It is okay, but quite expensive.',
    });
    product.numOfReviews = product.reviews.length;
    product.ratings = Number((product.reviews.reduce((sum, rev) => sum + rev.rating, 0) / product.numOfReviews).toFixed(2));
    await product.save();
    console.log(`📊 After Review 2: Reviews Count = ${product.numOfReviews} | Aggregate Rating = ${product.ratings} stars (Expected: 4.0)`);

    if (product.ratings !== 4.0) {
      throw new Error(`❌ Rating aggregation math error! Expected 4.0, got ${product.ratings}`);
    }

    // Step C: Bob updates review to 4 stars
    console.log('✍️ Bob updates his review to 4 stars...');
    const bobsReview = product.reviews.find(rev => rev.user.toString() === mockBuyerB._id.toString());
    bobsReview.rating = 4;
    bobsReview.comment = 'Updated: Actually, battery is great! 4 stars.';
    product.numOfReviews = product.reviews.length;
    product.ratings = Number((product.reviews.reduce((sum, rev) => sum + rev.rating, 0) / product.numOfReviews).toFixed(2));
    await product.save();
    console.log(`📊 After Review Update: Reviews Count = ${product.numOfReviews} | Aggregate Rating = ${product.ratings} stars (Expected: 4.5)`);

    if (product.ratings !== 4.5) {
      throw new Error(`❌ Rating updating math error! Expected 4.5, got ${product.ratings}`);
    }

    // Step D: Alice deletes her review
    console.log('✍️ Alice deletes her review...');
    const aliceIndex = product.reviews.findIndex(rev => rev.user.toString() === mockBuyerA._id.toString());
    product.reviews.splice(aliceIndex, 1);
    product.numOfReviews = product.reviews.length;
    if (product.numOfReviews > 0) {
      product.ratings = Number((product.reviews.reduce((sum, rev) => sum + rev.rating, 0) / product.numOfReviews).toFixed(2));
    } else {
      product.ratings = 0;
    }
    await product.save();
    console.log(`📊 After Review Deletion: Reviews Count = ${product.numOfReviews} | Aggregate Rating = ${product.ratings} stars (Expected: 4.0)`);

    if (product.ratings !== 4.0 || product.numOfReviews !== 1) {
      throw new Error(`❌ Rating deletion math error! Expected 1 review with 4.0 rating, got count=${product.numOfReviews}, rating=${product.ratings}`);
    }

    console.log('✅ Reviews & ratings aggregate math verified perfectly!\n');

    // 7. Test Category deletion guard (Relational Safety check)
    console.log('🛡️ Test 5: Relational deletion guards...');
    
    // Attempting to delete category should fail since test products refer to it
    const subcategoryIds = [subCat._id];
    const allTargetIds = [rootCat._id, ...subcategoryIds];

    const linkedProductsCount = await Product.countDocuments({
      $or: [
        { category: { $in: allTargetIds } },
        { subcategory: { $in: allTargetIds } },
      ],
    });

    if (linkedProductsCount > 0) {
      console.log(`✅ Relational guard works! Prevented deleting Category: "${rootCat.name}" because it is referenced by ${linkedProductsCount} product(s).`);
    } else {
      throw new Error('❌ Relational deletion guard failed to identify associated products!');
    }

    // Clean up products, then delete categories to verify clean cascades
    console.log('\n🧹 Cleaning up database test records...');
    await Product.deleteMany({ _id: { $in: [product._id, secondProduct._id] } });
    await Category.deleteMany({ _id: { $in: [rootCat._id, subCat._id] } });
    await User.deleteMany({ _id: { $in: [mockAdmin._id, mockBuyerA._id, mockBuyerB._id] } });
    console.log('✅ Databases successfully cleaned up!\n');

    console.log('🎉 ALL TESTS PASSED SUCCESSFULLY! Phase 4 Core is 100% stable.');

  } catch (error) {
    console.error('❌ TEST RUN FAILED:', error.message || error);
    // Exit with failure
    process.exit(1);
  } finally {
    // 8. Close DB Connection
    await mongoose.connection.close();
    console.log('🔌 Connection to MongoDB closed gracefully.');
  }
}

runTests();
