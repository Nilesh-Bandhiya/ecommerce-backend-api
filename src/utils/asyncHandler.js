/**
 * @desc    Wrapper function to catch errors in async express routes
 * @param   {Function} fn - The async function to be wrapped
 * @returns {Function} - Express middleware function
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export { asyncHandler };
