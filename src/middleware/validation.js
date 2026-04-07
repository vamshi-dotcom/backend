const { body, validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

// Validation rules
exports.validateRegister = [
  body('name').notEmpty().withMessage('Name is required').trim(),
  body('email').isEmail().withMessage('Please provide a valid email'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  body('role').optional().isIn(['student', 'tutor']).withMessage('Role must be student or tutor'),
  body('phone')
    .optional({ checkFalsy: true })
    .isLength({ max: 20 })
    .withMessage('Phone number must be 20 characters or fewer'),
  body('city')
    .optional({ checkFalsy: true })
    .isLength({ max: 100 })
    .withMessage('City must be 100 characters or fewer'),
  body('state')
    .optional({ checkFalsy: true })
    .isLength({ max: 100 })
    .withMessage('County or state must be 100 characters or fewer'),
  body('country')
    .optional({ checkFalsy: true })
    .isLength({ max: 100 })
    .withMessage('Country must be 100 characters or fewer'),
  body('postcode')
    .optional({ checkFalsy: true })
    .matches(/^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i)
    .withMessage('Please provide a valid UK postcode')
];

exports.validateLogin = [
  body('email').isEmail().withMessage('Please provide a valid email'),
  body('password').notEmpty().withMessage('Password is required')
];

exports.validateBooking = [
  body('tutor_id').isInt().withMessage('Valid tutor ID is required'),
  body('subject_id').isInt().withMessage('Valid subject ID is required'),
  body('booking_date').isDate().withMessage('Valid date is required'),
  body('start_time').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid start time is required'),
  body('end_time').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid end time is required'),
  body('duration_hours').isFloat({ min: 0.5, max: 4 }).withMessage('Duration must be between 0.5 and 4 hours'),
  body('session_type').isIn(['online', 'in-person']).withMessage('Session type must be online or in-person')
];

exports.validateReview = [
  body('booking_id').isInt().withMessage('Valid booking ID is required'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('title').notEmpty().withMessage('Title is required').trim(),
  body('comment').notEmpty().withMessage('Comment is required').trim()
];

// Check validation result
exports.validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const messages = errors.array().map(err => err.msg);
    return next(new AppError(messages.join(', '), 400));
  }
  next();
};
