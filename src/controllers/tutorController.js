const Tutor = require('../models/tutorModel');
const Subject = require('../models/subjectModel');
const Availability = require('../models/availabilityModel');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');

// Get all tutors
exports.getAllTutors = catchAsync(async (req, res, next) => {
  const { subject, city, minPrice, maxPrice, minRating, sortBy, sortOrder, page = 1, limit = 10 } = req.query;
  
  const filters = {
    subject,
    city,
    minPrice,
    maxPrice,
    minRating,
    sortBy: sortBy || 'rating',
    sortOrder: sortOrder || 'desc'
  };
  
  const result = await Tutor.getAll(filters, parseInt(page), parseInt(limit));
  
  res.status(200).json({
    status: 'success',
    data: result
  });
});

// Get top tutors
exports.getTopTutors = catchAsync(async (req, res, next) => {
  const limit = parseInt(req.query.limit) || 10;
  const tutors = await Tutor.getTopTutors(limit);
  
  res.status(200).json({
    status: 'success',
    data: { tutors }
  });
});

// Get tutor by ID
exports.getTutorById = catchAsync(async (req, res, next) => {
  const tutor = await Tutor.findById(req.params.id);
  
  if (!tutor) {
    return next(new AppError('Tutor not found', 404));
  }
  
  const subjects = await Tutor.getSubjects(req.params.id);
  const availability = await Tutor.getAvailability(req.params.id);
  const reviews = await require('../models/reviewModel').getByTutor(req.params.id, 1, 5);
  
  res.status(200).json({
    status: 'success',
    data: { tutor, subjects, availability, recentReviews: reviews.reviews }
  });
});

// Get my tutor profile
exports.getMyProfile = catchAsync(async (req, res, next) => {
  const tutor = await Tutor.findByUserId(req.user.id);
  
  if (!tutor) {
    return next(new AppError('Tutor profile not found', 404));
  }
  
  const subjects = await Tutor.getSubjects(tutor.id);
  const availability = await Tutor.getAvailability(tutor.id);
  
  res.status(200).json({
    status: 'success',
    data: { tutor, subjects, availability }
  });
});

// Update my tutor profile
exports.updateMyProfile = catchAsync(async (req, res, next) => {
  const tutor = await Tutor.findByUserId(req.user.id);
  
  if (!tutor) {
    return next(new AppError('Tutor profile not found', 404));
  }
  
  const { headline, bio, experience_years, hourly_rate, is_available } = req.body;
  
  const updatedTutor = await Tutor.update(tutor.id, {
    headline, bio, experience_years, hourly_rate, is_available
  });
  
  res.status(200).json({
    status: 'success',
    data: { tutor: updatedTutor }
  });
});

// Add subject to tutor
exports.addSubject = catchAsync(async (req, res, next) => {
  const tutor = await Tutor.findByUserId(req.user.id);
  
  if (!tutor) {
    return next(new AppError('Tutor profile not found', 404));
  }
  
  const { subject_id, experience_years, rate } = req.body;
  
  const subject = await Subject.findById(subject_id);
  if (!subject) {
    return next(new AppError('Subject not found', 404));
  }
  
  await Tutor.addSubject(tutor.id, subject_id, experience_years || 0, rate || null);
  
  res.status(200).json({
    status: 'success',
    message: 'Subject added successfully'
  });
});

// Remove subject from tutor
exports.removeSubject = catchAsync(async (req, res, next) => {
  const tutor = await Tutor.findByUserId(req.user.id);
  
  if (!tutor) {
    return next(new AppError('Tutor profile not found', 404));
  }
  
  await Tutor.removeSubject(tutor.id, req.params.subjectId);
  
  res.status(200).json({
    status: 'success',
    message: 'Subject removed successfully'
  });
});

// Get my availability
exports.getMyAvailability = catchAsync(async (req, res, next) => {
  const tutor = await Tutor.findByUserId(req.user.id);
  
  if (!tutor) {
    return next(new AppError('Tutor profile not found', 404));
  }
  
  const availability = await Tutor.getAvailability(tutor.id);
  
  res.status(200).json({
    status: 'success',
    data: { availability }
  });
});

// Add availability slot
exports.addAvailability = catchAsync(async (req, res, next) => {
  const tutor = await Tutor.findByUserId(req.user.id);
  
  if (!tutor) {
    return next(new AppError('Tutor profile not found', 404));
  }
  
  const { day_of_week, start_time, end_time } = req.body;
  
  await Availability.add(tutor.id, day_of_week, start_time, end_time);
  
  res.status(200).json({
    status: 'success',
    message: 'Availability slot added successfully'
  });
});

// Delete availability slot
exports.deleteAvailability = catchAsync(async (req, res, next) => {
  const tutor = await Tutor.findByUserId(req.user.id);
  
  if (!tutor) {
    return next(new AppError('Tutor profile not found', 404));
  }
  
  await Availability.delete(req.params.id, tutor.id);
  
  res.status(200).json({
    status: 'success',
    message: 'Availability slot deleted successfully'
  });
});

// Search tutors
exports.searchTutors = catchAsync(async (req, res, next) => {
  const { q, page = 1, limit = 10 } = req.query;
  
  if (!q) {
    return next(new AppError('Please provide a search term', 400));
  }
  
  const tutors = await Tutor.search(q, parseInt(page), parseInt(limit));
  
  res.status(200).json({
    status: 'success',
    data: { tutors }
  });
});