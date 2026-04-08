const Booking = require('../models/bookingModel');
const Tutor = require('../models/tutorModel');
const Student = require('../models/studentModel');
const Subject = require('../models/subjectModel');
const Availability = require('../models/availabilityModel');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');

// Create booking
exports.createBooking = catchAsync(async (req, res, next) => {
  const student = await Student.findByUserId(req.user.id);
  
  if (!student) {
    return next(new AppError('Student profile not found', 404));
  }
  
  const { tutor_id, subject_id, booking_date, start_time, end_time, duration_hours, session_type, notes } = req.body;
  
  // Check tutor exists
  const tutor = await Tutor.findById(tutor_id);
  if (!tutor) {
    return next(new AppError('Tutor not found', 404));
  }
  
  // Check subject
  const subject = await Subject.findById(subject_id);
  if (!subject) {
    return next(new AppError('Subject not found', 404));
  }

  const tutorSubjects = await Tutor.getSubjects(tutor_id);
  const tutorSubject = tutorSubjects.find((item) => Number(item.id) === Number(subject_id));
  
  // Check availability
  const isAvailable = await Booking.checkAvailability(tutor_id, booking_date, start_time, end_time);
  if (!isAvailable) {
    return next(new AppError('Time slot is not available', 400));
  }
  
  // Calculate amount using subject-specific rate first, then tutor fallback
  const hourlyRate = Number(tutorSubject?.rate ?? tutor.starting_rate ?? tutor.hourly_rate ?? 0);
  const amount = hourlyRate * duration_hours;
  
  // Create booking
  const bookingId = await Booking.create({
    student_id: student.id,
    tutor_id,
    subject_id,
    booking_date,
    start_time,
    end_time,
    duration_hours,
    amount,
    session_type,
    notes
  });
  
  const booking = await Booking.findById(bookingId);
  
  res.status(201).json({
    status: 'success',
    data: { booking }
  });
});

// Get my bookings (as student)
exports.getMyBookings = catchAsync(async (req, res, next) => {
  const student = await Student.findByUserId(req.user.id);
  
  if (!student) {
    return next(new AppError('Student profile not found', 404));
  }
  
  const { status, page = 1, limit = 10 } = req.query;
  const result = await Booking.getStudentBookings(student.id, status, parseInt(page), parseInt(limit));
  
  res.status(200).json({
    status: 'success',
    data: result
  });
});

// Get tutor bookings (as tutor)
exports.getTutorBookings = catchAsync(async (req, res, next) => {
  const tutor = await Tutor.findByUserId(req.user.id);
  
  if (!tutor) {
    return next(new AppError('Tutor profile not found', 404));
  }
  
  const { status, page = 1, limit = 10 } = req.query;
  const result = await Booking.getTutorBookings(tutor.id, status, parseInt(page), parseInt(limit));
  
  res.status(200).json({
    status: 'success',
    data: result
  });
});

// Get booking by ID
exports.getBookingById = catchAsync(async (req, res, next) => {
  const booking = await Booking.findById(req.params.id);
  
  if (!booking) {
    return next(new AppError('Booking not found', 404));
  }
  
  // Check authorization
  const student = await Student.findByUserId(req.user.id);
  const tutor = await Tutor.findByUserId(req.user.id);
  
  if (booking.student_user_id !== req.user.id && booking.tutor_user_id !== req.user.id && req.user.role !== 'admin') {
    return next(new AppError('You are not authorized to view this booking', 403));
  }
  
  res.status(200).json({
    status: 'success',
    data: { booking }
  });
});

// Cancel booking
exports.cancelBooking = catchAsync(async (req, res, next) => {
  const booking = await Booking.findById(req.params.id);
  
  if (!booking) {
    return next(new AppError('Booking not found', 404));
  }
  
  // Check authorization
  const student = await Student.findByUserId(req.user.id);
  const tutor = await Tutor.findByUserId(req.user.id);
  
  let cancelledBy = null;
  if (booking.student_user_id === req.user.id) {
    cancelledBy = 'student';
  } else if (booking.tutor_user_id === req.user.id) {
    cancelledBy = 'tutor';
  } else if (req.user.role === 'admin') {
    cancelledBy = 'system';
  } else {
    return next(new AppError('You are not authorized to cancel this booking', 403));
  }
  
  const { reason } = req.body;
  
  await Booking.updateStatus(booking.id, 'cancelled', cancelledBy, reason);
  
  res.status(200).json({
    status: 'success',
    message: 'Booking cancelled successfully'
  });
});

