const { query, transaction } = require('../config/database');

const normalizePagination = (page = 1, limit = 10) => {
  const safePage = Number.isInteger(Number(page)) && Number(page) > 0 ? Number(page) : 1;
  const safeLimit = Number.isInteger(Number(limit)) && Number(limit) > 0 ? Number(limit) : 10;

  return {
    page: safePage,
    limit: safeLimit,
    offset: (safePage - 1) * safeLimit
  };
};

const Review = {
  // Create review
  create: async (reviewData) => {
    const {
      booking_id,
      student_id,
      tutor_id,
      rating,
      title,
      comment,
      teaching_quality,
      communication,
      punctuality,
      value_for_money
    } = reviewData;
    
    const sql = `INSERT INTO reviews (booking_id, student_id, tutor_id, rating, title, comment, 
                 teaching_quality, communication, punctuality, value_for_money) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
    
    const result = await query(sql, [booking_id, student_id, tutor_id, rating, title, comment,
                                     teaching_quality, communication, punctuality, value_for_money]);
    
    // Update booking feedback flag
    await query(`UPDATE bookings SET feedback_provided = 1 WHERE id = ?`, [booking_id]);
    
    // Update tutor rating
    const Tutor = require('./tutorModel');
    await Tutor.updateRating(tutor_id);
    
    return result.insertId;
  },

  // Get review by ID
  findById: async (id) => {
    const sql = `SELECT r.*, 
                 stu.name as student_name, r.student_id as student_id, stu.id as student_user_id,
                 tu.name as tutor_name, r.tutor_id as tutor_id, tu.id as tutor_user_id
                 FROM reviews r
                 JOIN students s ON r.student_id = s.id
                 JOIN users stu ON s.user_id = stu.id
                 JOIN tutors t ON r.tutor_id = t.id
                 JOIN users tu ON t.user_id = tu.id
                 WHERE r.id = ?`;
    const reviews = await query(sql, [id]);
    return reviews[0];
  },

  // Get reviews by tutor
  getByTutor: async (tutorId, page = 1, limit = 10) => {
    const { page: safePage, limit: safeLimit, offset } = normalizePagination(page, limit);
    const sql = `SELECT r.*, stu.name as student_name
                 FROM reviews r
                 JOIN students s ON r.student_id = s.id
                 JOIN users stu ON s.user_id = stu.id
                 WHERE r.tutor_id = ?
                 ORDER BY r.created_at DESC
                 LIMIT ${safeLimit} OFFSET ${offset}`;
    const reviews = await query(sql, [tutorId]);
    
    // Get rating distribution
    const distSql = `SELECT rating, COUNT(*) as count FROM reviews WHERE tutor_id = ? GROUP BY rating`;
    const distribution = await query(distSql, [tutorId]);
    
    const distObj = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    distribution.forEach(d => {
      distObj[d.rating] = d.count;
    });
    
    // Get total count
    const countSql = `SELECT COUNT(*) as total FROM reviews WHERE tutor_id = ?`;
    const countResult = await query(countSql, [tutorId]);
    
    return {
      reviews,
      distribution: distObj,
      total: countResult[0].total,
      page: safePage,
      totalPages: Math.ceil(countResult[0].total / safeLimit)
    };
  },

  // Get reviews by student
  getByStudent: async (studentId, page = 1, limit = 10) => {
    const { page: safePage, limit: safeLimit, offset } = normalizePagination(page, limit);
    const sql = `SELECT r.*, tu.name as tutor_name
                 FROM reviews r
                 JOIN tutors t ON r.tutor_id = t.id
                 JOIN users tu ON t.user_id = tu.id
                 WHERE r.student_id = ?
                 ORDER BY r.created_at DESC
                 LIMIT ${safeLimit} OFFSET ${offset}`;
    const reviews = await query(sql, [studentId]);
    
    const countSql = `SELECT COUNT(*) as total FROM reviews WHERE student_id = ?`;
    const countResult = await query(countSql, [studentId]);
    
    return {
      reviews,
      total: countResult[0].total,
      page: safePage,
      totalPages: Math.ceil(countResult[0].total / safeLimit)
    };
  },

  findByStudentAndTutor: async (studentId, tutorId) => {
    const sql = `SELECT r.*, tu.name as tutor_name
                 FROM reviews r
                 JOIN tutors t ON r.tutor_id = t.id
                 JOIN users tu ON t.user_id = tu.id
                 WHERE r.student_id = ? AND r.tutor_id = ?
                 ORDER BY r.created_at DESC
                 LIMIT 1`;
    const reviews = await query(sql, [studentId, tutorId]);
    return reviews[0];
  },

  // Update review
  update: async (id, updateData) => {
    const fields = [];
    const values = [];
    
    const allowedFields = ['rating', 'title', 'comment', 'teaching_quality', 'communication', 'punctuality', 'value_for_money'];
    for (const field of allowedFields) {
      if (updateData[field] !== undefined) {
        fields.push(`${field} = ?`);
        values.push(updateData[field]);
      }
    }
    
    if (fields.length === 0) return null;
    
    values.push(id);
    const sql = `UPDATE reviews SET ${fields.join(', ')} WHERE id = ?`;
    await query(sql, values);
    
    // Get the review to update tutor rating
    const review = await Review.findById(id);
    if (review) {
      const Tutor = require('./tutorModel');
      await Tutor.updateRating(review.tutor_id);
    }
    
    return Review.findById(id);
  },

  // Add tutor response
  addResponse: async (id, response) => {
    const sql = `UPDATE reviews SET tutor_response = ?, response_date = NOW() WHERE id = ?`;
    await query(sql, [response, id]);
    return Review.findById(id);
  },

  // Delete review
  delete: async (id) => {
    const review = await Review.findById(id);
    if (!review) return null;
    
    const tutorId = review.tutor_id;
    
    const sql = `DELETE FROM reviews WHERE id = ?`;
    await query(sql, [id]);
    
    // Update booking feedback flag
    await query(`UPDATE bookings SET feedback_provided = 0 WHERE id = ?`, [review.booking_id]);
    
    // Update tutor rating
    const Tutor = require('./tutorModel');
    await Tutor.updateRating(tutorId);
    
    return true;
  },

  // Mark as helpful
  markHelpful: async (id) => {
    const sql = `UPDATE reviews SET helpful_count = helpful_count + 1 WHERE id = ?`;
    await query(sql, [id]);
  },

  // Check if student can review
  canReview: async (bookingId, studentId) => {
    const sql = `SELECT b.id
                 FROM bookings b
                 WHERE b.id = ?
                   AND b.student_id = ?
                   AND b.status = 'completed'
                   AND NOT EXISTS (
                     SELECT 1
                     FROM reviews r
                     WHERE r.student_id = b.student_id
                       AND r.tutor_id = b.tutor_id
                   )`;
    const bookings = await query(sql, [bookingId, studentId]);
    return bookings.length > 0;
  }
};

module.exports = Review;
