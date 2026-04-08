const jwt = require('jsonwebtoken');
const { query, transaction } = require('../config/database');
const User = require('../models/userModel');
const Tutor = require('../models/tutorModel');
const Student = require('../models/studentModel');
const Subject = require('../models/subjectModel');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const { validateEmail, validatePassword } = require('../utils/validators');

// Generate JWT token
const signToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE
  });
};

// Send token response
const sendToken = (user, statusCode, res) => {
  const token = signToken(user.id);
  const { password, ...safeUser } = user;
  
  res.status(statusCode).json({
    status: 'success',
    token,
    data: { user: safeUser }
  });
};

// Register user
exports.register = catchAsync(async (req, res, next) => {
  const {
    name,
    email,
    password,
    role,
    phone,
    city,
    state,
    country,
    postcode,
    headline,
    bio,
    experience_years,
    hourly_rate,
    primary_subject_id
  } = req.body;
  const normalizedEmail = email?.toLowerCase().trim();
  const userRole = role || 'student';
  
  // Validate input
  if (!name || !email || !password) {
    return next(new AppError('Please provide name, email and password', 400));
  }
  
  if (!validateEmail(normalizedEmail)) {
    return next(new AppError('Please provide a valid email address', 400));
  }
  
  if (!validatePassword(password)) {
    return next(new AppError('Password must be at least 8 characters long', 400));
  }
  
  // Check if user exists
  const existingUser = await User.findByEmail(normalizedEmail);
  if (existingUser) {
    return next(new AppError('User already exists with this email', 400));
  }

  if (userRole === 'tutor') {
    const subject = await Subject.findById(primary_subject_id);
    if (!subject) {
      return next(new AppError('Selected tutor subject was not found', 400));
    }
  }
  
  const userId = await transaction(async (connection) => {
    const execute = async (sql, params = []) => {
      const [result] = await connection.execute(sql, params);
      return result;
    };

    const newUserId = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: userRole,
      phone,
      city,
      state,
      country: country || 'United Kingdom',
      postcode
    }, execute);

    if (userRole === 'tutor') {
      const tutorId = await Tutor.create(newUserId, {
        headline,
        bio,
        experience_years: Number(experience_years),
        hourly_rate: Number(hourly_rate)
      }, execute);

      await execute(
        `INSERT INTO tutor_subjects (tutor_id, subject_id, experience_years, rate)
         VALUES (?, ?, ?, ?)`,
        [tutorId, Number(primary_subject_id), Number(experience_years), Number(hourly_rate)]
      );
    } else {
      await Student.create(newUserId, {}, execute);
    }

    return newUserId;
  });
  
  // Get user data
  const user = await User.findById(userId);
  
  sendToken(user, 201, res);
});

// Login user
exports.login = catchAsync(async (req, res, next) => {
  const { email, password } = req.body;
  const normalizedEmail = email?.toLowerCase().trim();
  
  if (!email || !password) {
    return next(new AppError('Please provide email and password', 400));
  }
  
  const user = await User.findByEmail(normalizedEmail, true);
  
  if (!user || !(await User.verifyPassword(password, user.password))) {
    return next(new AppError('Invalid email or password', 401));
  }
  
  if (!user.is_active) {
    return next(new AppError('Your account has been deactivated', 401));
  }
  
  await User.updateLastLogin(user.id);
  
  // Get user data without password
  const userData = await User.findById(user.id);
  
  sendToken(userData, 200, res);
});

// Get current user
exports.getMe = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id);
  
  if (!user) {
    return next(new AppError('User not found', 404));
  }
  
  // Get role-specific profile
  let profile = null;
  if (user.role === 'tutor') {
    profile = await Tutor.findByUserId(user.id);
  } else if (user.role === 'student') {
    profile = await Student.findByUserId(user.id);
  }
  
  res.status(200).json({
    status: 'success',
    data: { user, profile }
  });
});

// Update profile
exports.updateProfile = catchAsync(async (req, res, next) => {
  const { name, phone, city, state, country, postcode, avatar_url } = req.body;
  
  const updatedUser = await User.update(req.user.id, {
    name, phone, city, state, country, postcode, avatar_url
  });
  
  res.status(200).json({
    status: 'success',
    data: { user: updatedUser }
  });
});

// Update password
exports.updatePassword = catchAsync(async (req, res, next) => {
  const { currentPassword, newPassword } = req.body;
  
  if (!currentPassword || !newPassword) {
    return next(new AppError('Please provide current and new password', 400));
  }
  
  // Get user with password
  const sql = 'SELECT * FROM users WHERE id = ?';
  const users = await query(sql, [req.user.id]);
  const user = users[0];
  
  if (!(await User.verifyPassword(currentPassword, user.password))) {
    return next(new AppError('Current password is incorrect', 401));
  }
  
  if (!validatePassword(newPassword)) {
    return next(new AppError('New password must be at least 8 characters long', 400));
  }
  
  await User.updatePassword(req.user.id, newPassword);
  
  res.status(200).json({
    status: 'success',
    message: 'Password updated successfully'
  });
});
