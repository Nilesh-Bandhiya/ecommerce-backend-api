# E-Commerce Backend API

A production-ready, scalable E-commerce Backend API built with Node.js, Express, and MongoDB, following the Clean Architecture and MVC patterns.

## 🚀 Features

- **Authentication & Authorization**: Secure JWT-based auth with Role-Based Access Control (Admin/User).
- **User Management**: Complete user profiles, secure password hashing (bcrypt).
- **Category & Product Management**: Deeply nested categories, product variants, and inventory management.
- **Advanced Filtering**: Product search, pagination, sorting, and price range filters.
- **Media Uploads**: Integrated with Cloudinary and Multer for efficient, cloud-based image hosting.
- **Error Handling**: Centralized error management system for consistent API responses.

## 🛠️ Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MongoDB & Mongoose
- **Security**: JWT, bcrypt, Helmet, CORS
- **File Uploads**: Multer, Cloudinary
- **Logging**: Morgan, Winston
- **Linting & Formatting**: ESLint, Prettier

## 📂 Architecture

This project follows the **MVC (Model-View-Controller)** pattern alongside **Clean Architecture** principles to ensure scalability and maintainability:

```text
src/
├── config/         # Database and third-party configuration
├── controllers/    # Request handlers and business logic
├── middlewares/    # Custom Express middlewares (Auth, Errors, Multer)
├── models/         # Mongoose schemas and database models
├── routes/         # API route definitions
├── utils/          # Reusable helper functions, Error & Response classes
├── app.js          # Express app setup and middleware configuration
└── server.js       # Entry point and server initialization
```

## ⚙️ Environment Variables

Create a `.env` file in the root directory based on the `.env.example` file:

```env
PORT=8000
MONGODB_URI=your_mongodb_connection_string
CORS_ORIGIN=*
ACCESS_TOKEN_SECRET=your_jwt_secret
ACCESS_TOKEN_EXPIRY=1d
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

## 🚀 Quick Start

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd ndeco
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Run the development server**
   ```bash
   npm run dev
   ```

## 📝 License

This project is licensed under the MIT License.
