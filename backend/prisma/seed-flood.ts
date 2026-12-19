import {
  ApplicationStatus,
  JobStatus,
  PrismaClient,
  PriorityLevel,
  ResourceDifficulty,
  SkillCategory,
  SkillRequirementType,
  UserRole,
} from '@prisma/client';
import bcrypt from 'bcryptjs';
import { computeDeterministicJobMatch } from '../lib/matching';

const prisma = new PrismaClient();

async function main() {
  console.log('Flooding Career Shield database with rich demo data (preserving existing records)...');

  const passwordHash = await bcrypt.hash('CareerShield@123', 12);

  // 1. Companies
  const companyDefs = [
    {
      name: 'ApexCloud Systems',
      industry: 'Cloud Infrastructure & AI',
      website: 'https://apexcloud.example.com',
      location: 'San Francisco, CA',
      size: '500-1000 employees',
      description: 'Building resilient cloud-native platforms and developer intelligence tools.',
    },
    {
      name: 'FinPulse Labs',
      industry: 'FinTech & Analytics',
      website: 'https://finpulse.example.com',
      location: 'New York, NY',
      size: '200-500 employees',
      description: 'Real-time payment intelligence and predictive risk modeling for modern fintech.',
    },
    {
      name: 'Veridian Health AI',
      industry: 'Healthcare Technology',
      website: 'https://veridian.example.com',
      location: 'Boston, MA',
      size: '100-250 employees',
      description: 'Applied NLP and clinical decision support platforms for hospital networks.',
    },
    {
      name: 'Nexus Dataworks',
      industry: 'Data Engineering & BI',
      website: 'https://nexusdata.example.com',
      location: 'Seattle, WA',
      size: '250-500 employees',
      description: 'Streaming data warehouses and real-time SQL analytics for enterprise teams.',
    },
    {
      name: 'OrbitScale Cloud',
      industry: 'Developer Tools & DevOps',
      website: 'https://orbitscale.example.com',
      location: 'Austin, TX',
      size: '100-200 employees',
      description: 'Zero-downtime Kubernetes deployments and automated CI/CD observability.',
    },
    {
      name: 'PulseStream Media',
      industry: 'Consumer Web & Streaming',
      website: 'https://pulsestream.example.com',
      location: 'Los Angeles, CA',
      size: '500-1000 employees',
      description: 'Low-latency interactive creator studios and web video delivery.',
    },
    {
      name: 'QuantumGrid Security',
      industry: 'Cybersecurity & Cloud',
      website: 'https://quantumgrid.example.com',
      location: 'Chicago, IL',
      size: '150-300 employees',
      description: 'Zero-trust API security, identity verification, and automated threat detection.',
    },
    {
      name: 'BrightPath Robotics',
      industry: 'Autonomous Systems & AI',
      website: 'https://brightpath.example.com',
      location: 'Pittsburgh, PA',
      size: '50-150 employees',
      description: 'Computer vision and edge inference software for warehouse automation.',
    },
  ];

  const companies = new Map<string, string>();
  for (const c of companyDefs) {
    const record = await prisma.company.upsert({
      where: { name: c.name },
      update: {},
      create: c,
    });
    companies.set(c.name, record.id);
  }

  // 2. Recruiters
  const recruiterDefs = [
    {
      email: 'recruiter@apexcloud.com',
      fullName: 'Elena Vance',
      companyName: 'ApexCloud Systems',
      jobTitle: 'Senior Technical Recruiter',
      location: 'San Francisco, CA',
    },
    {
      email: 'talent@finpulse.com',
      fullName: 'Marcus Sterling',
      companyName: 'FinPulse Labs',
      jobTitle: 'University Recruiting Lead',
      location: 'New York, NY',
    },
    {
      email: 'hiring@veridianhealth.ai',
      fullName: 'Dr. Nadia Kapoor',
      companyName: 'Veridian Health AI',
      jobTitle: 'Head of Engineering Talent',
      location: 'Boston, MA',
    },
    {
      email: 'careers@nexusdata.io',
      fullName: 'Liam OConnor',
      companyName: 'Nexus Dataworks',
      jobTitle: 'Lead Technical Sourcer',
      location: 'Seattle, WA',
    },
    {
      email: 'jobs@orbitscale.dev',
      fullName: 'Sofia Alvarez',
      companyName: 'OrbitScale Cloud',
      jobTitle: 'Engineering Recruiter',
      location: 'Austin, TX',
    },
    {
      email: 'talent@pulsestream.tv',
      fullName: 'Devon Brooks',
      companyName: 'PulseStream Media',
      jobTitle: 'Early Careers Partner',
      location: 'Los Angeles, CA',
    },
  ];

  const recruiters = new Map<string, { recruiterProfileId: string; companyId: string; userId: string }>();
  for (const r of recruiterDefs) {
    const companyId = companies.get(r.companyName)!;
    const u = await prisma.user.upsert({
      where: { email: r.email },
      update: {},
      create: {
        email: r.email,
        passwordHash,
        fullName: r.fullName,
        role: UserRole.RECRUITER,
        recruiterProfile: {
          create: {
            companyId,
            jobTitle: r.jobTitle,
            verified: true,
          },
        },
      },
      include: { recruiterProfile: true },
    });
    if (u.recruiterProfile) {
      recruiters.set(r.email, {
        recruiterProfileId: u.recruiterProfile.id,
        companyId: u.recruiterProfile.companyId,
        userId: u.id,
      });
    }
  }

  // 3. Students (12 total including existing Maya Lin & Rahul Sharma)
  const studentDefs = [
    {
      email: 'ananya.patel@university.edu',
      fullName: 'Ananya Patel',
      university: 'UC Berkeley',
      degree: 'B.S. Computer Science',
      major: 'Computer Science',
      graduationYear: 2026,
      gpa: 3.88,
      location: 'Berkeley, CA',
      targetRole: 'Full Stack Developer',
      headline: 'Full-Stack Engineer | React, TypeScript, Node.js & PostgreSQL',
      technicalSkills: ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Next.js', 'Node.js', 'Express.js', 'PostgreSQL', 'REST APIs', 'Git'],
      softSkills: ['Communication', 'Team Collaboration', 'Problem Solving', 'Leadership'],
      certifications: ['AWS Certified Developer - Associate'],
      projects: [
        { title: 'Realtime Kanban Sync', description: 'Collaborative project tracker with WebSockets and PostgreSQL.', techStack: ['React', 'Node.js', 'PostgreSQL'] },
        { title: 'API Rate Shield', description: 'Token-bucket Express middleware for high-traffic SaaS APIs.', techStack: ['TypeScript', 'Express.js', 'Docker'] },
      ],
      workExperience: [
        { role: 'Full-Stack Engineering Intern', company: 'CloudScale Co', duration: 'Summer 2025', summary: 'Shipped TypeScript REST endpoints and React analytics views.' },
      ],
      resumeScore: 89,
    },
    {
      email: 'daniel.kim@university.edu',
      fullName: 'Daniel Kim',
      university: 'University of Washington',
      degree: 'B.S. Computer Engineering',
      major: 'Computer Engineering',
      graduationYear: 2026,
      gpa: 3.76,
      location: 'Seattle, WA',
      targetRole: 'Cloud & DevOps Engineer',
      headline: 'Cloud & Site Reliability Undergrad | Docker, Kubernetes, AWS',
      technicalSkills: ['Linux', 'Git', 'Docker', 'Kubernetes', 'AWS', 'CI/CD', 'Python', 'PostgreSQL'],
      softSkills: ['Problem Solving', 'Communication', 'Incident Triage'],
      certifications: ['AWS Certified Solutions Architect', 'CKAD'],
      projects: [
        { title: 'KubeAutoScaler', description: 'Custom Prometheus metrics autoscaler for Kubernetes workloads.', techStack: ['Kubernetes', 'Docker', 'Python'] },
      ],
      workExperience: [
        { role: 'DevOps Intern', company: 'Rainier Cloud', duration: 'Summer 2025', summary: 'Automated Terraform and GitHub Actions CI/CD pipelines across 12 services.' },
      ],
      resumeScore: 86,
    },
    {
      email: 'priya.nair@university.edu',
      fullName: 'Priya Nair',
      university: 'Georgia Tech',
      degree: 'M.S. Machine Learning',
      major: 'Machine Learning',
      graduationYear: 2026,
      gpa: 3.94,
      location: 'Atlanta, GA',
      targetRole: 'AI / Machine Learning Engineer',
      headline: 'ML & NLP Graduate Researcher | Python, FastAPI, Scikit-Learn',
      technicalSkills: ['Python', 'FastAPI', 'SQL', 'PostgreSQL', 'Pandas', 'Scikit-Learn', 'NLP', 'Docker', 'Git'],
      softSkills: ['Analytical Thinking', 'Communication', 'Research'],
      certifications: ['TensorFlow Developer Certificate'],
      projects: [
        { title: 'MedExtract NLP', description: 'Clinical entity extraction microservice served via FastAPI.', techStack: ['Python', 'FastAPI', 'NLP'] },
      ],
      workExperience: [
        { role: 'Applied AI Intern', company: 'BioCompute Labs', duration: 'May 2025 - Aug 2025', summary: 'Built semantic search pipelines over 2M clinical abstracts.' },
      ],
      resumeScore: 93,
    },
    {
      email: 'lucas.rivera@university.edu',
      fullName: 'Lucas Rivera',
      university: 'UCLA',
      degree: 'B.S. Computer Science',
      major: 'Computer Science',
      graduationYear: 2027,
      gpa: 3.65,
      location: 'Los Angeles, CA',
      targetRole: 'Full Stack Developer',
      headline: 'Frontend & UI Systems Builder | Next.js, Tailwind CSS, Testing',
      technicalSkills: ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Next.js', 'Tailwind CSS', 'Testing', 'Git'],
      softSkills: ['Communication', 'Team Collaboration', 'Creativity'],
      certifications: ['Meta Front-End Developer'],
      projects: [
        { title: 'StreamDeck Studio', description: 'Accessible browser media editor built with Next.js and Vitest.', techStack: ['Next.js', 'TypeScript', 'Testing'] },
      ],
      workExperience: [],
      resumeScore: 76,
    },
    {
      email: 'chloe.bennett@university.edu',
      fullName: 'Chloe Bennett',
      university: 'University of Michigan',
      degree: 'B.S. Information Science',
      major: 'Data Analytics',
      graduationYear: 2026,
      gpa: 3.72,
      location: 'Ann Arbor, MI',
      targetRole: 'AI / Machine Learning Engineer',
      headline: 'Data Engineering & Backend Student | Python, SQL, PostgreSQL',
      technicalSkills: ['Python', 'SQL', 'PostgreSQL', 'Pandas', 'REST APIs', 'Git'],
      softSkills: ['Problem Solving', 'Team Collaboration', 'Presentation'],
      certifications: ['Google Data Analytics Certificate'],
      projects: [
        { title: 'TransitPulse ETL', description: 'Real-time bus telemetry ingestion pipeline into PostgreSQL.', techStack: ['Python', 'PostgreSQL', 'SQL'] },
      ],
      workExperience: [
        { role: 'Data Engineering Intern', company: 'GreatLakes Analytics', duration: 'Summer 2025', summary: 'Optimized SQL warehouse transformations saving 35% compute.' },
      ],
      resumeScore: 81,
    },
    {
      email: 'arjun.verma@university.edu',
      fullName: 'Arjun Verma',
      university: 'Purdue University',
      degree: 'B.S. Computer Science',
      major: 'Software Engineering',
      graduationYear: 2026,
      gpa: 3.84,
      location: 'West Lafayette, IN',
      targetRole: 'Full Stack Developer',
      headline: 'Backend & Distributed Systems | Node.js, TypeScript, Docker, AWS',
      technicalSkills: ['JavaScript', 'TypeScript', 'Node.js', 'Express.js', 'PostgreSQL', 'REST APIs', 'Docker', 'AWS', 'Testing', 'Git'],
      softSkills: ['System Design', 'Problem Solving', 'Team Collaboration'],
      certifications: ['AWS Certified Cloud Practitioner'],
      projects: [
        { title: 'Distributed Job Queue', description: 'Fault-tolerant background worker service in TypeScript & Postgres.', techStack: ['TypeScript', 'Node.js', 'PostgreSQL'] },
      ],
      workExperience: [
        { role: 'Backend SWE Intern', company: 'Midwest FinTech', duration: 'Summer 2025', summary: 'Designed idempotent payment webhooks with 99.98% reliability.' },
      ],
      resumeScore: 88,
    },
    {
      email: 'emma.chen@university.edu',
      fullName: 'Emma Chen',
      university: 'Cornell University',
      degree: 'B.S. Computer Science',
      major: 'Computer Science',
      graduationYear: 2026,
      gpa: 3.91,
      location: 'Ithaca, NY',
      targetRole: 'Full Stack Developer',
      headline: 'Product-Minded Full-Stack Developer | React, Next.js, FastAPI',
      technicalSkills: ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Next.js', 'Python', 'FastAPI', 'PostgreSQL', 'Git'],
      softSkills: ['Communication', 'Leadership', 'Team Collaboration'],
      certifications: ['Vercel Next.js Foundations'],
      projects: [
        { title: 'CivicTrack Portal', description: 'Full-stack public budget explorer with interactive charts.', techStack: ['Next.js', 'FastAPI', 'PostgreSQL'] },
      ],
      workExperience: [
        { role: 'Software Engineering Intern', company: 'Empire Digital', duration: 'Summer 2025', summary: 'Built customer onboarding flows reducing drop-off by 18%.' },
      ],
      resumeScore: 90,
    },
    {
      email: 'noah.brooks@university.edu',
      fullName: 'Noah Brooks',
      university: 'ASU',
      degree: 'B.S. Cybersecurity',
      major: 'Cybersecurity',
      graduationYear: 2026,
      gpa: 3.68,
      location: 'Tempe, AZ',
      targetRole: 'Cloud & DevOps Engineer',
      headline: 'Cloud Security & Linux Enthusiast | AWS, Docker, Linux, Python',
      technicalSkills: ['Linux', 'Docker', 'AWS', 'Python', 'Git', 'CI/CD', 'REST APIs'],
      softSkills: ['Problem Solving', 'Attention to Detail', 'Communication'],
      certifications: ['CompTIA Security+'],
      projects: [
        { title: 'ContainerGuard Scanner', description: 'Automated CVE vulnerability scanner for Docker images in CI.', techStack: ['Docker', 'Python', 'CI/CD'] },
      ],
      workExperience: [],
      resumeScore: 74,
    },
    {
      email: 'sara.ibrahim@university.edu',
      fullName: 'Sara Ibrahim',
      university: 'NYU',
      degree: 'M.S. Computer Science',
      major: 'Computer Science',
      graduationYear: 2026,
      gpa: 3.87,
      location: 'New York, NY',
      targetRole: 'AI / Machine Learning Engineer',
      headline: 'Backend & AI Platform Engineer | Python, FastAPI, Docker, PostgreSQL',
      technicalSkills: ['Python', 'FastAPI', 'PostgreSQL', 'SQL', 'Docker', 'Kubernetes', 'AWS', 'REST APIs', 'Git'],
      softSkills: ['Problem Solving', 'Communication', 'Team Collaboration'],
      certifications: ['AWS Certified Developer - Associate'],
      projects: [
        { title: 'VectorDoc Search', description: 'Hybrid semantic document search engine using FastAPI & Postgres.', techStack: ['Python', 'FastAPI', 'PostgreSQL'] },
      ],
      workExperience: [
        { role: 'Platform Engineering Intern', company: 'Hudson Data', duration: 'Summer 2025', summary: 'Containerized ML scoring microservices and cut p95 latency by 30%.' },
      ],
      resumeScore: 92,
    },
    {
      email: 'ethan.miller@university.edu',
      fullName: 'Ethan Miller',
      university: 'Virginia Tech',
      degree: 'B.S. Software Engineering',
      major: 'Software Engineering',
      graduationYear: 2027,
      gpa: 3.55,
      location: 'Blacksburg, VA',
      targetRole: 'Full Stack Developer',
      headline: 'Junior Web Developer | HTML, CSS, JavaScript, React, Node.js',
      technicalSkills: ['HTML', 'CSS', 'JavaScript', 'React', 'Node.js', 'Git'],
      softSkills: ['Team Collaboration', 'Adaptability'],
      certifications: [],
      projects: [
        { title: 'DormSwap Marketplace', description: 'Student textbook exchange built with React and Node.js.', techStack: ['React', 'Node.js'] },
      ],
      workExperience: [],
      resumeScore: 68,
    },
  ];

  const allStudents = new Map<string, { studentProfileId: string; userId: string; fullName: string }>();

  // Load existing students first (Maya Lin & Rahul Sharma)
  const existingStudentUsers = await prisma.user.findMany({
    where: { role: UserRole.STUDENT },
    include: { studentProfile: true },
  });
  for (const su of existingStudentUsers) {
    if (su.studentProfile) {
      allStudents.set(su.email, {
        studentProfileId: su.studentProfile.id,
        userId: su.id,
        fullName: su.fullName,
      });
    }
  }

  for (const s of studentDefs) {
    const u = await prisma.user.upsert({
      where: { email: s.email },
      update: {},
      create: {
        email: s.email,
        passwordHash,
        fullName: s.fullName,
        role: UserRole.STUDENT,
        studentProfile: {
          create: {
            headline: s.headline,
            bio: `Graduating ${s.graduationYear} ${s.major} student at ${s.university} targeting ${s.targetRole} roles.`,
            location: s.location,
            university: s.university,
            degree: s.degree,
            major: s.major,
            graduationYear: s.graduationYear,
            gpa: s.gpa,
            targetRole: s.targetRole,
            technicalSkills: s.technicalSkills,
            softSkills: s.softSkills,
            certifications: s.certifications,
            projects: s.projects,
            workExperience: s.workExperience,
            educationDetails: [
              {
                institution: s.university,
                degree: s.degree,
                period: `2022 - ${s.graduationYear}`,
                gpa: `${s.gpa.toFixed(2)} / 4.00`,
              },
            ],
            githubUrl: `https://github.com/${s.fullName.toLowerCase().replace(/\s+/g, '')}-demo`,
          },
        },
      },
      include: { studentProfile: true },
    });

    if (u.studentProfile) {
      allStudents.set(u.email, {
        studentProfileId: u.studentProfile.id,
        userId: u.id,
        fullName: u.fullName,
      });

      const resumeCount = await prisma.resume.count({
        where: { studentProfileId: u.studentProfile.id },
      });
      if (resumeCount === 0) {
        await prisma.resume.create({
          data: {
            studentProfileId: u.studentProfile.id,
            fileName: `${s.fullName.replace(/\s+/g, '_')}_Resume.pdf`,
            fileType: 'application/pdf',
            fileSizeBytes: 156000 + s.resumeScore * 450,
            rawText: `${s.fullName} | ${s.location} | ${s.degree} at ${s.university} (${s.graduationYear}). Skills: ${[...s.technicalSkills, ...s.softSkills].join(', ')}.`,
            parsedContact: { name: s.fullName, email: s.email, location: s.location },
            parsedEducation: [{ institution: s.university, degree: s.degree, year: String(s.graduationYear) }],
            parsedProjects: s.projects.map((p) => ({ title: p.title, details: p.description })),
            parsedExperience: s.workExperience.map((w) => ({ role: w.role, company: w.company, duration: w.duration })),
            parsedCertifications: s.certifications,
            missingSkills: s.targetRole === 'Cloud & DevOps Engineer' ? ['Kubernetes', 'System Design'] : ['Docker', 'Testing'],
            strengths: [
              `Solid ${s.targetRole} skills (${s.technicalSkills.slice(0, 4).join(', ')})`,
              s.workExperience.length > 0 ? 'Demonstrated industry internship impact' : 'Strong academic project portfolio',
            ],
            weaknesses: ['Could quantify additional latency, scale, or test coverage metrics'],
            suggestions: ['Highlight measurable engineering outcomes in bullet points', 'Add automated test coverage stats'],
            qualityScore: s.resumeScore,
            analysisProvider: 'rule-based',
            extractedSkills: {
              create: [
                ...s.technicalSkills.map((sk) => ({
                  name: sk,
                  category: ['Git', 'Docker', 'Kubernetes', 'Linux', 'CI/CD'].includes(sk)
                    ? SkillCategory.TOOL
                    : SkillCategory.TECHNICAL,
                  confidence: 0.92,
                })),
                ...s.softSkills.map((sk) => ({
                  name: sk,
                  category: SkillCategory.SOFT,
                  confidence: 0.85,
                })),
              ],
            },
          },
        });
      }
    }
  }

  // 4. Jobs (Ensure rich set of postings across recruiters, including Elena Vance's ApexCloud)
  const jobDefs: Array<{
    recruiterEmail: string;
    title: string;
    description: string;
    location: string;
    workMode: string;
    employmentType: string;
    experienceLevel: string;
    minEducation: string;
    minExperienceYrs: number;
    salaryMin: number;
    salaryMax: number;
    status: JobStatus;
    skills: Array<{
      skillName: string;
      requirementType: SkillRequirementType;
      category: SkillCategory;
      priority: PriorityLevel;
    }>;
  }> = [
    {
      recruiterEmail: 'recruiter@apexcloud.com',
      title: 'Platform Backend Engineer (New Grad)',
      description: 'Design resilient APIs, authentication pipelines, and PostgreSQL data layers powering ApexCloud customer telemetry.',
      location: 'San Francisco, CA',
      workMode: 'Hybrid',
      employmentType: 'Full-time',
      experienceLevel: 'Entry Level',
      minEducation: "Bachelor's",
      minExperienceYrs: 0,
      salaryMin: 108000,
      salaryMax: 138000,
      status: JobStatus.ACTIVE,
      skills: [
        { skillName: 'TypeScript', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'Node.js', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'PostgreSQL', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'REST APIs', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'Docker', requirementType: SkillRequirementType.OPTIONAL, category: SkillCategory.TOOL, priority: PriorityLevel.MEDIUM },
        { skillName: 'Testing', requirementType: SkillRequirementType.OPTIONAL, category: SkillCategory.TECHNICAL, priority: PriorityLevel.LOW },
      ],
    },
    {
      recruiterEmail: 'recruiter@apexcloud.com',
      title: 'Cloud Infrastructure Engineer (Intern)',
      description: 'Automate Kubernetes deployments, container image pipelines, and AWS observability dashboards.',
      location: 'Remote (US)',
      workMode: 'Remote',
      employmentType: 'Internship',
      experienceLevel: 'Internship',
      minEducation: "Bachelor's",
      minExperienceYrs: 0,
      salaryMin: 72000,
      salaryMax: 90000,
      status: JobStatus.ACTIVE,
      skills: [
        { skillName: 'Docker', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TOOL, priority: PriorityLevel.HIGH },
        { skillName: 'Kubernetes', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TOOL, priority: PriorityLevel.HIGH },
        { skillName: 'AWS', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'Linux', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.MEDIUM },
        { skillName: 'CI/CD', requirementType: SkillRequirementType.OPTIONAL, category: SkillCategory.TOOL, priority: PriorityLevel.MEDIUM },
      ],
    },
    {
      recruiterEmail: 'recruiter@apexcloud.com',
      title: 'Design Systems & React Engineer',
      description: 'Build high-contrast, accessible UI component libraries in React, Next.js, TypeScript, and Tailwind CSS.',
      location: 'San Francisco, CA',
      workMode: 'Hybrid',
      employmentType: 'Full-time',
      experienceLevel: 'Entry Level',
      minEducation: "Bachelor's",
      minExperienceYrs: 0,
      salaryMin: 100000,
      salaryMax: 128000,
      status: JobStatus.ACTIVE,
      skills: [
        { skillName: 'React', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'Next.js', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'TypeScript', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'CSS', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.MEDIUM },
        { skillName: 'Testing', requirementType: SkillRequirementType.OPTIONAL, category: SkillCategory.TECHNICAL, priority: PriorityLevel.MEDIUM },
        { skillName: 'Communication', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.SOFT, priority: PriorityLevel.MEDIUM },
      ],
    },
    {
      recruiterEmail: 'talent@finpulse.com',
      title: 'Quantitative Data Engineer',
      description: 'Build streaming SQL pipelines, Python anomaly detectors, and PostgreSQL analytics tables for real-time settlement.',
      location: 'New York, NY',
      workMode: 'On-site',
      employmentType: 'Full-time',
      experienceLevel: 'Associate',
      minEducation: "Bachelor's",
      minExperienceYrs: 1,
      salaryMin: 118000,
      salaryMax: 148000,
      status: JobStatus.ACTIVE,
      skills: [
        { skillName: 'Python', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'SQL', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'PostgreSQL', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'Pandas', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.MEDIUM },
        { skillName: 'Docker', requirementType: SkillRequirementType.OPTIONAL, category: SkillCategory.TOOL, priority: PriorityLevel.LOW },
      ],
    },
    {
      recruiterEmail: 'hiring@veridianhealth.ai',
      title: 'Applied NLP Software Engineer',
      description: 'Develop HIPAA-ready FastAPI microservices for clinical document parsing and medical entity extraction.',
      location: 'Boston, MA',
      workMode: 'Hybrid',
      employmentType: 'Full-time',
      experienceLevel: 'Entry Level',
      minEducation: "Bachelor's",
      minExperienceYrs: 0,
      salaryMin: 110000,
      salaryMax: 142000,
      status: JobStatus.ACTIVE,
      skills: [
        { skillName: 'Python', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'FastAPI', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'NLP', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'PostgreSQL', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.MEDIUM },
        { skillName: 'Docker', requirementType: SkillRequirementType.OPTIONAL, category: SkillCategory.TOOL, priority: PriorityLevel.MEDIUM },
      ],
    },
    {
      recruiterEmail: 'hiring@veridianhealth.ai',
      title: 'Cloud & DevOps Engineer (Healthcare)',
      description: 'Maintain secure AWS infrastructure, Kubernetes clusters, and automated CI/CD compliance checks.',
      location: 'Remote (US)',
      workMode: 'Remote',
      employmentType: 'Full-time',
      experienceLevel: 'Entry Level',
      minEducation: "Bachelor's",
      minExperienceYrs: 0,
      salaryMin: 105000,
      salaryMax: 132000,
      status: JobStatus.ACTIVE,
      skills: [
        { skillName: 'AWS', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'Docker', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TOOL, priority: PriorityLevel.HIGH },
        { skillName: 'Kubernetes', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TOOL, priority: PriorityLevel.HIGH },
        { skillName: 'Linux', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.MEDIUM },
        { skillName: 'CI/CD', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TOOL, priority: PriorityLevel.MEDIUM },
      ],
    },
    {
      recruiterEmail: 'careers@nexusdata.io',
      title: 'Full-Stack Analytics Engineer',
      description: 'Build interactive SQL query workbenches in React & TypeScript backed by Node.js and PostgreSQL.',
      location: 'Seattle, WA',
      workMode: 'Hybrid',
      employmentType: 'Full-time',
      experienceLevel: 'Entry Level',
      minEducation: "Bachelor's",
      minExperienceYrs: 0,
      salaryMin: 104000,
      salaryMax: 134000,
      status: JobStatus.ACTIVE,
      skills: [
        { skillName: 'React', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'TypeScript', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'SQL', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'PostgreSQL', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'Node.js', requirementType: SkillRequirementType.OPTIONAL, category: SkillCategory.TECHNICAL, priority: PriorityLevel.MEDIUM },
      ],
    },
    {
      recruiterEmail: 'jobs@orbitscale.dev',
      title: 'Site Reliability Engineer (New Grad)',
      description: 'Scale global Kubernetes clusters, automate zero-downtime rollouts, and optimize Linux container runtime.',
      location: 'Austin, TX',
      workMode: 'Hybrid',
      employmentType: 'Full-time',
      experienceLevel: 'Entry Level',
      minEducation: "Bachelor's",
      minExperienceYrs: 0,
      salaryMin: 106000,
      salaryMax: 136000,
      status: JobStatus.ACTIVE,
      skills: [
        { skillName: 'Linux', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'Docker', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TOOL, priority: PriorityLevel.HIGH },
        { skillName: 'Kubernetes', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TOOL, priority: PriorityLevel.HIGH },
        { skillName: 'AWS', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'Python', requirementType: SkillRequirementType.OPTIONAL, category: SkillCategory.TECHNICAL, priority: PriorityLevel.MEDIUM },
        { skillName: 'CI/CD', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TOOL, priority: PriorityLevel.HIGH },
      ],
    },
    {
      recruiterEmail: 'talent@pulsestream.tv',
      title: 'Frontend Product Engineer',
      description: 'Ship low-latency creator analytics dashboards in Next.js, TypeScript, HTML, CSS, and automated testing.',
      location: 'Los Angeles, CA',
      workMode: 'Remote',
      employmentType: 'Full-time',
      experienceLevel: 'Entry Level',
      minEducation: "Bachelor's",
      minExperienceYrs: 0,
      salaryMin: 98000,
      salaryMax: 125000,
      status: JobStatus.ACTIVE,
      skills: [
        { skillName: 'React', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'Next.js', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'TypeScript', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'JavaScript', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'Testing', requirementType: SkillRequirementType.OPTIONAL, category: SkillCategory.TECHNICAL, priority: PriorityLevel.MEDIUM },
      ],
    },
    {
      recruiterEmail: 'jobs@orbitscale.dev',
      title: 'Developer Experience Intern',
      description: 'Improve CLI tooling, TypeScript SDKs, and developer documentation.',
      location: 'Austin, TX',
      workMode: 'Remote',
      employmentType: 'Internship',
      experienceLevel: 'Internship',
      minEducation: "Bachelor's",
      minExperienceYrs: 0,
      salaryMin: 68000,
      salaryMax: 84000,
      status: JobStatus.PAUSED,
      skills: [
        { skillName: 'TypeScript', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
        { skillName: 'Git', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TOOL, priority: PriorityLevel.HIGH },
        { skillName: 'Node.js', requirementType: SkillRequirementType.OPTIONAL, category: SkillCategory.TECHNICAL, priority: PriorityLevel.MEDIUM },
      ],
    },
  ];

  for (const j of jobDefs) {
    const rec = recruiters.get(j.recruiterEmail);
    if (!rec) continue;
    const existing = await prisma.job.findFirst({
      where: { title: j.title, companyId: rec.companyId },
    });
    if (!existing) {
      await prisma.job.create({
        data: {
          recruiterId: rec.recruiterProfileId,
          companyId: rec.companyId,
          title: j.title,
          description: j.description,
          location: j.location,
          workMode: j.workMode,
          employmentType: j.employmentType,
          experienceLevel: j.experienceLevel,
          minEducation: j.minEducation,
          minExperienceYrs: j.minExperienceYrs,
          salaryMin: j.salaryMin,
          salaryMax: j.salaryMax,
          status: j.status,
          skills: { create: j.skills },
        },
      });
    }
  }

  // 5. Flood Applications across all statuses with real deterministic match scores
  const allJobs = await prisma.job.findMany({
    where: { status: JobStatus.ACTIVE },
    include: { skills: true, company: true },
  });
  const allStudentProfiles = await prisma.studentProfile.findMany({
    include: { user: true },
  });

  const jobByTitle = new Map(allJobs.map((j) => [j.title, j]));
  const studentByEmail = new Map(allStudentProfiles.map((sp) => [sp.user.email, sp]));

  const appPairs: Array<{ studentEmail: string; jobTitle: string; status: ApplicationStatus; coverNote: string; recruiterNotes?: string }> = [
    // Maya Lin (student@careershield.ai)
    { studentEmail: 'student@careershield.ai', jobTitle: 'Design Systems & React Engineer', status: ApplicationStatus.INTERVIEW_SCHEDULED, coverNote: 'Built accessible React + Next.js component systems at BayArea Digital.', recruiterNotes: 'Strong UI portfolio — technical screen scheduled for Thursday.' },
    { studentEmail: 'student@careershield.ai', jobTitle: 'Frontend Product Engineer', status: ApplicationStatus.UNDER_REVIEW, coverNote: 'Excited about low-latency creator analytics in Next.js and TypeScript.' },
    { studentEmail: 'student@careershield.ai', jobTitle: 'Full-Stack Analytics Engineer', status: ApplicationStatus.APPLIED, coverNote: 'Combining React/TypeScript frontend craft with Python & SQL.' },
    { studentEmail: 'student@careershield.ai', jobTitle: 'Junior Full Stack Developer', status: ApplicationStatus.SHORTLISTED, coverNote: 'Eager to grow full-stack backend skills alongside my React internship.' },

    // Other students applying to ApexCloud (recruiter@apexcloud.com) & other companies
    { studentEmail: 'ananya.patel@university.edu', jobTitle: 'Junior Full Stack Developer', status: ApplicationStatus.INTERVIEW_SCHEDULED, coverNote: 'Built production TypeScript, Node.js, and PostgreSQL apps at UC Berkeley.', recruiterNotes: 'Top full-stack match — invite to final panel.' },
    { studentEmail: 'ananya.patel@university.edu', jobTitle: 'Platform Backend Engineer (New Grad)', status: ApplicationStatus.SHORTLISTED, coverNote: 'Designed token-bucket Express APIs and PostgreSQL schemas.' },
    { studentEmail: 'ananya.patel@university.edu', jobTitle: 'Full-Stack Analytics Engineer', status: ApplicationStatus.SELECTED, coverNote: 'Full-stack TypeScript & Postgres experience matches your stack.', recruiterNotes: 'Offer extended!' },
    { studentEmail: 'arjun.verma@university.edu', jobTitle: 'Platform Backend Engineer (New Grad)', status: ApplicationStatus.UNDER_REVIEW, coverNote: 'Built fault-tolerant TypeScript job queues and Postgres webhooks.' },
    { studentEmail: 'arjun.verma@university.edu', jobTitle: 'Junior Full Stack Developer', status: ApplicationStatus.APPLIED, coverNote: 'Interested in scaling ApexCloud customer dashboards.' },
    { studentEmail: 'emma.chen@university.edu', jobTitle: 'Frontend Engineer (New Grad)', status: ApplicationStatus.SELECTED, coverNote: 'Reduced onboarding drop-off by 18% using Next.js & TypeScript.', recruiterNotes: 'Accepted offer!' },
    { studentEmail: 'emma.chen@university.edu', jobTitle: 'Design Systems & React Engineer', status: ApplicationStatus.SHORTLISTED, coverNote: 'Passionate about accessible UI design systems.' },
    { studentEmail: 'lucas.rivera@university.edu', jobTitle: 'Frontend Engineer (New Grad)', status: ApplicationStatus.UNDER_REVIEW, coverNote: 'Built StreamDeck Studio with Next.js and Vitest.' },
    { studentEmail: 'lucas.rivera@university.edu', jobTitle: 'Frontend Product Engineer', status: ApplicationStatus.SHORTLISTED, coverNote: 'Strong Tailwind CSS & testing focus.' },
    { studentEmail: 'daniel.kim@university.edu', jobTitle: 'Cloud Infrastructure Engineer (Intern)', status: ApplicationStatus.INTERVIEW_SCHEDULED, coverNote: 'CKAD certified with Terraform & Kubernetes autoscaler project.' },
    { studentEmail: 'daniel.kim@university.edu', jobTitle: 'Site Reliability Engineer (New Grad)', status: ApplicationStatus.SHORTLISTED, coverNote: 'Automated CI/CD pipelines across 12 services.' },
    { studentEmail: 'daniel.kim@university.edu', jobTitle: 'Cloud & DevOps Engineer (Healthcare)', status: ApplicationStatus.APPLIED, coverNote: 'AWS + Kubernetes reliability background.' },
    { studentEmail: 'noah.brooks@university.edu', jobTitle: 'Cloud Infrastructure Engineer (Intern)', status: ApplicationStatus.REJECTED, coverNote: 'Security+ certified with Docker container scanner project.', recruiterNotes: 'Needs more hands-on Kubernetes experience for this cohort.' },
    { studentEmail: 'noah.brooks@university.edu', jobTitle: 'Site Reliability Engineer (New Grad)', status: ApplicationStatus.APPLIED, coverNote: 'Linux & AWS automation enthusiast.' },
    { studentEmail: 'priya.nair@university.edu', jobTitle: 'Applied NLP Software Engineer', status: ApplicationStatus.INTERVIEW_SCHEDULED, coverNote: 'M.S. ML researcher who built clinical NLP entity extraction in FastAPI.' },
    { studentEmail: 'priya.nair@university.edu', jobTitle: 'Associate AI & Backend Engineer', status: ApplicationStatus.SHORTLISTED, coverNote: 'Production Python, FastAPI, PostgreSQL, and Scikit-Learn experience.' },
    { studentEmail: 'sara.ibrahim@university.edu', jobTitle: 'Applied NLP Software Engineer', status: ApplicationStatus.SHORTLISTED, coverNote: 'Built hybrid semantic search using FastAPI and PostgreSQL.' },
    { studentEmail: 'sara.ibrahim@university.edu', jobTitle: 'Platform Backend Engineer (New Grad)', status: ApplicationStatus.UNDER_REVIEW, coverNote: 'Strong PostgreSQL, Docker, and Kubernetes microservice background.' },
    { studentEmail: 'sara.ibrahim@university.edu', jobTitle: 'Quantitative Data Engineer', status: ApplicationStatus.APPLIED, coverNote: 'Experienced with Python, SQL, and PostgreSQL analytics.' },
    { studentEmail: 'rahul.sharma@university.edu', jobTitle: 'Applied NLP Software Engineer', status: ApplicationStatus.UNDER_REVIEW, coverNote: 'Automated Python + PostgreSQL ETL and built ML classifiers.' },
    { studentEmail: 'rahul.sharma@university.edu', jobTitle: 'Quantitative Data Engineer', status: ApplicationStatus.SHORTLISTED, coverNote: 'Strong Python, SQL, Pandas, and PostgreSQL foundation.' },
    { studentEmail: 'chloe.bennett@university.edu', jobTitle: 'Quantitative Data Engineer', status: ApplicationStatus.APPLIED, coverNote: 'Built TransitPulse ETL pipeline into PostgreSQL.' },
    { studentEmail: 'chloe.bennett@university.edu', jobTitle: 'Full-Stack Analytics Engineer', status: ApplicationStatus.REJECTED, coverNote: 'Strong SQL and Python background.', recruiterNotes: 'Role requires stronger React/TypeScript frontend proficiency.' },
    { studentEmail: 'ethan.miller@university.edu', jobTitle: 'Frontend Engineer (New Grad)', status: ApplicationStatus.REJECTED, coverNote: 'Built DormSwap Marketplace in React.', recruiterNotes: 'Missing TypeScript and Next.js requirements.' },
    { studentEmail: 'ethan.miller@university.edu', jobTitle: 'Junior Full Stack Developer', status: ApplicationStatus.APPLIED, coverNote: 'Eager to learn TypeScript and PostgreSQL on the job.' },
  ];

  let createdApps = 0;
  for (const pair of appPairs) {
    const job = jobByTitle.get(pair.jobTitle);
    const sp = studentByEmail.get(pair.studentEmail);
    if (!job || !sp) continue;

    const existing = await prisma.application.findUnique({
      where: { jobId_studentId: { jobId: job.id, studentId: sp.id } },
    });
    if (existing) continue;

    const match = computeDeterministicJobMatch(
      {
        degree: sp.degree,
        technicalSkills: sp.technicalSkills,
        softSkills: sp.softSkills,
        certifications: sp.certifications,
        projects: sp.projects,
        workExperience: sp.workExperience,
      },
      {
        id: job.id,
        title: job.title,
        minEducation: job.minEducation,
        minExperienceYrs: job.minExperienceYrs,
        skills: job.skills.map((s) => ({
          skillName: s.skillName,
          requirementType: s.requirementType,
          category: s.category,
          priority: s.priority,
        })),
      }
    );

    await prisma.application.create({
      data: {
        jobId: job.id,
        studentId: sp.id,
        status: pair.status,
        matchScore: match.matchScore,
        matchedSkills: match.matchedSkills,
        missingSkills: match.missingSkills,
        matchExplanation: match.explanation,
        coverNote: pair.coverNote,
        recruiterNotes: pair.recruiterNotes ?? null,
      },
    });
    createdApps += 1;
  }

  // 6. Saved Jobs
  const savedPairs = [
    { studentEmail: 'student@careershield.ai', jobTitle: 'Platform Backend Engineer (New Grad)' },
    { studentEmail: 'student@careershield.ai', jobTitle: 'Applied NLP Software Engineer' },
    { studentEmail: 'student@careershield.ai', jobTitle: 'Frontend Product Engineer' },
    { studentEmail: 'ananya.patel@university.edu', jobTitle: 'Design Systems & React Engineer' },
    { studentEmail: 'rahul.sharma@university.edu', jobTitle: 'Applied NLP Software Engineer' },
    { studentEmail: 'daniel.kim@university.edu', jobTitle: 'Cloud & DevOps Engineer (Healthcare)' },
  ];

  for (const spair of savedPairs) {
    const job = jobByTitle.get(spair.jobTitle);
    const sp = studentByEmail.get(spair.studentEmail);
    if (!job || !sp) continue;
    await prisma.savedJob.upsert({
      where: { jobId_studentId: { jobId: job.id, studentId: sp.id } },
      update: {},
      create: { jobId: job.id, studentId: sp.id },
    });
  }

  // 7. Extra Learning Resources for complete roadmap coverage
  const extraResources = [
    {
      skillName: 'HTML',
      title: 'Semantic HTML5 & Web Accessibility Foundations',
      provider: 'MDN Web Docs',
      url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content',
      difficulty: ResourceDifficulty.BEGINNER,
      importance: PriorityLevel.MEDIUM,
      topics: ['Semantic Tags', 'ARIA Landmarks', 'Forms & Validation', 'SEO Basics'],
      estimatedHours: 5,
      sequenceOrder: 1,
      description: 'Structure accessible, semantic web documents cleanly.',
    },
    {
      skillName: 'CSS',
      title: 'Modern CSS Layouts: Flexbox, Grid & Responsive Design',
      provider: 'web.dev',
      url: 'https://web.dev/learn/css',
      difficulty: ResourceDifficulty.BEGINNER,
      importance: PriorityLevel.MEDIUM,
      topics: ['Flexbox', 'CSS Grid', 'Custom Properties', 'Responsive Media Queries'],
      estimatedHours: 7,
      sequenceOrder: 1,
      description: 'Build responsive, pixel-precise layouts across desktop and mobile.',
    },
    {
      skillName: 'JavaScript',
      title: 'Modern JavaScript: Closures, Promises & ES Modules',
      provider: 'JavaScript.info',
      url: 'https://javascript.info/',
      difficulty: ResourceDifficulty.BEGINNER,
      importance: PriorityLevel.HIGH,
      topics: ['Async/Await', 'DOM Events', 'Array Methods', 'ES6 Modules'],
      estimatedHours: 12,
      sequenceOrder: 1,
      description: 'Master core JavaScript runtime behavior and asynchronous flows.',
    },
    {
      skillName: 'TypeScript',
      title: 'TypeScript Handbook: Type Narrowing, Generics & Utility Types',
      provider: 'TypeScript Docs',
      url: 'https://www.typescriptlang.org/docs/handbook/intro.html',
      difficulty: ResourceDifficulty.INTERMEDIATE,
      importance: PriorityLevel.HIGH,
      topics: ['Interfaces & Unions', 'Generics', 'Type Narrowing', 'Strict Mode'],
      estimatedHours: 9,
      sequenceOrder: 2,
      description: 'Write type-safe full-stack web applications and APIs.',
    },
    {
      skillName: 'React',
      title: 'React Official Learn Guide: State, Effects & Component Design',
      provider: 'React.dev',
      url: 'https://react.dev/learn',
      difficulty: ResourceDifficulty.INTERMEDIATE,
      importance: PriorityLevel.HIGH,
      topics: ['Hooks & Effects', 'State Lifting', 'Component Composition', 'Performance'],
      estimatedHours: 12,
      sequenceOrder: 2,
      description: 'Build interactive, maintainable component trees in React.',
    },
    {
      skillName: 'Pandas',
      title: 'Data Manipulation & Cleaning with Pandas',
      provider: 'Pandas Docs',
      url: 'https://pandas.pydata.org/docs/user_guide/10min.html',
      difficulty: ResourceDifficulty.BEGINNER,
      importance: PriorityLevel.HIGH,
      topics: ['DataFrames', 'GroupBy', 'Merging', 'Time Series'],
      estimatedHours: 8,
      sequenceOrder: 2,
      description: 'Prepare, transform, and analyze tabular datasets in Python.',
    },
    {
      skillName: 'Scikit-Learn',
      title: 'Supervised Learning & Model Evaluation with Scikit-Learn',
      provider: 'Scikit-Learn Docs',
      url: 'https://scikit-learn.org/stable/user_guide.html',
      difficulty: ResourceDifficulty.INTERMEDIATE,
      importance: PriorityLevel.HIGH,
      topics: ['Pipelines', 'Cross-Validation', 'Feature Engineering', 'ROC-AUC'],
      estimatedHours: 11,
      sequenceOrder: 3,
      description: 'Train, tune, and evaluate classical machine learning models.',
    },
    {
      skillName: 'NLP',
      title: 'Applied Natural Language Processing & Text Embeddings',
      provider: 'Hugging Face Learn',
      url: 'https://huggingface.co/learn/nlp-course',
      difficulty: ResourceDifficulty.ADVANCED,
      importance: PriorityLevel.MEDIUM,
      topics: ['Tokenization', 'Named Entity Recognition', 'Embeddings', 'Semantic Search'],
      estimatedHours: 14,
      sequenceOrder: 4,
      description: 'Extract structured insights and semantic similarity from unstructured text.',
    },
    {
      skillName: 'Linux',
      title: 'Linux Shell, Permissions, Processes & Networking',
      provider: 'Linux Journey',
      url: 'https://linuxjourney.com/',
      difficulty: ResourceDifficulty.BEGINNER,
      importance: PriorityLevel.HIGH,
      topics: ['Bash Scripting', 'systemd', 'Permissions', 'TCP/IP & Ports'],
      estimatedHours: 8,
      sequenceOrder: 1,
      description: 'Operate and troubleshoot Linux production environments confidently.',
    },
    {
      skillName: 'CI/CD',
      title: 'Automated Testing & Deployment Pipelines with GitHub Actions',
      provider: 'GitHub Docs',
      url: 'https://docs.github.com/en/actions',
      difficulty: ResourceDifficulty.INTERMEDIATE,
      importance: PriorityLevel.MEDIUM,
      topics: ['Workflows', 'Build Caching', 'Container Publishing', 'Deployment Gates'],
      estimatedHours: 6,
      sequenceOrder: 4,
      description: 'Automate lint, test, and container deployment on every commit.',
    },
  ];

  for (const res of extraResources) {
    const exists = await prisma.learningResource.findFirst({ where: { skillName: res.skillName } });
    if (!exists) {
      await prisma.learningResource.create({ data: res });
    }
  }

  // 8. Additional Notifications for key demo accounts
  const maya = studentByEmail.get('student@careershield.ai');
  const elena = recruiters.get('recruiter@apexcloud.com');
  const adminUser = await prisma.user.findUnique({ where: { email: 'admin@careershield.ai' } });

  if (maya) {
    const mayaNotifs = await prisma.notification.count({ where: { userId: maya.userId } });
    if (mayaNotifs < 4) {
      await prisma.notification.createMany({
        data: [
          {
            userId: maya.userId,
            title: 'Interview Scheduled!',
            message: 'ApexCloud Systems scheduled a technical screen for Design Systems & React Engineer.',
            type: 'SUCCESS',
            link: '/student/applications',
          },
          {
            userId: maya.userId,
            title: 'New 85%+ Job Match',
            message: 'Frontend Product Engineer at PulseStream Media matches your React & TypeScript stack.',
            type: 'INFO',
            link: '/student/jobs',
          },
        ],
      });
    }
  }

  if (elena) {
    const elenaNotifs = await prisma.notification.count({ where: { userId: elena.userId } });
    if (elenaNotifs < 3) {
      await prisma.notification.createMany({
        data: [
          {
            userId: elena.userId,
            title: 'New High-Match Applicant',
            message: 'Ananya Patel (UC Berkeley) applied for Junior Full Stack Developer.',
            type: 'INFO',
            link: '/recruiter/applicants',
          },
          {
            userId: elena.userId,
            title: 'Offer Accepted',
            message: 'Emma Chen accepted the Frontend Engineer (New Grad) offer.',
            type: 'SUCCESS',
            link: '/recruiter/applicants',
          },
        ],
      });
    }
  }

  if (adminUser) {
    const adminNotifs = await prisma.notification.count({ where: { userId: adminUser.id } });
    if (adminNotifs < 2) {
      await prisma.notification.create({
        data: {
          userId: adminUser.id,
          title: 'Demo Dataset Populated',
          message: '8 verified companies, 12 students, 6 recruiters, and 30+ applications are live.',
          type: 'SUCCESS',
          link: '/admin/dashboard',
        },
      });
    }
  }

  const [usersCount, companiesCount, jobsCount, appsCount, resumesCount, savedCount, resourcesCount] =
    await Promise.all([
      prisma.user.count(),
      prisma.company.count(),
      prisma.job.count(),
      prisma.application.count(),
      prisma.resume.count(),
      prisma.savedJob.count(),
      prisma.learningResource.count(),
    ]);

  console.log('Demo data flood complete!');
  console.log({
    newApplicationsAdded: createdApps,
    totals: {
      users: usersCount,
      companies: companiesCount,
      jobs: jobsCount,
      applications: appsCount,
      resumes: resumesCount,
      savedJobs: savedCount,
      learningResources: resourcesCount,
    },
  });
}

main()
  .catch((e) => {
    console.error('Flood seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