// Confirm payment (simulate payment)
exports.confirmPayment = catchAsync(async (req, res, next) => {
  const booking = await Booking.findById(req.params.id);
  
  if (!booking) {
    return next(new AppError('Booking not found', 404));
  }
  
  // Check authorization
  if (booking.student_user_id !== req.user.id) {
    return next(new AppError('You are not authorized to confirm payment for this booking', 403));
  }
  
  const { payment_method, transaction_id } = req.body;
  
  await Booking.updatePayment(booking.id, 'completed', payment_method, transaction_id);
  
  res.status(200).json({
    status: 'success',
    message: 'Payment confirmed. Your booking is now waiting for tutor approval.'
  });
});

// Tutor accept or decline booking
exports.respondToBooking = catchAsync(async (req, res, next) => {
  const booking = await Booking.findById(req.params.id);

  if (!booking) {
    return next(new AppError('Booking not found', 404));
  }

  const tutor = await Tutor.findByUserId(req.user.id);
  if (!tutor || booking.tutor_id !== tutor.id) {
    return next(new AppError('Only the assigned tutor can respond to this booking', 403));
  }

  const { status, meeting_platform, meeting_link, location_address, cancellation_reason } = req.body;

  if (!['confirmed', 'cancelled'].includes(status)) {
    return next(new AppError('Status must be confirmed or cancelled', 400));
  }

  if (status === 'confirmed') {
    if (booking.status === 'pending' && booking.payment_status !== 'completed') {
      return next(new AppError('Payment must be completed before tutor confirmation', 400));
    }

    if (booking.session_type === 'in-person' && !location_address) {
      return next(new AppError('Location address is required for in-person sessions', 400));
    }

    if (booking.session_type === 'online') {
      if (!meeting_platform) {
        return next(new AppError('Meeting platform is required for online sessions', 400));
      }

      if (!meeting_link) {
        return next(new AppError('Meeting link is required for online sessions', 400));
      }
    }
  }

  const updatedBooking = await Booking.respondToBooking(booking.id, {
    status,
    meeting_platform,
    meeting_link,
    location_address,
    cancellation_reason
  });

  res.status(200).json({
    status: 'success',
    data: { booking: updatedBooking },
    message: status === 'confirmed' ? 'Booking accepted successfully' : 'Booking declined successfully'
  });
});

// Complete booking
exports.completeBooking = catchAsync(async (req, res, next) => {
  const booking = await Booking.findById(req.params.id);
  
  if (!booking) {
    return next(new AppError('Booking not found', 404));
  }
  
  // Check authorization (only tutor can complete)
  const tutor = await Tutor.findByUserId(req.user.id);
  if (booking.tutor_id !== tutor?.id) {
    return next(new AppError('Only the tutor can mark a session as completed', 403));
  }
  
  await Booking.complete(booking.id);
  
  res.status(200).json({
    status: 'success',
    message: 'Booking marked as completed'
  });
});

// Get upcoming count
exports.getUpcomingCount = catchAsync(async (req, res, next) => {
  const count = await Booking.getUpcomingCount(req.user.id, req.user.role);
  
  res.status(200).json({
    status: 'success',
    data: { count }
  });
});

// Check availability
exports.checkAvailability = catchAsync(async (req, res, next) => {
  const { tutor_id, date, start_time, end_time } = req.query;
  
  if (!tutor_id || !date || !start_time || !end_time) {
    return next(new AppError('Please provide tutor_id, date, start_time and end_time', 400));
  }
  
  const isAvailable = await Booking.checkAvailability(tutor_id, date, start_time, end_time);
  
  res.status(200).json({
    status: 'success',
    data: { isAvailable }
  });
});
