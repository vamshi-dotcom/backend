const express = require('express');
const { protect, restrictTo } = require('../middleware/auth');
const {
  getAllTutors,
  getTopTutors,
  getTutorById,
  getMyProfile,
  updateMyProfile,
  addSubject,
  removeSubject,
  getMyAvailability,
  addAvailability,
  deleteAvailability,
  searchTutors
} = require('../controllers/tutorController');

const router = express.Router();

// Public routes
router.get('/', getAllTutors);
router.get('/top', getTopTutors);
router.get('/search', searchTutors);
router.get('/:id', getTutorById);

// Protected routes for tutors
router.use(protect);
router.get('/me/profile', restrictTo('tutor'), getMyProfile);
router.put('/me/profile', restrictTo('tutor'), updateMyProfile);
router.post('/me/subjects', restrictTo('tutor'), addSubject);
router.delete('/me/subjects/:subjectId', restrictTo('tutor'), removeSubject);
router.get('/me/availability', restrictTo('tutor'), getMyAvailability);
router.post('/me/availability', restrictTo('tutor'), addAvailability);
router.delete('/me/availability/:id', restrictTo('tutor'), deleteAvailability);

module.exports = router;