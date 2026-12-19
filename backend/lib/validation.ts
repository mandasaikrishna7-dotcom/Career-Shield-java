import { z } from 'zod';

export const registerStudentSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  university: z.string().trim().min(2, 'University is required').max(160),
  degree: z.string().trim().min(2, 'Degree is required').max(120),
  major: z.string().trim().max(120).optional().default('Computer Science'),
  graduationYear: z.coerce.number().int().min(2020).max(2035).optional().default(2026),
  targetRole: z.string().trim().max(120).optional().default('Full Stack Developer'),
});

export const registerRecruiterSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  jobTitle: z.string().trim().min(2, 'Job title is required').max(120),
  companyName: z.string().trim().min(2, 'Company name is required').max(160),
  industry: z.string().trim().min(2, 'Industry is required').max(120),
  companyLocation: z.string().trim().min(2, 'Company location is required').max(160),
  companyWebsite: z.string().trim().url('Must be a valid URL').optional().or(z.literal('')),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
  expectedRole: z.enum(['STUDENT', 'RECRUITER', 'ADMIN']).optional(),
});

export const studentProfileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  headline: z.string().trim().max(220).optional().nullable(),
  bio: z.string().trim().max(1500).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  location: z.string().trim().max(120).optional().nullable(),
  university: z.string().trim().max(160).optional().nullable(),
  degree: z.string().trim().max(120).optional().nullable(),
  major: z.string().trim().max(120).optional().nullable(),
  graduationYear: z.coerce.number().int().min(2000).max(2040).optional().nullable(),
  gpa: z.coerce.number().min(0).max(4.5).optional().nullable(),
  targetRole: z.string().trim().max(120).optional().nullable(),
  technicalSkills: z.array(z.string().trim().min(1).max(60)).max(50).optional(),
  softSkills: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  certifications: z.array(z.string().trim().min(1).max(160)).max(30).optional(),
  projects: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(160),
        description: z.string().trim().max(600).default(''),
        techStack: z.array(z.string().trim().max(40)).default([]),
      })
    )
    .max(20)
    .optional(),
  workExperience: z
    .array(
      z.object({
        role: z.string().trim().min(1).max(140),
        company: z.string().trim().min(1).max(140),
        duration: z.string().trim().max(80).default(''),
        summary: z.string().trim().max(600).default(''),
      })
    )
    .max(20)
    .optional(),
  educationDetails: z
    .array(
      z.object({
        institution: z.string().trim().min(1).max(160),
        degree: z.string().trim().min(1).max(120),
        period: z.string().trim().max(60).default(''),
        gpa: z.string().trim().max(30).default(''),
      })
    )
    .max(10)
    .optional(),
  githubUrl: z.string().trim().max(240).optional().nullable(),
  linkedinUrl: z.string().trim().max(240).optional().nullable(),
  portfolioUrl: z.string().trim().max(240).optional().nullable(),
});

export const jobSkillInputSchema = z.object({
  skillName: z.string().trim().min(1).max(60),
  requirementType: z.enum(['REQUIRED', 'OPTIONAL']).default('REQUIRED'),
  category: z.enum(['TECHNICAL', 'SOFT', 'TOOL', 'CERTIFICATION']).default('TECHNICAL'),
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW']).default('HIGH'),
});

export const jobStatusEnum = z.enum(['ACTIVE', 'PAUSED', 'CLOSED', 'REMOVED']);

export const adminUpdateJobSchema = z.object({
  jobId: z.string().trim().min(1, 'jobId is required'),
  status: jobStatusEnum,
});

export const adminUpdateUserSchema = z.object({
  userId: z.string().trim().min(1, 'userId is required'),
  isActive: z.boolean().optional(),
  role: z.enum(['STUDENT', 'RECRUITER', 'ADMIN']).optional(),
});

export const createJobSchema = z
  .object({
    title: z.string().trim().min(3, 'Job title is required').max(140),
    description: z.string().trim().min(20, 'Description must be at least 20 characters').max(5000),
    location: z.string().trim().min(2, 'Location is required').max(140),
    workMode: z.enum(['Remote', 'Hybrid', 'On-site']).default('Hybrid'),
    employmentType: z.enum(['Full-time', 'Internship', 'Part-time', 'Contract']).default('Full-time'),
    experienceLevel: z.enum(['Internship', 'Entry Level', 'Associate', 'Mid Level']).default('Entry Level'),
    minEducation: z.string().trim().max(80).default("Bachelor's"),
    minExperienceYrs: z.coerce.number().min(0).max(20).default(0),
    salaryMin: z.coerce.number().int().min(0).max(1000000).optional().nullable(),
    salaryMax: z.coerce.number().int().min(0).max(1000000).optional().nullable(),
    skills: z.array(jobSkillInputSchema).min(1, 'Specify at least one required or optional skill').max(30),
  })
  .refine(
    (data) => data.salaryMin == null || data.salaryMax == null || data.salaryMax >= data.salaryMin,
    { message: 'Maximum salary must be greater than or equal to minimum salary', path: ['salaryMax'] }
  );

export const applyJobSchema = z.object({
  jobId: z.string().trim().min(1),
  coverNote: z.string().trim().max(1500).optional().default(''),
});

export const updateApplicationStatusSchema = z.object({
  status: z.enum([
    'APPLIED',
    'UNDER_REVIEW',
    'SHORTLISTED',
    'INTERVIEW_SCHEDULED',
    'SELECTED',
    'REJECTED',
  ]),
  recruiterNotes: z.string().trim().max(1000).optional(),
});

export const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5MB

export function validateResumeFileSignature(fileName: string, mimeType: string, buffer: Buffer): string | null {
  const lower = fileName.toLowerCase();
  const isPdf = lower.endsWith('.pdf');
  const isDocx = lower.endsWith('.docx');

  if (!isPdf && !isDocx) {
    return 'Invalid file extension. Please upload a .pdf or .docx file.';
  }

  if (buffer.length === 0) {
    return 'Uploaded file is empty.';
  }
  if (buffer.length > MAX_RESUME_BYTES) {
    return 'File exceeds the 5MB maximum size limit.';
  }

  const allowedMimes = new Set([
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/octet-stream', // some browsers send octet-stream for docx
  ]);

  if (mimeType && !allowedMimes.has(mimeType)) {
    return 'Unsupported MIME type. Please upload a valid PDF or DOCX document.';
  }

  // Magic-byte validation
  if (isPdf) {
    const header = buffer.subarray(0, 4).toString('ascii');
    if (header !== '%PDF') {
      return 'File contents do not match a valid PDF document.';
    }
  }
  if (isDocx) {
    const pk0 = buffer[0];
    const pk1 = buffer[1];
    if (pk0 !== 0x50 || pk1 !== 0x4b) {
      return 'File contents do not match a valid DOCX archive.';
    }
  }

  return null;
}
