import dotenv from 'dotenv';

// Load Environment Variables (Must be at the very top)
dotenv.config({
  path: './.env',
});

import connectDB from './config/db.js';
import { app } from './app.js';

const PORT = process.env.PORT || 5000;

/**
 * @desc    Start the server after DB connection
 */
connectDB()
  .then(() => {
    app.on('error', (error) => {
      console.error('Express App Error: ', error);
      throw error;
    });

    app.listen(PORT, () => {
      console.log(`\n 🚀 Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
      console.log(`Local: http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('MONGO DB connection failed !!! ', err);
  });
