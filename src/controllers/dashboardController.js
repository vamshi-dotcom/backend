const User = require('../models/userModel');
const Tutor = require('../models/tutorModel');
const Student = require('../models/studentModel');
const Booking = require('../models/bookingModel');
const catchAsync = require('../utils/catchAsync');

// Get dashboard stats
exports.getStats = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id);
  const stats = await User.getStats(req.user.id, user.role);
  
  let upcomingCount = 0;
  let subjects = [];
  if (user.role === 'student') {
    const student = await Student.findByUserId(req.user.id);
    if (student) {
      upcomingCount = await Booking.getUpcomingCount(req.user.id, 'student');
    }
  } else if (user.role === 'tutor') {
    const tutor = await Tutor.findByUserId(req.user.id);
    if (tutor) {
      upcomingCount = await Booking.getUpcomingCount(req.user.id, 'tutor');
      subjects = await Tutor.getSubjects(tutor.id);
    }
  }
  
  res.status(200).json({
    status: 'success',
    data: {
      ...stats,
      upcoming_bookings: upcomingCount,
      role: user.role,
      subjects
    }
  });
});

// Get recent activity
exports.getRecentActivity = catchAsync(async (req, res, next) => {
  const { limit = 10 } = req.query;
  
  let activities = [];
  
  if (req.user.role === 'student') {
    const student = await Student.findByUserId(req.user.id);
    if (student) {
      const result = await Booking.getStudentBookings(student.id, null, 1, parseInt(limit));
      activities = result.bookings.map(b => ({
        type: 'booking',
        title: `Booked session with ${b.tutor_name}`,
        date: b.booking_date,
        status: b.status,
        booking_id: b.id
      }));
    }
  } else if (req.user.role === 'tutor') {
    const tutor = await Tutor.findByUserId(req.user.id);
    if (tutor) {
      const result = await Booking.getTutorBookings(tutor.id, null, 1, parseInt(limit));
      activities = result.bookings.map(b => ({
        type: 'booking',
        title: `New booking from ${b.student_name}`,
        date: b.booking_date,
        status: b.status,
        booking_id: b.id
      }));
    }
  }
  
  res.status(200).json({
    status: 'success',
    data: { activities }
  });
});

// Get upcoming bookings
exports.getUpcomingBookings = catchAsync(async (req, res, next) => {
  let result;
  
  if (req.user.role === 'student') {
    const student = await Student.findByUserId(req.user.id);
    if (!student) {
      return res.status(200).json({ status: 'success', data: { bookings: [] } });
    }
    result = await Booking.getStudentBookings(student.id, 'confirmed', 1, 10);
  } else if (req.user.role === 'tutor') {
    const tutor = await Tutor.findByUserId(req.user.id);
    if (!tutor) {
      return res.status(200).json({ status: 'success', data: { bookings: [] } });
    }
    result = await Booking.getTutorBookings(tutor.id, 'confirmed', 1, 10);
  } else {
    result = { bookings: [] };
  }
  
  res.status(200).json({
    status: 'success',
    data: { bookings: result.bookings }
  });
});
