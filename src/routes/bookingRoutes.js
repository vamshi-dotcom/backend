const express = require('express');
const { protect, restrictTo } = require('../middleware/auth');
const { validateBooking, validate } = require('../middleware/validation');
const {
  createBooking,
  getMyBookings,
  getTutorBookings,
  getBookingById,
  cancelBooking,
  confirmPayment,
  respondToBooking,
  completeBooking,
  getUpcomingCount,
  checkAvailability
} = require('../controllers/bookingController');

const router = express.Router();

router.use(protect);

router.get('/check-availability', checkAvailability);
router.get('/upcoming-count', getUpcomingCount);
router.post('/', validateBooking, validate, createBooking);
router.get('/my-bookings', getMyBookings);
router.get('/tutor-bookings', restrictTo('tutor'), getTutorBookings);
router.get('/:id', getBookingById);
router.put('/:id/cancel', cancelBooking);
router.put('/:id/payment', confirmPayment);
router.put('/:id/respond', restrictTo('tutor'), respondToBooking);
router.put('/:id/complete', restrictTo('tutor'), completeBooking);

module.exports = router;
