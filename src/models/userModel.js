const { query } = require('../config/database');
const bcrypt = require('bcryptjs');

const User = {
  // Create new user
  create: async (userData, executor = query) => {
    const { name, email, password, role, phone, city, state, country, postcode, avatar_url } = userData;
    const hashedPassword = await bcrypt.hash(password, 12);
    
    const sql = `INSERT INTO users (name, email, password, role, phone, city, state, country, postcode, avatar_url) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
    const result = await executor(sql, [
      name,
      email,
      hashedPassword,
      role || 'student',
      phone ?? null,
      city ?? null,
      state ?? null,
      country ?? null,
      postcode ?? null,
      avatar_url ?? null
    ]);
    return result.insertId;
  },

  // Find user by email
  findByEmail: async (email, includePassword = false) => {
    const sql = includePassword
      ? 'SELECT * FROM users WHERE email = ?'
      : 'SELECT id, name, email, role, phone, city, state, country, postcode, avatar_url, is_active, created_at FROM users WHERE email = ?';
    const users = await query(sql, [email]);
    return users[0];
  },

  // Find user by ID
  findById: async (id) => {
    const sql = 'SELECT id, name, email, role, phone, city, state, country, postcode, avatar_url, is_active, created_at FROM users WHERE id = ?';
    const users = await query(sql, [id]);
    return users[0];
  },

  // Update user
  update: async (id, updateData) => {
    const fields = [];
    const values = [];
    
    if (updateData.name !== undefined) {
      fields.push('name = ?');
      values.push(updateData.name);
    }
    if (updateData.phone !== undefined) {
      fields.push('phone = ?');
      values.push(updateData.phone);
    }
    if (updateData.city !== undefined) {
      fields.push('city = ?');
      values.push(updateData.city);
    }
    if (updateData.state !== undefined) {
      fields.push('state = ?');
      values.push(updateData.state);
    }
    if (updateData.country !== undefined) {
      fields.push('country = ?');
      values.push(updateData.country);
    }
    if (updateData.postcode !== undefined) {
      fields.push('postcode = ?');
      values.push(updateData.postcode);
    }
    if (updateData.avatar_url !== undefined) {
      fields.push('avatar_url = ?');
      values.push(updateData.avatar_url);
    }
    
    if (fields.length === 0) return null;
    
    values.push(id);
    const sql = `UPDATE users SET ${fields.join(', ')} WHERE id = ?`;
    await query(sql, values);
    return User.findById(id);
  },

  // Update password
  updatePassword: async (id, newPassword) => {
    const hashedPassword = await bcrypt.hash(newPassword, 12);
    const sql = 'UPDATE users SET password = ? WHERE id = ?';
    await query(sql, [hashedPassword, id]);
  },

  updateLastLogin: async (id) => {
    const sql = 'UPDATE users SET updated_at = NOW() WHERE id = ?';
    await query(sql, [id]);
  },

  // Verify password
  verifyPassword: async (plainPassword, hashedPassword) => {
    return await bcrypt.compare(plainPassword, hashedPassword);
  },

  // Get user stats
  getStats: async (userId, role) => {
    if (role === 'student') {
      const sql = `SELECT total_sessions, total_spent FROM students WHERE user_id = ?`;
      const stats = await query(sql, [userId]);
      return stats[0] || { total_sessions: 0, total_spent: 0 };
    } else if (role === 'tutor') {
      const sql = `SELECT total_students, total_hours, rating_avg, rating_count FROM tutors WHERE user_id = ?`;
      const stats = await query(sql, [userId]);
      return stats[0] || { total_students: 0, total_hours: 0, rating_avg: 0, rating_count: 0 };
    }
    return {};
  }
};

module.exports = User;
