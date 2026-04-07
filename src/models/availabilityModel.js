const { query } = require('../config/database');

const Availability = {
  // Get tutor availability
  getByTutor: async (tutorId) => {
    const sql = `SELECT * FROM availability WHERE tutor_id = ? ORDER BY FIELD(day_of_week, 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'), start_time`;
    return await query(sql, [tutorId]);
  },

  // Get availability for specific day
  getByDay: async (tutorId, dayOfWeek) => {
    const sql = `SELECT * FROM availability WHERE tutor_id = ? AND day_of_week = ? ORDER BY start_time`;
    return await query(sql, [tutorId, dayOfWeek]);
  },

  // Add availability slot
  add: async (tutorId, dayOfWeek, startTime, endTime) => {
    // Check if slot already exists
    const checkSql = `SELECT id FROM availability WHERE tutor_id = ? AND day_of_week = ? AND start_time = ? AND end_time = ?`;
    const existing = await query(checkSql, [tutorId, dayOfWeek, startTime, endTime]);
    
    if (existing.length > 0) {
      return existing[0].id;
    }
    
    const sql = `INSERT INTO availability (tutor_id, day_of_week, start_time, end_time) VALUES (?, ?, ?, ?)`;
    const result = await query(sql, [tutorId, dayOfWeek, startTime, endTime]);
    return result.insertId;
  },

  // Add multiple availability slots
  addMultiple: async (tutorId, slots) => {
    const results = [];
    for (const slot of slots) {
      const id = await Availability.add(tutorId, slot.day, slot.start_time, slot.end_time);
      results.push(id);
    }
    return results;
  },

  // Delete availability slot
  delete: async (id, tutorId) => {
    const sql = `DELETE FROM availability WHERE id = ? AND tutor_id = ?`;
    await query(sql, [id, tutorId]);
    return true;
  },

  // Delete all slots for a day
  deleteByDay: async (tutorId, dayOfWeek) => {
    const sql = `DELETE FROM availability WHERE tutor_id = ? AND day_of_week = ?`;
    await query(sql, [tutorId, dayOfWeek]);
    return true;
  },

  // Mark slot as booked
  markBooked: async (id, isBooked = true) => {
    const sql = `UPDATE availability SET is_booked = ? WHERE id = ?`;
    await query(sql, [isBooked, id]);
  },

  // Get available slots for a date
  getAvailableSlots: async (tutorId, date) => {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayOfWeek = days[new Date(date).getDay()];
    
    const sql = `SELECT * FROM availability WHERE tutor_id = ? AND day_of_week = ? AND is_booked = 0 ORDER BY start_time`;
    const slots = await query(sql, [tutorId, dayOfWeek]);
    
    // Check if slots are already booked in bookings table
    const bookingSql = `SELECT start_time, end_time FROM bookings 
                        WHERE tutor_id = ? AND booking_date = ? AND status IN ('confirmed', 'pending')`;
    const bookedSlots = await query(bookingSql, [tutorId, date]);
    
    const bookedTimes = bookedSlots.map(slot => ({
      start: slot.start_time,
      end: slot.end_time
    }));
    
    // Filter out booked slots
    const availableSlots = slots.filter(slot => {
      return !bookedTimes.some(booked => 
        booked.start === slot.start_time && booked.end === slot.end_time
      );
    });
    
    return availableSlots;
  }
};

module.exports = Availability;