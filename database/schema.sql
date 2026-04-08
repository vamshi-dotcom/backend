-- Create database
CREATE DATABASE IF NOT EXISTS local_tutor_zone;
USE local_tutor_zone;

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role ENUM('student', 'tutor', 'admin') DEFAULT 'student',
    phone VARCHAR(20),
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100) DEFAULT 'United Kingdom',
    postcode VARCHAR(20),
    avatar_url TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email (email),
    INDEX idx_role (role)
);

-- Update existing databases to support UK-style address fields
ALTER TABLE users MODIFY COLUMN phone VARCHAR(20);
ALTER TABLE users ADD COLUMN IF NOT EXISTS country VARCHAR(100) DEFAULT 'United Kingdom' AFTER state;
ALTER TABLE users ADD COLUMN IF NOT EXISTS postcode VARCHAR(20) AFTER country;

-- Tutors table
CREATE TABLE IF NOT EXISTS tutors (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    headline VARCHAR(200),
    bio TEXT,
    experience_years INT DEFAULT 0,
    hourly_rate DECIMAL(10,2) DEFAULT 0,
    rating_avg DECIMAL(3,2) DEFAULT 0,
    rating_count INT DEFAULT 0,
    total_students INT DEFAULT 0,
    total_hours INT DEFAULT 0,
    is_available BOOLEAN DEFAULT TRUE,
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_rating (rating_avg),
    INDEX idx_hourly_rate (hourly_rate),
    INDEX idx_is_available (is_available)
);

-- Students table
CREATE TABLE IF NOT EXISTS students (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    education_level VARCHAR(50),
    institution VARCHAR(200),
    preferred_mode ENUM('online', 'in-person', 'both') DEFAULT 'both',
    budget_min DECIMAL(10,2),
    budget_max DECIMAL(10,2),
    total_spent DECIMAL(10,2) DEFAULT 0,
    total_sessions INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id)
);

-- Subjects table
CREATE TABLE IF NOT EXISTS subjects (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) UNIQUE NOT NULL,
    category VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tutor Subjects (Many-to-Many)
CREATE TABLE IF NOT EXISTS tutor_subjects (
    tutor_id INT NOT NULL,
    subject_id INT NOT NULL,
    experience_years INT DEFAULT 0,
    rate DECIMAL(10,2),
    PRIMARY KEY (tutor_id, subject_id),
    FOREIGN KEY (tutor_id) REFERENCES tutors(id) ON DELETE CASCADE,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

-- Student Interests
CREATE TABLE IF NOT EXISTS student_interests (
    student_id INT NOT NULL,
    subject_id INT NOT NULL,
    PRIMARY KEY (student_id, subject_id),
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

-- Availability table
CREATE TABLE IF NOT EXISTS availability (
    id INT PRIMARY KEY AUTO_INCREMENT,
    tutor_id INT NOT NULL,
    day_of_week ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday') NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    is_booked BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (tutor_id) REFERENCES tutors(id) ON DELETE CASCADE,
    INDEX idx_tutor_day (tutor_id, day_of_week)
);

-- Bookings table
CREATE TABLE IF NOT EXISTS bookings (
    id INT PRIMARY KEY AUTO_INCREMENT,
    booking_number VARCHAR(20) UNIQUE NOT NULL,
    student_id INT NOT NULL,
    tutor_id INT NOT NULL,
    subject_id INT NOT NULL,
    booking_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    duration_hours DECIMAL(4,2) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    session_type ENUM('online', 'in-person') NOT NULL,
    meeting_platform VARCHAR(50),
    meeting_link TEXT,
    location_address TEXT,
    status ENUM('pending', 'confirmed', 'in-progress', 'completed', 'cancelled') DEFAULT 'pending',
    notes TEXT,
    cancellation_reason TEXT,
    cancelled_by ENUM('student', 'tutor', 'system'),
    cancelled_at TIMESTAMP NULL,
    accepted_at TIMESTAMP NULL,
    payment_status ENUM('pending', 'completed', 'failed', 'refunded') DEFAULT 'pending',
    payment_method ENUM('card', 'upi', 'netbanking'),
    transaction_id VARCHAR(100),
    paid_at TIMESTAMP NULL,
    attended BOOLEAN DEFAULT FALSE,
    feedback_provided BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    FOREIGN KEY (tutor_id) REFERENCES tutors(id) ON DELETE CASCADE,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
    INDEX idx_student (student_id),
    INDEX idx_tutor (tutor_id),
    INDEX idx_status (status),
    INDEX idx_booking_date (booking_date),
    INDEX idx_booking_number (booking_number)
);

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS meeting_platform VARCHAR(50) AFTER session_type;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMP NULL AFTER cancelled_at;

-- Reviews table
CREATE TABLE IF NOT EXISTS reviews (
    id INT PRIMARY KEY AUTO_INCREMENT,
    booking_id INT NOT NULL,
    student_id INT NOT NULL,
    tutor_id INT NOT NULL,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    title VARCHAR(200) NOT NULL,
    comment TEXT NOT NULL,
    teaching_quality INT CHECK (teaching_quality >= 1 AND teaching_quality <= 5),
    communication INT CHECK (communication >= 1 AND communication <= 5),
    punctuality INT CHECK (punctuality >= 1 AND punctuality <= 5),
    value_for_money INT CHECK (value_for_money >= 1 AND value_for_money <= 5),
    tutor_response TEXT,
    response_date TIMESTAMP NULL,
    helpful_count INT DEFAULT 0,
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    FOREIGN KEY (tutor_id) REFERENCES tutors(id) ON DELETE CASCADE,
    INDEX idx_tutor (tutor_id),
    INDEX idx_rating (rating),
    UNIQUE KEY unique_booking_review (booking_id)
);

-- Insert sample subjects
INSERT INTO subjects (name, category) VALUES
('Mathematics', 'Mathematics'),
('Physics', 'Science'),
('Chemistry', 'Science'),
('Biology', 'Science'),
('English', 'Languages'),
('Hindi', 'Languages'),
('History', 'Humanities'),
('Geography', 'Humanities'),
('Computer Science', 'Computers'),
('Programming', 'Computers'),
('Accountancy', 'Commerce'),
('Economics', 'Commerce'),
('Business Studies', 'Commerce'),
('Statistics', 'Mathematics');

-- Insert admin user (password: Admin@123)
INSERT INTO users (name, email, password, role) VALUES
('Admin', 'admin@localtutorzone.com', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.VTtYt2QYqJYvxK', 'admin');
