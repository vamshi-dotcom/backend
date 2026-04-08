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

const Booking = {
  // Generate unique booking number
  generateBookingNumber: () => {
    const prefix = 'BK';
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${prefix}${timestamp}${random}`;
  },

  // Create booking
  create: async (bookingData) => {
    const {
      student_id,
      tutor_id,
      subject_id,
      booking_date,
      start_time,
      end_time,
      duration_hours,
      amount,
      session_type,
      notes
    } = bookingData;
    
    const booking_number = Booking.generateBookingNumber();
    
    const sql = `INSERT INTO bookings (booking_number, student_id, tutor_id, subject_id, booking_date, 
                 start_time, end_time, duration_hours, amount, session_type, notes, status, payment_status) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending')`;
    
    const result = await query(sql, [booking_number, student_id, tutor_id, subject_id, booking_date, 
                                     start_time, end_time, duration_hours, amount, session_type, notes]);
    return result.insertId;
  },

  // Get booking by ID
  findById: async (id) => {
    const sql = `SELECT b.*, 
                 s.user_id as student_user_id, stu.name as student_name,
                 t.user_id as tutor_user_id, tu.name as tutor_name,
                 sub.name as subject_name
                 FROM bookings b
                 JOIN students s ON b.student_id = s.id
                 JOIN users stu ON s.user_id = stu.id
                 JOIN tutors t ON b.tutor_id = t.id
                 JOIN users tu ON t.user_id = tu.id
                 JOIN subjects sub ON b.subject_id = sub.id
                 WHERE b.id = ?`;
    const bookings = await query(sql, [id]);
    return bookings[0];
  },

  // Get booking by number
  findByNumber: async (bookingNumber) => {
    const sql = `SELECT b.*, 
                 s.user_id as student_user_id, stu.name as student_name, stu.email as student_email, stu.phone as student_phone,
                 t.user_id as tutor_user_id, tu.name as tutor_name, tu.email as tutor_email, tu.phone as tutor_phone,
                 sub.name as subject_name
                 FROM bookings b
                 JOIN students s ON b.student_id = s.id
                 JOIN users stu ON s.user_id = stu.id
                 JOIN tutors t ON b.tutor_id = t.id
                 JOIN users tu ON t.user_id = tu.id
                 JOIN subjects sub ON b.subject_id = sub.id
                 WHERE b.booking_number = ?`;
    const bookings = await query(sql, [bookingNumber]);
    return bookings[0];
  },

  // Get student bookings
  getStudentBookings: async (studentId, status = null, page = 1, limit = 10) => {
    const { page: safePage, limit: safeLimit, offset } = normalizePagination(page, limit);
    let sql = `SELECT b.*,
               tu.name as tutor_name,
               b.tutor_id as tutor_id,
               tu.id as tutor_user_id,
               sub.name as subject_name,
               COALESCE(ts.rate, t.hourly_rate, 0) as display_hourly_rate,
               COALESCE(NULLIF(b.amount, 0), ROUND(COALESCE(ts.rate, t.hourly_rate, 0) * b.duration_hours, 2)) as display_amount
               FROM bookings b
               JOIN tutors t ON b.tutor_id = t.id
               JOIN users tu ON t.user_id = tu.id
               JOIN subjects sub ON b.subject_id = sub.id
               LEFT JOIN tutor_subjects ts ON ts.tutor_id = b.tutor_id AND ts.subject_id = b.subject_id
               WHERE b.student_id = ?`;
    const params = [studentId];
    
    if (status) {
      sql += ` AND b.status = ?`;
      params.push(status);
    }
    
    sql += ` ORDER BY b.booking_date DESC, b.start_time DESC LIMIT ${safeLimit} OFFSET ${offset}`;
    
    const bookings = await query(sql, params);
    
    // Get total count
    let countSql = `SELECT COUNT(*) as total FROM bookings WHERE student_id = ?`;
    const countParams = [studentId];
    if (status) {
      countSql += ` AND status = ?`;
      countParams.push(status);
    }
    const countResult = await query(countSql, countParams);
    
    return {
      bookings,
      total: countResult[0].total,
      page: safePage,
      totalPages: Math.ceil(countResult[0].total / safeLimit)
    };
  },

  // Get tutor bookings
  getTutorBookings: async (tutorId, status = null, page = 1, limit = 10) => {
    const { page: safePage, limit: safeLimit, offset } = normalizePagination(page, limit);
    let sql = `SELECT b.*,
               stu.name as student_name,
               b.student_id as student_id,
               stu.id as student_user_id,
               sub.name as subject_name,
               COALESCE(ts.rate, t.hourly_rate, 0) as display_hourly_rate,
               COALESCE(NULLIF(b.amount, 0), ROUND(COALESCE(ts.rate, t.hourly_rate, 0) * b.duration_hours, 2)) as display_amount
               FROM bookings b
               JOIN tutors t ON b.tutor_id = t.id
               JOIN students s ON b.student_id = s.id
               JOIN users stu ON s.user_id = stu.id
               JOIN subjects sub ON b.subject_id = sub.id
               LEFT JOIN tutor_subjects ts ON ts.tutor_id = b.tutor_id AND ts.subject_id = b.subject_id
               WHERE b.tutor_id = ?`;
    const params = [tutorId];
    
    if (status) {
      sql += ` AND b.status = ?`;
      params.push(status);
    }
    
    sql += ` ORDER BY b.booking_date DESC, b.start_time DESC LIMIT ${safeLimit} OFFSET ${offset}`;
    
    const bookings = await query(sql, params);
    
    // Get total count
    let countSql = `SELECT COUNT(*) as total FROM bookings WHERE tutor_id = ?`;
    const countParams = [tutorId];
    if (status) {
      countSql += ` AND status = ?`;
      countParams.push(status);
    }
    const countResult = await query(countSql, countParams);
    
    return {
      bookings,
      total: countResult[0].total,
      page: safePage,
      totalPages: Math.ceil(countResult[0].total / safeLimit)
    };
  },

  // Update booking status
  updateStatus: async (id, status, cancelledBy = null, cancellationReason = null) => {
    let sql = `UPDATE bookings SET status = ?`;
    const params = [status];
    
    if (status === 'cancelled') {
      sql += `, cancelled_by = ?, cancellation_reason = ?, cancelled_at = NOW()`;
      params.push(cancelledBy, cancellationReason);
    } else if (status === 'confirmed') {
      sql += `, accepted_at = NOW()`;
    }
    
    sql += ` WHERE id = ?`;
    params.push(id);
    
    await query(sql, params);
    return Booking.findById(id);
  },

  // Update payment status
  updatePayment: async (id, paymentStatus, paymentMethod, transactionId) => {
    const sql = `UPDATE bookings SET payment_status = ?, payment_method = ?, transaction_id = ?, paid_at = NOW() WHERE id = ?`;
    await query(sql, [paymentStatus, paymentMethod, transactionId, id]);
  },

  respondToBooking: async (id, responseData) => {
    const {
      status,
      meeting_platform,
      meeting_link,
      location_address,
      cancellation_reason
    } = responseData;

    if (status === 'confirmed') {
      const sql = `UPDATE bookings
                   SET status = 'confirmed',
                       meeting_platform = ?,
                       meeting_link = ?,
                       location_address = ?,
                       accepted_at = NOW()
                   WHERE id = ?`;
      await query(sql, [
        meeting_platform ?? null,
        meeting_link ?? null,
        location_address ?? null,
        id
      ]);
    } else if (status === 'cancelled') {
      const sql = `UPDATE bookings
                   SET status = 'cancelled',
                       cancelled_by = 'tutor',
                       cancellation_reason = ?,
                       cancelled_at = NOW()
                   WHERE id = ?`;
      await query(sql, [cancellation_reason || 'Declined by tutor', id]);
    }

    return Booking.findById(id);
  },

  // Confirm booking
  confirm: async (id) => {
    await query(`UPDATE bookings SET status = 'confirmed' WHERE id = ?`, [id]);
    return Booking.findById(id);
  },

  // Complete booking
  complete: async (id) => {
    await transaction(async (connection) => {
      // Update booking
      await connection.execute(`UPDATE bookings SET status = 'completed', attended = 1 WHERE id = ?`, [id]);
      
      // Get booking details
      const [booking] = await connection.execute(`SELECT * FROM bookings WHERE id = ?`, [id]);
      
      // Update tutor stats
      await connection.execute(`UPDATE tutors SET total_hours = total_hours + ? WHERE id = ?`, 
                               [booking[0].duration_hours, booking[0].tutor_id]);
      
      // Update student stats
      await connection.execute(`UPDATE students SET total_sessions = total_sessions + 1, total_spent = total_spent + ? WHERE id = ?`, 
                               [booking[0].amount, booking[0].student_id]);
    });
    
    return Booking.findById(id);
  },

  // Check availability
  checkAvailability: async (tutorId, bookingDate, startTime, endTime) => {
    const sql = `SELECT COUNT(*) as count FROM bookings 
                 WHERE tutor_id = ? AND booking_date = ? AND status IN ('confirmed', 'pending', 'in-progress')
                 AND ((start_time <= ? AND end_time > ?) OR (start_time < ? AND end_time >= ?) OR (start_time >= ? AND end_time <= ?))`;
    const result = await query(sql, [tutorId, bookingDate, startTime, startTime, endTime, endTime, startTime, endTime]);
    return result[0].count === 0;
  },

  // Get upcoming bookings count
  getUpcomingCount: async (userId, role) => {
    const today = new Date().toISOString().split('T')[0];
    const now = new Date().toTimeString().slice(0, 5);
    
    let sql;
    let params;
    
    if (role === 'student') {
      sql = `SELECT COUNT(*) as count FROM bookings b 
             JOIN students s ON b.student_id = s.id 
             WHERE s.user_id = ? AND b.booking_date >= ? AND b.status = 'confirmed'`;
      params = [userId, today];
    } else {
      sql = `SELECT COUNT(*) as count FROM bookings b 
             JOIN tutors t ON b.tutor_id = t.id 
             WHERE t.user_id = ? AND b.booking_date >= ? AND b.status = 'confirmed'`;
      params = [userId, today];
    }
    
    const result = await query(sql, params);
    return result[0].count;
  }
};

module.exports = Booking;
