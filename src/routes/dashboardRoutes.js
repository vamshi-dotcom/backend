const express = require('express');
const { protect } = require('../middleware/auth');
const {
  getStats,
  getRecentActivity,
  getUpcomingBookings
} = require('../controllers/dashboardController');

const router = express.Router();

router.use(protect);
router.get('/stats', getStats);
router.get('/activity', getRecentActivity);
router.get('/upcoming', getUpcomingBookings);

module.exports = router;