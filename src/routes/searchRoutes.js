const express = require('express');
const {
  globalSearch,
  getSubjects,
  getPopularSubjects,
  getLocations,
  advancedFilter
} = require('../controllers/searchController');

const router = express.Router();

router.get('/', globalSearch);
router.get('/subjects', getSubjects);
router.get('/subjects/popular', getPopularSubjects);
router.get('/locations', getLocations);
router.post('/filter', advancedFilter);

module.exports = router;