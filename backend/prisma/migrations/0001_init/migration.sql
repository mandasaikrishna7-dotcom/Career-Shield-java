-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('STUDENT', 'RECRUITER', 'ADMIN');
CREATE TYPE "SkillCategory" AS ENUM ('TECHNICAL', 'SOFT', 'TOOL', 'CERTIFICATION');
CREATE TYPE "SkillRequirementType" AS ENUM ('REQUIRED', 'OPTIONAL');
CREATE TYPE "ApplicationStatus" AS ENUM ('APPLIED', 'UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEW_SCHEDULED', 'SELECTED', 'REJECTED');
CREATE TYPE "JobStatus" AS ENUM ('ACTIVE', 'PAUSED', 'CLOSED', 'REMOVED');
CREATE TYPE "ResourceDifficulty" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED');
CREATE TYPE "PriorityLevel" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateTable Users
CREATE TABLE "Users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'STUDENT',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Users_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Users_email_key" ON "Users"("email");
CREATE INDEX "Users_role_idx" ON "Users"("role");

-- CreateTable StudentProfiles
CREATE TABLE "StudentProfiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "headline" TEXT,
    "bio" TEXT,
    "phone" TEXT,
    "location" TEXT,
    "university" TEXT,
    "degree" TEXT,
    "major" TEXT,
    "graduationYear" INTEGER,
    "gpa" DOUBLE PRECISION,
    "targetRole" TEXT,
    "technicalSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "softSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "certifications" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "projects" JSONB NOT NULL DEFAULT '[]',
    "workExperience" JSONB NOT NULL DEFAULT '[]',
    "educationDetails" JSONB NOT NULL DEFAULT '[]',
    "githubUrl" TEXT,
    "linkedinUrl" TEXT,
    "portfolioUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "StudentProfiles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StudentProfiles_userId_key" ON "StudentProfiles"("userId");

-- CreateTable Companies
CREATE TABLE "Companies" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "industry" TEXT NOT NULL,
    "website" TEXT,
    "location" TEXT NOT NULL,
    "size" TEXT,
    "description" TEXT,
    "logoUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Companies_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Companies_name_key" ON "Companies"("name");

-- CreateTable RecruiterProfiles
CREATE TABLE "RecruiterProfiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "jobTitle" TEXT NOT NULL,
    "phone" TEXT,
    "linkedinUrl" TEXT,
    "verified" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RecruiterProfiles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RecruiterProfiles_userId_key" ON "RecruiterProfiles"("userId");

