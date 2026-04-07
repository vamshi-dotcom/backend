const { query } = require('../config/database');

const Subject = {
  // Get all subjects
  getAll: async () => {
    const sql = 'SELECT * FROM subjects ORDER BY name';
    return await query(sql);
  },

  // Get subject by ID
  findById: async (id) => {
    const sql = 'SELECT * FROM subjects WHERE id = ?';
    const subjects = await query(sql, [id]);
    return subjects[0];
  },

  // Get subject by name
  findByName: async (name) => {
    const sql = 'SELECT * FROM subjects WHERE name = ?';
    const subjects = await query(sql, [name]);
    return subjects[0];
  },

  // Create subject
  create: async (name, category) => {
    const sql = 'INSERT INTO subjects (name, category) VALUES (?, ?)';
    const result = await query(sql, [name, category]);
    return result.insertId;
  },

  // Get subjects by tutor
  getByTutor: async (tutorId) => {
    const sql = `SELECT s.*, ts.experience_years, ts.rate 
                 FROM subjects s 
                 JOIN tutor_subjects ts ON s.id = ts.subject_id 
                 WHERE ts.tutor_id = ?`;
    return await query(sql, [tutorId]);
  },

  // Get subjects by student interest
  getByStudent: async (studentId) => {
    const sql = `SELECT s.* FROM subjects s 
                 JOIN student_interests si ON s.id = si.subject_id 
                 WHERE si.student_id = ?`;
    return await query(sql, [studentId]);
  },

  // Get popular subjects
  getPopular: async (limit = 10) => {
    const sql = `SELECT s.*, COUNT(ts.tutor_id) as tutor_count 
                 FROM subjects s 
                 LEFT JOIN tutor_subjects ts ON s.id = ts.subject_id 
                 GROUP BY s.id 
                 ORDER BY tutor_count DESC 
                 LIMIT ?`;
    return await query(sql, [limit]);
  },

  // Update subject
  update: async (id, name, category) => {
    const sql = 'UPDATE subjects SET name = ?, category = ? WHERE id = ?';
    await query(sql, [name, category, id]);
    return Subject.findById(id);
  },

  // Delete subject
  delete: async (id) => {
    const sql = 'DELETE FROM subjects WHERE id = ?';
    await query(sql, [id]);
    return true;
  }
};

module.exports = Subject;