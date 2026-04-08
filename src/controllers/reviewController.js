const Review = require('../models/reviewModel');
const Booking = require('../models/bookingModel');
const Tutor = require('../models/tutorModel');
const Student = require('../models/studentModel');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');

// Create review
exports.createReview = catchAsync(async (req, res, next) => {
  const student = await Student.findByUserId(req.user.id);
  
  if (!student) {
    return next(new AppError('Student profile not found', 404));
  }
  
  const { booking_id, rating, title, comment, teaching_quality, communication, punctuality, value_for_money } = req.body;
  
  // One review per student per tutor, and only after a completed booking.
  const canReview = await Review.canReview(booking_id, student.id);
  if (!canReview) {
    return next(new AppError('You can only add one review per tutor, and only after a completed booking', 400));
  }
  
  // Get booking details
  const booking = await Booking.findById(booking_id);
  if (!booking) {
    return next(new AppError('Booking not found', 404));
  }
  
  // Create review
  await Review.create({
    booking_id,
    student_id: student.id,
    tutor_id: booking.tutor_id,
    rating,
    title,
    comment,
    teaching_quality,
    communication,
    punctuality,
    value_for_money
  });
  
  res.status(201).json({
    status: 'success',
    message: 'Review submitted successfully'
  });
});

// Get reviews for a tutor
exports.getTutorReviews = catchAsync(async (req, res, next) => {
  const { page = 1, limit = 10 } = req.query;
  const result = await Review.getByTutor(req.params.tutorId, parseInt(page), parseInt(limit));
  
  res.status(200).json({
    status: 'success',
    data: result
  });
});

// Get my reviews (as student)
exports.getMyReviews = catchAsync(async (req, res, next) => {
  const student = await Student.findByUserId(req.user.id);
  
  if (!student) {
    return next(new AppError('Student profile not found', 404));
  }
  
  const { page = 1, limit = 10 } = req.query;
  const result = await Review.getByStudent(student.id, parseInt(page), parseInt(limit));
  
  res.status(200).json({
    status: 'success',
    data: result
  });
});

// Update review
exports.updateReview = catchAsync(async (req, res, next) => {
  const student = await Student.findByUserId(req.user.id);
  
  if (!student) {
    return next(new AppError('Student profile not found', 404));
  }
  
  const review = await Review.findById(req.params.id);
  
  if (!review) {
    return next(new AppError('Review not found', 404));
  }
  
  if (review.student_id !== student.id) {
    return next(new AppError('You can only update your own reviews', 403));
  }
  
  const { rating, title, comment, teaching_quality, communication, punctuality, value_for_money } = req.body;
  
  await Review.update(req.params.id, {
    rating, title, comment, teaching_quality, communication, punctuality, value_for_money
  });
  
  res.status(200).json({
    status: 'success',
    message: 'Review updated successfully'
  });
});

// Delete review
exports.deleteReview = catchAsync(async (req, res, next) => {
  const student = await Student.findByUserId(req.user.id);
  
  if (!student) {
    return next(new AppError('Student profile not found', 404));
  }
  
  const review = await Review.findById(req.params.id);
  
  if (!review) {
    return next(new AppError('Review not found', 404));
  }
  
  if (review.student_id !== student.id && req.user.role !== 'admin') {
    return next(new AppError('You can only delete your own reviews', 403));
  }
  
  await Review.delete(req.params.id);
  
  res.status(200).json({
    status: 'success',
    message: 'Review deleted successfully'
  });
});

// Add tutor response to review
exports.addResponse = catchAsync(async (req, res, next) => {
  const tutor = await Tutor.findByUserId(req.user.id);
  
  if (!tutor) {
    return next(new AppError('Tutor profile not found', 404));
  }
  
  const review = await Review.findById(req.params.id);
  
  if (!review) {
    return next(new AppError('Review not found', 404));
  }
  
  if (review.tutor_id !== tutor.id) {
    return next(new AppError('You can only respond to reviews about yourself', 403));
  }
  
  const { response } = req.body;
  
  await Review.addResponse(req.params.id, response);
  
  res.status(200).json({
    status: 'success',
    message: 'Response added successfully'
  });
});

// Mark review as helpful
exports.markHelpful = catchAsync(async (req, res, next) => {
  await Review.markHelpful(req.params.id);
  
  res.status(200).json({
    status: 'success',
    message: 'Review marked as helpful'
  });
});
