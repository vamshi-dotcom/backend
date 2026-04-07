const Tutor = require('../models/tutorModel');
const Subject = require('../models/subjectModel');
const catchAsync = require('../utils/catchAsync');

// Global search
exports.globalSearch = catchAsync(async (req, res, next) => {
  const { q, type = 'all', page = 1, limit = 10 } = req.query;
  
  if (!q) {
    return res.status(200).json({
      status: 'success',
      data: { tutors: [], subjects: [] }
    });
  }
  
  let tutors = [];
  let subjects = [];
  
  if (type === 'all' || type === 'tutors') {
    tutors = await Tutor.search(q, parseInt(page), parseInt(limit));
  }
  
  if (type === 'all' || type === 'subjects') {
    const allSubjects = await Subject.getAll();
    subjects = allSubjects.filter(s => 
      s.name.toLowerCase().includes(q.toLowerCase())
    );
  }
  
  res.status(200).json({
    status: 'success',
    data: { tutors, subjects }
  });
});

// Get all subjects
exports.getSubjects = catchAsync(async (req, res, next) => {
  const subjects = await Subject.getAll();
  
  res.status(200).json({
    status: 'success',
    data: { subjects }
  });
});

// Get popular subjects
exports.getPopularSubjects = catchAsync(async (req, res, next) => {
  const limit = parseInt(req.query.limit) || 10;
  const subjects = await Subject.getPopular(limit);
  
  res.status(200).json({
    status: 'success',
    data: { subjects }
  });
});

// Get locations
exports.getLocations = catchAsync(async (req, res, next) => {
  const { query } = require('../config/database');
  
  const sql = `SELECT DISTINCT city, state FROM users WHERE city IS NOT NULL AND role != 'admin' ORDER BY city`;
  const locations = await query(sql);
  
  res.status(200).json({
    status: 'success',
    data: { locations }
  });
});

// Filter tutors with advanced options
exports.advancedFilter = catchAsync(async (req, res, next) => {
  const filters = req.body;
  const { page = 1, limit = 10 } = req.query;
  
  const result = await Tutor.getAll(filters, parseInt(page), parseInt(limit));
  
  res.status(200).json({
    status: 'success',
    data: result
  });
});