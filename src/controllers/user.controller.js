import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { User } from '../models/user.model.js';
import { uploadOnCloudinary, deleteFromCloudinary } from '../utils/cloudinary.js';

/**
 * @desc    Update account details (name and email)
 * @route   PATCH /api/v1/users/update-account
 * @access  Private
 */
const updateAccountDetails = asyncHandler(async (req, res) => {
  const { fullName, email } = req.body;

  if (!fullName || !email) {
    throw new ApiError(400, 'All fields are required');
  }

  const user = await User.findByIdAndUpdate(
    req.user?._id,
    {
      $set: {
        fullName,
        email,
      },
    },
    { new: true }
  ).select('-password');

  return res
    .status(200)
    .json(new ApiResponse(200, user, 'Account details updated successfully'));
});

/**
 * @desc    Update user avatar
 * @route   PATCH /api/v1/users/avatar
 * @access  Private
 */
const updateUserAvatar = asyncHandler(async (req, res) => {
  const avatarLocalPath = req.file?.path;

  if (!avatarLocalPath) {
    throw new ApiError(400, 'Avatar file is missing');
  }

  // 1. Upload to Cloudinary
  const avatar = await uploadOnCloudinary(avatarLocalPath);

  if (!avatar.url) {
    throw new ApiError(400, 'Error while uploading avatar');
  }

  // 2. Delete old avatar from Cloudinary if it exists
  const user = await User.findById(req.user?._id);
  if (user.avatarPublicId) {
    await deleteFromCloudinary(user.avatarPublicId);
  }

  // 3. Update DB
  const updatedUser = await User.findByIdAndUpdate(
    req.user?._id,
    {
      $set: {
        avatar: avatar.url,
        avatarPublicId: avatar.public_id,
      },
    },
    { new: true }
  ).select('-password');

  return res
    .status(200)
    .json(new ApiResponse(200, updatedUser, 'Avatar image updated successfully'));
});

/**
 * @desc    Add new address
 * @route   POST /api/v1/users/address
 * @access  Private
 */
const addAddress = asyncHandler(async (req, res) => {
  const { addressLine1, addressLine2, city, state, country, pinCode, label, isDefault } = req.body;

  if ([addressLine1, city, state, country, pinCode].some((field) => field?.trim() === '')) {
    throw new ApiError(400, 'All required address fields must be filled');
  }

  const user = await User.findById(req.user?._id);

  // If this is the first address, make it default
  const makeDefault = user.addresses.length === 0 ? true : isDefault;

  // If new address is default, unset other defaults
  if (makeDefault) {
    user.addresses.forEach((addr) => (addr.isDefault = false));
  }

  user.addresses.push({
    addressLine1,
    addressLine2,
    city,
    state,
    country,
    pinCode,
    label,
    isDefault: makeDefault,
  });

  await user.save();

  return res.status(200).json(new ApiResponse(200, user.addresses, 'Address added successfully'));
});

export { updateAccountDetails, updateUserAvatar, addAddress };