-- CreateTable Resumes
CREATE TABLE "Resumes" (
    "id" TEXT NOT NULL,
    "studentProfileId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileType" TEXT NOT NULL,
    "fileSizeBytes" INTEGER NOT NULL,
    "rawText" TEXT NOT NULL,
    "parsedContact" JSONB NOT NULL DEFAULT '{}',
    "parsedEducation" JSONB NOT NULL DEFAULT '[]',
    "parsedProjects" JSONB NOT NULL DEFAULT '[]',
    "parsedExperience" JSONB NOT NULL DEFAULT '[]',
    "parsedCertifications" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "missingSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "strengths" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "weaknesses" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "suggestions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "qualityScore" INTEGER NOT NULL DEFAULT 0,
    "analysisProvider" TEXT NOT NULL DEFAULT 'rule-based',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Resumes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Resumes_studentProfileId_idx" ON "Resumes"("studentProfileId");

-- CreateTable ExtractedSkills
CREATE TABLE "ExtractedSkills" (
    "id" TEXT NOT NULL,
    "resumeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "SkillCategory" NOT NULL DEFAULT 'TECHNICAL',
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0.85,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ExtractedSkills_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ExtractedSkills_resumeId_idx" ON "ExtractedSkills"("resumeId");
CREATE INDEX "ExtractedSkills_name_idx" ON "ExtractedSkills"("name");

-- CreateTable Jobs
CREATE TABLE "Jobs" (
    "id" TEXT NOT NULL,
    "recruiterId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "workMode" TEXT NOT NULL DEFAULT 'Hybrid',
    "employmentType" TEXT NOT NULL DEFAULT 'Full-time',
    "experienceLevel" TEXT NOT NULL DEFAULT 'Entry Level',
    "minEducation" TEXT DEFAULT 'Bachelor''s',
    "minExperienceYrs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "salaryMin" INTEGER,
    "salaryMax" INTEGER,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "status" "JobStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Jobs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Jobs_status_idx" ON "Jobs"("status");
CREATE INDEX "Jobs_companyId_idx" ON "Jobs"("companyId");

-- CreateTable JobSkills
CREATE TABLE "JobSkills" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "skillName" TEXT NOT NULL,
    "requirementType" "SkillRequirementType" NOT NULL DEFAULT 'REQUIRED',
    "category" "SkillCategory" NOT NULL DEFAULT 'TECHNICAL',
    "priority" "PriorityLevel" NOT NULL DEFAULT 'HIGH',
    CONSTRAINT "JobSkills_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "JobSkills_jobId_skillName_key" ON "JobSkills"("jobId", "skillName");
CREATE INDEX "JobSkills_skillName_idx" ON "JobSkills"("skillName");

-- CreateTable Applications
CREATE TABLE "Applications" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'APPLIED',
    "matchScore" INTEGER NOT NULL DEFAULT 0,
    "matchedSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "missingSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "matchExplanation" TEXT,
    "coverNote" TEXT,
    "recruiterNotes" TEXT,
    "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Applications_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Applications_jobId_studentId_key" ON "Applications"("jobId", "studentId");
CREATE INDEX "Applications_status_idx" ON "Applications"("status");

-- CreateTable SavedJobs
CREATE TABLE "SavedJobs" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "savedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SavedJobs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SavedJobs_jobId_studentId_key" ON "SavedJobs"("jobId", "studentId");

-- CreateTable LearningResources
CREATE TABLE "LearningResources" (
    "id" TEXT NOT NULL,
    "skillName" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "difficulty" "ResourceDifficulty" NOT NULL DEFAULT 'BEGINNER',
    "importance" "PriorityLevel" NOT NULL DEFAULT 'HIGH',
    "topics" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "estimatedHours" INTEGER NOT NULL DEFAULT 6,
    "sequenceOrder" INTEGER NOT NULL DEFAULT 1,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LearningResources_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "LearningResources_skillName_idx" ON "LearningResources"("skillName");

-- CreateTable Notifications
CREATE TABLE "Notifications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'INFO',
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "link" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notifications_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Notifications_userId_isRead_idx" ON "Notifications"("userId", "isRead");

-- AddForeignKeys
ALTER TABLE "StudentProfiles" ADD CONSTRAINT "StudentProfiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RecruiterProfiles" ADD CONSTRAINT "RecruiterProfiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RecruiterProfiles" ADD CONSTRAINT "RecruiterProfiles_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Resumes" ADD CONSTRAINT "Resumes_studentProfileId_fkey" FOREIGN KEY ("studentProfileId") REFERENCES "StudentProfiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExtractedSkills" ADD CONSTRAINT "ExtractedSkills_resumeId_fkey" FOREIGN KEY ("resumeId") REFERENCES "Resumes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Jobs" ADD CONSTRAINT "Jobs_recruiterId_fkey" FOREIGN KEY ("recruiterId") REFERENCES "RecruiterProfiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Jobs" ADD CONSTRAINT "Jobs_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JobSkills" ADD CONSTRAINT "JobSkills_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Applications" ADD CONSTRAINT "Applications_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Applications" ADD CONSTRAINT "Applications_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SavedJobs" ADD CONSTRAINT "SavedJobs_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SavedJobs" ADD CONSTRAINT "SavedJobs_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Notifications" ADD CONSTRAINT "Notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
