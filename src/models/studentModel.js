const { query, transaction } = require('../config/database');

const Student = {
  // Create student profile
  create: async (userId, profileData = {}, executor = query) => {
    const { education_level, institution, preferred_mode, budget_min, budget_max } = profileData;
    const sql = `INSERT INTO students (user_id, education_level, institution, preferred_mode, budget_min, budget_max) 
                 VALUES (?, ?, ?, ?, ?, ?)`;
    const result = await executor(sql, [
      userId,
      education_level || null,
      institution || null,
      preferred_mode || 'both',
      budget_min ?? null,
      budget_max ?? null
    ]);
    return result.insertId;
  },

  // Get student by user ID
  findByUserId: async (userId) => {
    const sql = `SELECT s.*, u.name, u.email, u.phone, u.city, u.state, u.avatar_url 
                 FROM students s 
                 JOIN users u ON s.user_id = u.id 
                 WHERE s.user_id = ?`;
    const students = await query(sql, [userId]);
    return students[0];
  },

  // Get student by ID
  findById: async (id) => {
    const sql = `SELECT s.*, u.name, u.email, u.phone, u.city, u.state, u.avatar_url 
                 FROM students s 
                 JOIN users u ON s.user_id = u.id 
                 WHERE s.id = ?`;
    const students = await query(sql, [id]);
    return students[0];
  },

  // Update student profile
  update: async (id, updateData) => {
    const fields = [];
    const values = [];
    
    const allowedFields = ['education_level', 'institution', 'preferred_mode', 'budget_min', 'budget_max'];
    for (const field of allowedFields) {
      if (updateData[field] !== undefined) {
        fields.push(`${field} = ?`);
        values.push(updateData[field]);
      }
    }
    
    if (fields.length === 0) return null;
    
    values.push(id);
    const sql = `UPDATE students SET ${fields.join(', ')} WHERE id = ?`;
    await query(sql, values);
    return Student.findById(id);
  },

  // Add subject interest
  addInterest: async (studentId, subjectId) => {
    const sql = `INSERT IGNORE INTO student_interests (student_id, subject_id) VALUES (?, ?)`;
    await query(sql, [studentId, subjectId]);
  },

  // Remove subject interest
  removeInterest: async (studentId, subjectId) => {
    const sql = `DELETE FROM student_interests WHERE student_id = ? AND subject_id = ?`;
    await query(sql, [studentId, subjectId]);
  },

  // Get student interests
  getInterests: async (studentId) => {
    const sql = `SELECT s.* FROM subjects s 
                 JOIN student_interests si ON s.id = si.subject_id 
                 WHERE si.student_id = ?`;
    return await query(sql, [studentId]);
  },

  // Get enrolled tutors
  getEnrolledTutors: async (studentId) => {
    const sql = `SELECT DISTINCT t.*, u.name, u.city, u.avatar_url,
                 (SELECT COUNT(*) FROM bookings WHERE tutor_id = t.id AND student_id = ? AND status = 'completed') as sessions_count
                 FROM bookings b
                 JOIN tutors t ON b.tutor_id = t.id
                 JOIN users u ON t.user_id = u.id
                 WHERE b.student_id = ? AND b.status = 'completed'
                 ORDER BY sessions_count DESC`;
    return await query(sql, [studentId, studentId]);
  },

  // Update student stats
  updateStats: async (studentId) => {
    const sql = `UPDATE students s SET 
                 total_sessions = (SELECT COUNT(*) FROM bookings WHERE student_id = s.id AND status = 'completed'),
                 total_spent = (SELECT COALESCE(SUM(amount), 0) FROM bookings WHERE student_id = s.id AND status = 'completed')
                 WHERE s.id = ?`;
    await query(sql, [studentId]);
  }
};

module.exports = Student;
