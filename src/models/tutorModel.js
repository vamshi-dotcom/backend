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

const Tutor = {
  // Create tutor profile
  create: async (userId, profileData = {}, executor = query) => {
    const { headline, bio, experience_years, hourly_rate } = profileData;
    const sql = `INSERT INTO tutors (user_id, headline, bio, experience_years, hourly_rate) 
                 VALUES (?, ?, ?, ?, ?)`;
    const result = await executor(sql, [
      userId,
      headline || null,
      bio || null,
      experience_years ?? 0,
      hourly_rate ?? 0
    ]);
    return result.insertId;
  },

  // Get tutor by user ID
  findByUserId: async (userId) => {
    const sql = `SELECT t.*, u.name, u.email, u.phone, u.city, u.state, u.country, u.postcode, u.avatar_url,
                 (SELECT MIN(COALESCE(ts.rate, t.hourly_rate)) FROM tutor_subjects ts WHERE ts.tutor_id = t.id) as starting_rate
                 FROM tutors t 
                 JOIN users u ON t.user_id = u.id 
                 WHERE t.user_id = ?`;
    const tutors = await query(sql, [userId]);
    return tutors[0];
  },

  // Get tutor by ID
  findById: async (id) => {
    const sql = `SELECT t.*, u.name, u.email, u.phone, u.city, u.state, u.country, u.postcode, u.avatar_url,
                 (SELECT MIN(COALESCE(ts.rate, t.hourly_rate)) FROM tutor_subjects ts WHERE ts.tutor_id = t.id) as starting_rate
                 FROM tutors t 
                 JOIN users u ON t.user_id = u.id 
                 WHERE t.id = ?`;
    const tutors = await query(sql, [id]);
    return tutors[0];
  },

  // Update tutor profile
  update: async (id, updateData) => {
    const fields = [];
    const values = [];
    
    const allowedFields = ['headline', 'bio', 'experience_years', 'hourly_rate', 'is_available'];
    for (const field of allowedFields) {
      if (updateData[field] !== undefined) {
        fields.push(`${field} = ?`);
        values.push(updateData[field]);
      }
    }
    
    if (fields.length === 0) return null;
    
    values.push(id);
    const sql = `UPDATE tutors SET ${fields.join(', ')} WHERE id = ?`;
    await query(sql, values);
    return Tutor.findById(id);
  },

  // Get all tutors with filters
  getAll: async (filters = {}, page = 1, limit = 10) => {
    const { page: safePage, limit: safeLimit, offset } = normalizePagination(page, limit);
    let sql = `SELECT t.*, u.name, u.email, u.phone, u.city, u.state, u.country, u.postcode, u.avatar_url,
               (SELECT MIN(COALESCE(ts.rate, t.hourly_rate)) FROM tutor_subjects ts WHERE ts.tutor_id = t.id) as starting_rate,
               (SELECT GROUP_CONCAT(s.name) FROM tutor_subjects ts 
                JOIN subjects s ON ts.subject_id = s.id 
                WHERE ts.tutor_id = t.id) as subjects,
               (SELECT GROUP_CONCAT(CONCAT(s.name, '::', COALESCE(ts.rate, t.hourly_rate, 0)) SEPARATOR '||')
                FROM tutor_subjects ts
                JOIN subjects s ON ts.subject_id = s.id
                WHERE ts.tutor_id = t.id) as subject_rates
               FROM tutors t 
               JOIN users u ON t.user_id = u.id 
               WHERE u.role = 'tutor' AND t.is_available = 1`;
    
    const params = [];
    
    if (filters.subject) {
      sql += ` AND EXISTS (
        SELECT 1
        FROM tutor_subjects ts
        JOIN subjects s ON ts.subject_id = s.id
        WHERE ts.tutor_id = t.id AND (ts.subject_id = ? OR s.name = ?)
      )`;
      params.push(filters.subject);
      params.push(filters.subject);
    }
    
    if (filters.city) {
      sql += ` AND u.city = ?`;
      params.push(filters.city);
    }
    
    if (filters.minPrice) {
      sql += ` AND t.hourly_rate >= ?`;
      params.push(filters.minPrice);
    }
    
    if (filters.maxPrice) {
      sql += ` AND t.hourly_rate <= ?`;
      params.push(filters.maxPrice);
    }
    
    if (filters.minRating) {
      sql += ` AND t.rating_avg >= ?`;
      params.push(filters.minRating);
    }
    
    sql += ` ORDER BY ${filters.sortBy === 'price' ? 't.hourly_rate' : 't.rating_avg'} ${filters.sortOrder === 'asc' ? 'ASC' : 'DESC'}`;
    sql += ` LIMIT ${safeLimit} OFFSET ${offset}`;
    
    const tutors = await query(sql, params);
    
    // Get total count
    let countSql = `SELECT COUNT(*) as total FROM tutors t JOIN users u ON t.user_id = u.id WHERE u.role = 'tutor' AND t.is_available = 1`;
    const countParams = [];
    if (filters.subject) {
      countSql += ` AND EXISTS (
        SELECT 1
        FROM tutor_subjects ts
        JOIN subjects s ON ts.subject_id = s.id
        WHERE ts.tutor_id = t.id AND (ts.subject_id = ? OR s.name = ?)
      )`;
      countParams.push(filters.subject);
      countParams.push(filters.subject);
    }
    if (filters.city) {
      countSql += ` AND u.city = ?`;
      countParams.push(filters.city);
    }
    if (filters.minPrice) {
      countSql += ` AND t.hourly_rate >= ?`;
      countParams.push(filters.minPrice);
    }
    if (filters.maxPrice) {
      countSql += ` AND t.hourly_rate <= ?`;
      countParams.push(filters.maxPrice);
    }
    if (filters.minRating) {
      countSql += ` AND t.rating_avg >= ?`;
      countParams.push(filters.minRating);
    }
    const countResult = await query(countSql, countParams);
    
    return {
      tutors,
      total: countResult[0].total,
      page: safePage,
      totalPages: Math.ceil(countResult[0].total / safeLimit)
    };
  },

  // Get tutor subjects
  getSubjects: async (tutorId) => {
    const sql = `SELECT s.id, s.name, s.category, ts.experience_years, ts.rate 
                 FROM tutor_subjects ts 
                 JOIN subjects s ON ts.subject_id = s.id 
                 WHERE ts.tutor_id = ?`;
    return await query(sql, [tutorId]);
  },

  // Add subject to tutor
  addSubject: async (tutorId, subjectId, experience_years, rate) => {
    const sql = `INSERT INTO tutor_subjects (tutor_id, subject_id, experience_years, rate) 
                 VALUES (?, ?, ?, ?) 
                 ON DUPLICATE KEY UPDATE experience_years = ?, rate = ?`;
    await query(sql, [tutorId, subjectId, experience_years, rate, experience_years, rate]);
  },

  // Remove subject from tutor
  removeSubject: async (tutorId, subjectId) => {
    const sql = `DELETE FROM tutor_subjects WHERE tutor_id = ? AND subject_id = ?`;
    await query(sql, [tutorId, subjectId]);
  },

  // Update rating
  updateRating: async (tutorId) => {
    const sql = `SELECT AVG(rating) as avg_rating, COUNT(*) as count 
                 FROM reviews WHERE tutor_id = ?`;
    const result = await query(sql, [tutorId]);
    
    const avgRating = result[0].avg_rating || 0;
    const count = result[0].count;
    
    const updateSql = `UPDATE tutors SET rating_avg = ?, rating_count = ? WHERE id = ?`;
    await query(updateSql, [avgRating, count, tutorId]);
    
    return { avg_rating: avgRating, count };
  },

  // Get tutor availability
  getAvailability: async (tutorId) => {
    const sql = `SELECT * FROM availability WHERE tutor_id = ? ORDER BY FIELD(day_of_week, 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'), start_time`;
    return await query(sql, [tutorId]);
  },

  // Add availability slot
  addAvailability: async (tutorId, day_of_week, start_time, end_time) => {
    const sql = `INSERT INTO availability (tutor_id, day_of_week, start_time, end_time) 
                 VALUES (?, ?, ?, ?)`;
    await query(sql, [tutorId, day_of_week, start_time, end_time]);
  },

  // Delete availability slot
  deleteAvailability: async (availabilityId, tutorId) => {
    const sql = `DELETE FROM availability WHERE id = ? AND tutor_id = ?`;
    await query(sql, [availabilityId, tutorId]);
  },

  // Update tutor stats
  updateStats: async (tutorId) => {
    const sql = `UPDATE tutors t SET 
                 total_students = (SELECT COUNT(DISTINCT student_id) FROM bookings WHERE tutor_id = t.id AND status = 'completed'),
                 total_hours = (SELECT COALESCE(SUM(duration_hours), 0) FROM bookings WHERE tutor_id = t.id AND status = 'completed')
                 WHERE t.id = ?`;
    await query(sql, [tutorId]);
  },

  // Get top tutors
  getTopTutors: async (limit = 10) => {
    const safeLimit = Number.isInteger(Number(limit)) && Number(limit) > 0 ? Number(limit) : 10;
    const sql = `SELECT t.*, u.name, u.city, u.state, u.country, u.avatar_url,
                 (SELECT MIN(COALESCE(ts.rate, t.hourly_rate)) FROM tutor_subjects ts WHERE ts.tutor_id = t.id) as starting_rate,
                 (SELECT GROUP_CONCAT(s.name) FROM tutor_subjects ts
                  JOIN subjects s ON ts.subject_id = s.id
                  WHERE ts.tutor_id = t.id) as subjects,
                 (SELECT GROUP_CONCAT(CONCAT(s.name, '::', COALESCE(ts.rate, t.hourly_rate, 0)) SEPARATOR '||')
                  FROM tutor_subjects ts
                  JOIN subjects s ON ts.subject_id = s.id
                  WHERE ts.tutor_id = t.id) as subject_rates
                 FROM tutors t 
                 JOIN users u ON t.user_id = u.id 
                 WHERE u.role = 'tutor' AND t.is_available = 1
                 ORDER BY t.rating_avg DESC, t.rating_count DESC 
                 LIMIT ${safeLimit}`;
    return await query(sql);
  },

  // Search tutors
  search: async (searchTerm, page = 1, limit = 10) => {
    const { limit: safeLimit, offset } = normalizePagination(page, limit);
    const sql = `SELECT DISTINCT t.*, u.name, u.city, u.state, u.country, u.avatar_url,
                 (SELECT MIN(COALESCE(ts.rate, t.hourly_rate)) FROM tutor_subjects ts WHERE ts.tutor_id = t.id) as starting_rate,
                 (SELECT GROUP_CONCAT(s2.name) FROM tutor_subjects ts2
                  JOIN subjects s2 ON ts2.subject_id = s2.id
                  WHERE ts2.tutor_id = t.id) as subjects,
                 (SELECT GROUP_CONCAT(CONCAT(s2.name, '::', COALESCE(ts2.rate, t.hourly_rate, 0)) SEPARATOR '||')
                  FROM tutor_subjects ts2
                  JOIN subjects s2 ON ts2.subject_id = s2.id
                  WHERE ts2.tutor_id = t.id) as subject_rates
                 FROM tutors t 
                 JOIN users u ON t.user_id = u.id 
                 LEFT JOIN tutor_subjects ts ON t.id = ts.tutor_id 
                 LEFT JOIN subjects s ON ts.subject_id = s.id 
                 WHERE u.role = 'tutor' AND t.is_available = 1
                 AND (u.name LIKE ? OR t.headline LIKE ? OR s.name LIKE ?)
                 ORDER BY t.rating_avg DESC 
                 LIMIT ${safeLimit} OFFSET ${offset}`;
    const searchPattern = `%${searchTerm}%`;
    return await query(sql, [searchPattern, searchPattern, searchPattern]);
  }
};

module.exports = Tutor;
