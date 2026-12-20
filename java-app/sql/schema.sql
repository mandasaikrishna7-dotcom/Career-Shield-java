-- Career Shield MySQL 8.x Schema
CREATE DATABASE IF NOT EXISTS career_shield CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE career_shield;

CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    role VARCHAR(32) NOT NULL DEFAULT 'STUDENT',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    auth_provider VARCHAR(32) DEFAULT 'LOCAL',
    provider_subject VARCHAR(255) DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_users_role (role),
    INDEX idx_users_provider_sub (provider_subject)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS student_profiles (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL UNIQUE,
    headline VARCHAR(255),
    bio TEXT,
    phone VARCHAR(64),
    location VARCHAR(255),
    university VARCHAR(255),
    degree VARCHAR(255),
    major VARCHAR(255),
    graduation_year INT,
    gpa DOUBLE,
    target_role VARCHAR(255),
    technical_skills_json TEXT NOT NULL,
    soft_skills_json TEXT NOT NULL,
    certifications_json TEXT NOT NULL,
    projects_json TEXT NOT NULL,
    work_experience_json TEXT NOT NULL,
    education_details_json TEXT NOT NULL,
    github_url VARCHAR(255),
    linkedin_url VARCHAR(255),
    portfolio_url VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_student_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS companies (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    industry VARCHAR(255) NOT NULL,
    website VARCHAR(255),
    location VARCHAR(255) NOT NULL,
    size VARCHAR(64),
    description TEXT,
    logo_url VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS recruiter_profiles (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL UNIQUE,
    company_id VARCHAR(64) NOT NULL,
    job_title VARCHAR(255) NOT NULL,
    phone VARCHAR(64),
    linkedin_url VARCHAR(255),
    verified BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_recruiter_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_recruiter_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS resumes (
    id VARCHAR(64) PRIMARY KEY,
    student_profile_id VARCHAR(64) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(255) NOT NULL,
    file_size_bytes INT NOT NULL,
    raw_text TEXT NOT NULL,
    parsed_contact_json TEXT NOT NULL,
    parsed_education_json TEXT NOT NULL,
    parsed_projects_json TEXT NOT NULL,
    parsed_experience_json TEXT NOT NULL,
    parsed_certifications_json TEXT NOT NULL,
    missing_skills_json TEXT NOT NULL,
    strengths_json TEXT NOT NULL,
    weaknesses_json TEXT NOT NULL,
    suggestions_json TEXT NOT NULL,
    quality_score INT NOT NULL DEFAULT 0,
    analysis_provider VARCHAR(128) NOT NULL DEFAULT 'rule-based',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_resume_student FOREIGN KEY (student_profile_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    INDEX idx_resumes_student (student_profile_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS resume_files (
    id VARCHAR(64) PRIMARY KEY,
    resume_id VARCHAR(64) NOT NULL UNIQUE,
    file_name VARCHAR(255) NOT NULL,
    mime_type VARCHAR(128) NOT NULL,
    file_extension VARCHAR(16) NOT NULL,
    file_size_bytes INT NOT NULL,
    file_data LONGBLOB NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_resume_files_resume_id FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS extracted_skills (
    id VARCHAR(64) PRIMARY KEY,
    resume_id VARCHAR(64) NOT NULL,
    name VARCHAR(128) NOT NULL,
    category VARCHAR(32) NOT NULL DEFAULT 'TECHNICAL',
    confidence DOUBLE NOT NULL DEFAULT 0.85,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_skill_resume FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE CASCADE,
    INDEX idx_skills_resume (resume_id),
    INDEX idx_skills_name (name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS jobs (
    id VARCHAR(64) PRIMARY KEY,
    recruiter_id VARCHAR(64) NOT NULL,
    company_id VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    location VARCHAR(255) NOT NULL,
    work_mode VARCHAR(64) NOT NULL DEFAULT 'Hybrid',
    employment_type VARCHAR(64) NOT NULL DEFAULT 'Full-time',
    experience_level VARCHAR(64) NOT NULL DEFAULT 'Entry Level',
    min_education VARCHAR(128) DEFAULT 'Bachelor''s',
    min_experience_yrs DOUBLE NOT NULL DEFAULT 0,
    salary_min INT,
    salary_max INT,
    currency VARCHAR(16) NOT NULL DEFAULT 'USD',
    status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_job_recruiter FOREIGN KEY (recruiter_id) REFERENCES recruiter_profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_job_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    INDEX idx_jobs_status (status),
    INDEX idx_jobs_company (company_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS job_skills (
    id VARCHAR(64) PRIMARY KEY,
    job_id VARCHAR(64) NOT NULL,
    skill_name VARCHAR(128) NOT NULL,
    requirement_type VARCHAR(32) NOT NULL DEFAULT 'REQUIRED',
    category VARCHAR(32) NOT NULL DEFAULT 'TECHNICAL',
    priority VARCHAR(32) NOT NULL DEFAULT 'HIGH',
    CONSTRAINT fk_jobskill_job FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
    UNIQUE KEY uk_job_skill (job_id, skill_name),
    INDEX idx_jobskill_name (skill_name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS applications (
    id VARCHAR(64) PRIMARY KEY,
    job_id VARCHAR(64) NOT NULL,
    student_id VARCHAR(64) NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'APPLIED',
    match_score INT NOT NULL DEFAULT 0,
    matched_skills_json TEXT NOT NULL,
    missing_skills_json TEXT NOT NULL,
    match_explanation TEXT,
    cover_note TEXT,
    recruiter_notes TEXT,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_app_job FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
    CONSTRAINT fk_app_student FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    UNIQUE KEY uk_app_job_student (job_id, student_id),
    INDEX idx_app_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS saved_jobs (
    id VARCHAR(64) PRIMARY KEY,
    job_id VARCHAR(64) NOT NULL,
    student_id VARCHAR(64) NOT NULL,
    saved_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_saved_job FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
    CONSTRAINT fk_saved_student FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    UNIQUE KEY uk_saved_job_student (job_id, student_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS learning_resources (
    id VARCHAR(64) PRIMARY KEY,
    skill_name VARCHAR(128) NOT NULL,
    title VARCHAR(255) NOT NULL,
    provider VARCHAR(255) NOT NULL,
    url VARCHAR(512) NOT NULL,
    difficulty VARCHAR(32) NOT NULL DEFAULT 'BEGINNER',
    importance VARCHAR(32) NOT NULL DEFAULT 'HIGH',
    topics_json TEXT NOT NULL,
    estimated_hours INT NOT NULL DEFAULT 6,
    sequence_order INT NOT NULL DEFAULT 1,
    description TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_resources_skill (skill_name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(32) NOT NULL DEFAULT 'INFO',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    link VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_notif_user_read (user_id, is_read)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS platform_settings (
    id VARCHAR(64) PRIMARY KEY,
    maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
    updated_by VARCHAR(255),
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;
