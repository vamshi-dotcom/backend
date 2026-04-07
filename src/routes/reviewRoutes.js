const express = require('express');
const { protect, restrictTo } = require('../middleware/auth');
const { validateReview, validate } = require('../middleware/validation');
const {
  createReview,
  getTutorReviews,
  getMyReviews,
  updateReview,
  deleteReview,
  addResponse,
  markHelpful
} = require('../controllers/reviewController');

const router = express.Router();

// Public routes
router.get('/tutor/:tutorId', getTutorReviews);
router.put('/:id/helpful', markHelpful);

// Protected routes
router.use(protect);
router.post('/', validateReview, validate, createReview);
router.get('/my-reviews', getMyReviews);
router.put('/:id', updateReview);
router.delete('/:id', deleteReview);
router.post('/:id/response', restrictTo('tutor'), addResponse);

module.exports = router;