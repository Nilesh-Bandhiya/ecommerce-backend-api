import mongoose from 'mongoose';
import { DB_NAME } from '../constants.js';

/**
 * @desc    Connect to MongoDB
 */
const connectDB = async () => {
  try {
    const connectionInstance = await mongoose.connect(`${process.env.MONGODB_URI}/${DB_NAME}`);
    console.log(`\n MongoDB Connected! DB HOST: ${connectionInstance.connection.host}`);
  } catch (error) {
    console.error('MONGODB connection FAILED: ', error);
    process.exit(1); // Exit with failure
  }
};

export default connectDB;
