import mongoose, { Schema } from 'mongoose';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';

const userSchema = new Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true, // Optimizes search
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    avatar: {
      type: String, // Cloudinary URL
      default: 'https://res.cloudinary.com/demo/image/upload/v1312461204/sample.jpg',
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    refreshToken: {
      type: String,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    forgotPasswordToken: String,
    forgotPasswordExpiry: Date,
    avatarPublicId: {
      type: String, // To delete from Cloudinary later
    },
    addresses: [
      {
        addressLine1: { type: String, required: true },
        addressLine2: String,
        city: { type: String, required: true },
        state: { type: String, required: true },
        country: { type: String, required: true, default: 'India' },
        pinCode: { type: String, required: true },
        isDefault: { type: Boolean, default: false },
        label: { type: String, enum: ['Home', 'Work', 'Other'], default: 'Home' },
      },
    ],
  },
  {
    timestamps: true,
  }
);

/**
 * @desc    Mongoose Middleware: Hash password before saving
 * @why     Industry Standard: Never store plain text passwords.
 *          We only hash if the password field is modified.
 */
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;

  this.password = await bcrypt.hash(this.password, 10);
});

/**
 * @desc    Instance Method: Compare password
 */
userSchema.methods.isPasswordCorrect = async function (password) {
  return await bcrypt.compare(password, this.password);
};

/**
 * @desc    Instance Method: Generate Access Token
 */
userSchema.methods.generateAccessToken = function () {
  return jwt.sign(
    {
      _id: this._id,
      email: this.email,
      username: this.username,
      role: this.role,
    },
    process.env.ACCESS_TOKEN_SECRET,
    {
      expiresIn: process.env.ACCESS_TOKEN_EXPIRY,
    }
  );
};

/**
 * @desc    Instance Method: Generate Refresh Token
 */
userSchema.methods.generateRefreshToken = function () {
  return jwt.sign(
    {
      _id: this._id,
    },
    process.env.REFRESH_TOKEN_SECRET,
    {
      expiresIn: process.env.REFRESH_TOKEN_EXPIRY,
    }
  );
};

/**
 * @desc    Instance Method: Generate Forgot Password Token
 */
userSchema.methods.generateForgotPasswordToken = function () {
  // 1. Generate a random string
  const token = crypto.randomBytes(20).toString('hex');

  // 2. Hash the token and save to DB
  this.forgotPasswordToken = crypto.createHash('sha256').update(token).digest('hex');

  // 3. Set expiry (e.g., 15 minutes)
  this.forgotPasswordExpiry = Date.now() + 15 * 60 * 1000;

  return token;
};

export const User = mongoose.model('User', userSchema);
