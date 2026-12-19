import { PrismaClient, UserRole, SkillCategory, SkillRequirementType, PriorityLevel, ResourceDifficulty, ApplicationStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Career Shield database...');

  const passwordHash = await bcrypt.hash('CareerShield@123', 12);

  // 1. Admin User
  const admin = await prisma.user.upsert({
    where: { email: 'admin@careershield.ai' },
    update: {},
    create: {
      email: 'admin@careershield.ai',
      passwordHash,
      fullName: 'Aarav Mehta (Platform Admin)',
      role: UserRole.ADMIN,
    },
  });

  // 2. Companies
  const apexCloud = await prisma.company.upsert({
    where: { name: 'ApexCloud Systems' },
    update: {},
    create: {
      name: 'ApexCloud Systems',
      industry: 'Cloud Infrastructure & AI',
      website: 'https://apexcloud.example.com',
      location: 'San Francisco, CA',
      size: '500-1000 employees',
      description: 'Building resilient cloud-native platforms and developer intelligence tools.',
    },
  });

  const finpulse = await prisma.company.upsert({
    where: { name: 'FinPulse Labs' },
    update: {},
    create: {
      name: 'FinPulse Labs',
      industry: 'FinTech & Analytics',
      website: 'https://finpulse.example.com',
      location: 'New York, NY',
      size: '200-500 employees',
      description: 'Real-time payment intelligence and predictive risk modeling for modern fintech.',
    },
  });

  const veridian = await prisma.company.upsert({
    where: { name: 'Veridian Health AI' },
    update: {},
    create: {
      name: 'Veridian Health AI',
      industry: 'Healthcare Technology',
      website: 'https://veridian.example.com',
      location: 'Boston, MA',
      size: '100-250 employees',
      description: 'Applied NLP and clinical decision support platforms for hospital networks.',
    },
  });

  // 3. Recruiters
  const recruiter1User = await prisma.user.upsert({
    where: { email: 'recruiter@apexcloud.com' },
    update: {},
    create: {
      email: 'recruiter@apexcloud.com',
      passwordHash,
      fullName: 'Elena Vance',
      role: UserRole.RECRUITER,
      recruiterProfile: {
        create: {
          companyId: apexCloud.id,
          jobTitle: 'Senior Technical Recruiter',
          phone: '+1 (415) 555-0142',
          linkedinUrl: 'https://linkedin.com/in/elena-vance-demo',
          verified: true,
        },
      },
    },
    include: { recruiterProfile: true },
  });

  const recruiter2User = await prisma.user.upsert({
    where: { email: 'talent@finpulse.com' },
    update: {},
    create: {
      email: 'talent@finpulse.com',
      passwordHash,
      fullName: 'Marcus Sterling',
      role: UserRole.RECRUITER,
      recruiterProfile: {
        create: {
          companyId: finpulse.id,
          jobTitle: 'University Recruiting Lead',
          phone: '+1 (212) 555-0198',
          linkedinUrl: 'https://linkedin.com/in/marcus-sterling-demo',
          verified: true,
        },
      },
    },
    include: { recruiterProfile: true },
  });

  // 4. Students
  const student1User = await prisma.user.upsert({
    where: { email: 'student@careershield.ai' },
    update: {},
    create: {
      email: 'student@careershield.ai',
      passwordHash,
      fullName: 'Maya Lin',
      role: UserRole.STUDENT,
      studentProfile: {
        create: {
          headline: 'Final-Year B.S. Computer Science Student | Full-Stack & Cloud Enthusiast',
          bio: 'Passionate about building accessible web applications, APIs, and data-driven software.',
          phone: '+1 (650) 555-0114',
          location: 'San Jose, CA',
          university: 'San Jose State University',
          degree: 'B.S. Computer Science',
          major: 'Computer Science',
          graduationYear: 2026,
          gpa: 3.82,
          targetRole: 'Full Stack Developer',
          technicalSkills: ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Next.js', 'Git', 'Python'],
          softSkills: ['Problem Solving', 'Team Collaboration', 'Communication', 'Agile'],
          certifications: ['AWS Certified Cloud Practitioner', 'Meta Front-End Developer'],
          projects: [
            {
              title: 'CampusConnect Event Hub',
              description: 'Built a React + TypeScript campus events portal serving 800+ students with search and RSVP tracking.',
              techStack: ['React', 'TypeScript', 'Tailwind CSS'],
            },
            {
              title: 'StudyBuddy AI Flashcards',
              description: 'Python Flask microservice generating spaced-repetition flashcards from lecture PDFs.',
              techStack: ['Python', 'NLP', 'REST APIs'],
            },
          ],
          workExperience: [
            {
              role: 'Software Engineering Intern',
              company: 'BayArea Digital',
              duration: 'Summer 2025 (3 months)',
              summary: 'Developed reusable React UI components and improved Lighthouse performance by 24%.',
            },
          ],
          educationDetails: [
            {
              institution: 'San Jose State University',
              degree: 'B.S. in Computer Science',
              period: '2022 - 2026',
              gpa: '3.82 / 4.00',
            },
          ],
          githubUrl: 'https://github.com/mayalin-demo',
          linkedinUrl: 'https://linkedin.com/in/mayalin-demo',
        },
      },
    },
    include: { studentProfile: true },
  });

  const student2User = await prisma.user.upsert({
    where: { email: 'rahul.sharma@university.edu' },
    update: {},
    create: {
      email: 'rahul.sharma@university.edu',
      passwordHash,
      fullName: 'Rahul Sharma',
      role: UserRole.STUDENT,
      studentProfile: {
        create: {
          headline: 'Data Science & ML Undergrad | Python, SQL, FastAPI',
          bio: 'Focused on applied machine learning, NLP pipelines, and analytics dashboards.',
          location: 'Austin, TX',
          university: 'UT Austin',
          degree: 'B.S. Data Science',
          major: 'Data Science',
          graduationYear: 2026,
          gpa: 3.9,
          targetRole: 'AI / Machine Learning Engineer',
          technicalSkills: ['Python', 'SQL', 'PostgreSQL', 'FastAPI', 'Pandas', 'Scikit-Learn', 'Docker', 'Git'],
          softSkills: ['Analytical Thinking', 'Presentation', 'Leadership'],
          certifications: ['DeepLearning.AI Machine Learning Specialization'],
          projects: [
            {
              title: 'FraudGuard Transaction Classifier',
              description: 'Trained XGBoost and Scikit-Learn models achieving 0.94 ROC-AUC on imbalanced financial streams.',
              techStack: ['Python', 'Scikit-Learn', 'FastAPI'],
            },
          ],
          workExperience: [
            {
              role: 'Data Analytics Intern',
              company: 'LoneStar Metrics',
              duration: 'May 2025 - Aug 2025',
              summary: 'Automated ETL pipelines in Python and PostgreSQL reducing reporting latency by 40%.',
            },
          ],
          educationDetails: [
            {
              institution: 'University of Texas at Austin',
              degree: 'B.S. in Data Science',
              period: '2022 - 2026',
              gpa: '3.90 / 4.00',
            },
          ],
        },
      },
    },
    include: { studentProfile: true },
  });

  // 5. Initial Resume for Maya Lin
  if (student1User.studentProfile) {
    const existingResumes = await prisma.resume.count({
      where: { studentProfileId: student1User.studentProfile.id },
    });

    if (existingResumes === 0) {
      await prisma.resume.create({
        data: {
          studentProfileId: student1User.studentProfile.id,
          fileName: 'Maya_Lin_CS_Resume.pdf',
          fileType: 'application/pdf',
          fileSizeBytes: 184320,
          rawText: 'Maya Lin - San Jose, CA - mayalin@example.com. Education: B.S. Computer Science, San Jose State University (2026), GPA 3.82. Skills: HTML, CSS, JavaScript, TypeScript, React, Next.js, Python, Git, Problem Solving, Team Collaboration. Experience: Software Engineering Intern at BayArea Digital. Projects: CampusConnect Event Hub, StudyBuddy AI Flashcards. Certifications: AWS Certified Cloud Practitioner.',
          parsedContact: {
            name: 'Maya Lin',
            email: 'student@careershield.ai',
            phone: '+1 (650) 555-0114',
            location: 'San Jose, CA',
          },
          parsedEducation: [
            { institution: 'San Jose State University', degree: 'B.S. Computer Science', year: '2026' },
          ],
          parsedProjects: [
            { title: 'CampusConnect Event Hub', details: 'React + TypeScript campus portal for 800+ students' },
            { title: 'StudyBuddy AI Flashcards', details: 'Python NLP flashcard microservice' },
          ],
          parsedExperience: [
            { role: 'Software Engineering Intern', company: 'BayArea Digital', duration: 'Summer 2025' },
          ],
          parsedCertifications: ['AWS Certified Cloud Practitioner'],
          missingSkills: ['Node.js', 'PostgreSQL', 'REST APIs', 'Docker'],
          strengths: [
            'Strong modern frontend foundation with React, Next.js, and TypeScript',
            'Quantified internship impact (+24% Lighthouse performance)',
            'Verified cloud certification (AWS Certified Cloud Practitioner)',
          ],
          weaknesses: [
            'Limited backend database and containerization experience listed',
            'No automated testing frameworks (Jest, Vitest, Playwright) mentioned',
          ],
          suggestions: [
            'Add a full-stack project integrating Node.js, PostgreSQL, and REST APIs',
            'Include unit/integration testing metrics to demonstrate production readiness',
            'Specify measurable user or latency outcomes on StudyBuddy AI Flashcards',
          ],
          qualityScore: 78,
          analysisProvider: 'rule-based',
          extractedSkills: {
            create: [
              { name: 'HTML', category: SkillCategory.TECHNICAL, confidence: 0.96 },
              { name: 'CSS', category: SkillCategory.TECHNICAL, confidence: 0.95 },
              { name: 'JavaScript', category: SkillCategory.TECHNICAL, confidence: 0.96 },
              { name: 'TypeScript', category: SkillCategory.TECHNICAL, confidence: 0.94 },
              { name: 'React', category: SkillCategory.TECHNICAL, confidence: 0.97 },
              { name: 'Next.js', category: SkillCategory.TECHNICAL, confidence: 0.91 },
              { name: 'Python', category: SkillCategory.TECHNICAL, confidence: 0.88 },
              { name: 'Git', category: SkillCategory.TOOL, confidence: 0.93 },
              { name: 'Problem Solving', category: SkillCategory.SOFT, confidence: 0.86 },
              { name: 'Team Collaboration', category: SkillCategory.SOFT, confidence: 0.87 },
            ],
          },
        },
      });
    }
  }

  // 6. Jobs
  const existingJobs = await prisma.job.count();
  let createdJobs: { id: string; title: string }[] = [];

  if (existingJobs === 0 && recruiter1User.recruiterProfile && recruiter2User.recruiterProfile) {
    const job1 = await prisma.job.create({
      data: {
        recruiterId: recruiter1User.recruiterProfile.id,
        companyId: apexCloud.id,
        title: 'Junior Full Stack Developer',
        description:
          'Join ApexCloud Systems to build customer-facing SaaS dashboards using React, TypeScript, Node.js, Express.js, and PostgreSQL. Ideal for graduating seniors with strong frontend foundations eager to scale backend APIs.',
        location: 'San Francisco, CA',
        workMode: 'Hybrid',
        employmentType: 'Full-time',
        experienceLevel: 'Entry Level',
        minEducation: "Bachelor's",
        minExperienceYrs: 0,
        salaryMin: 95000,
        salaryMax: 122000,
        skills: {
          create: [
            { skillName: 'React', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
            { skillName: 'TypeScript', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
            { skillName: 'JavaScript', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
            { skillName: 'Node.js', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
            { skillName: 'PostgreSQL', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
            { skillName: 'REST APIs', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.MEDIUM },
            { skillName: 'Docker', requirementType: SkillRequirementType.OPTIONAL, category: SkillCategory.TOOL, priority: PriorityLevel.LOW },
            { skillName: 'Team Collaboration', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.SOFT, priority: PriorityLevel.MEDIUM },
          ],
        },
      },
    });

    const job2 = await prisma.job.create({
      data: {
        recruiterId: recruiter1User.recruiterProfile.id,
        companyId: apexCloud.id,
        title: 'Frontend Engineer (New Grad)',
        description:
          'Craft high-performance, accessible web experiences in Next.js, React, Tailwind CSS, and TypeScript. Collaborate closely with product designers and AI engineers.',
        location: 'Remote (US)',
        workMode: 'Remote',
        employmentType: 'Full-time',
        experienceLevel: 'Entry Level',
        minEducation: "Bachelor's",
        minExperienceYrs: 0,
        salaryMin: 90000,
        salaryMax: 115000,
        skills: {
          create: [
            { skillName: 'React', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
            { skillName: 'Next.js', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
            { skillName: 'TypeScript', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
            { skillName: 'HTML', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.MEDIUM },
            { skillName: 'CSS', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.MEDIUM },
            { skillName: 'Git', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TOOL, priority: PriorityLevel.MEDIUM },
            { skillName: 'Communication', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.SOFT, priority: PriorityLevel.MEDIUM },
            { skillName: 'Testing', requirementType: SkillRequirementType.OPTIONAL, category: SkillCategory.TECHNICAL, priority: PriorityLevel.LOW },
          ],
        },
      },
    });

    const job3 = await prisma.job.create({
      data: {
        recruiterId: recruiter2User.recruiterProfile.id,
        companyId: finpulse.id,
        title: 'Associate AI & Backend Engineer',
        description:
          'Build intelligent risk scoring services using Python, FastAPI, PostgreSQL, Docker, and LLM APIs. Work with real-time financial telemetry.',
        location: 'New York, NY',
        workMode: 'Hybrid',
        employmentType: 'Full-time',
        experienceLevel: 'Entry Level',
        minEducation: "Bachelor's",
        minExperienceYrs: 0.5,
        salaryMin: 105000,
        salaryMax: 135000,
        skills: {
          create: [
            { skillName: 'Python', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
            { skillName: 'FastAPI', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
            { skillName: 'PostgreSQL', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
            { skillName: 'Docker', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TOOL, priority: PriorityLevel.MEDIUM },
            { skillName: 'SQL', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
            { skillName: 'Problem Solving', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.SOFT, priority: PriorityLevel.MEDIUM },
            { skillName: 'Scikit-Learn', requirementType: SkillRequirementType.OPTIONAL, category: SkillCategory.TECHNICAL, priority: PriorityLevel.LOW },
          ],
        },
      },
    });

    const job4 = await prisma.job.create({
      data: {
        recruiterId: recruiter2User.recruiterProfile.id,
        companyId: veridian.id,
        title: 'Cloud & DevOps Intern',
        description:
          'Support CI/CD automation, container orchestration with Docker and Kubernetes, and AWS cloud security monitoring.',
        location: 'Boston, MA',
        workMode: 'On-site',
        employmentType: 'Internship',
        experienceLevel: 'Internship',
        minEducation: "Bachelor's",
        minExperienceYrs: 0,
        salaryMin: 65000,
        salaryMax: 80000,
        skills: {
          create: [
            { skillName: 'Docker', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TOOL, priority: PriorityLevel.HIGH },
            { skillName: 'Kubernetes', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TOOL, priority: PriorityLevel.HIGH },
            { skillName: 'AWS', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.HIGH },
            { skillName: 'Linux', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TECHNICAL, priority: PriorityLevel.MEDIUM },
            { skillName: 'Python', requirementType: SkillRequirementType.OPTIONAL, category: SkillCategory.TECHNICAL, priority: PriorityLevel.LOW },
            { skillName: 'Git', requirementType: SkillRequirementType.REQUIRED, category: SkillCategory.TOOL, priority: PriorityLevel.MEDIUM },
          ],
        },
      },
    });

    createdJobs = [job1, job2, job3, job4];

    // 7. Sample Applications & Saved Jobs
    if (student1User.studentProfile && student2User.studentProfile) {
      await prisma.application.create({
        data: {
          jobId: job2.id,
          studentId: student1User.studentProfile.id,
          status: ApplicationStatus.SHORTLISTED,
          matchScore: 91,
          matchedSkills: ['React', 'Next.js', 'TypeScript', 'HTML', 'CSS', 'Git', 'Communication'],
          missingSkills: ['Testing'],
          matchExplanation: 'Strong alignment across 7 of 8 skills including all core frontend requirements and internship experience.',
          coverNote: 'Excited to bring my React and Next.js internship experience to ApexCloud Systems.',
        },
      });

      await prisma.application.create({
        data: {
          jobId: job3.id,
          studentId: student2User.studentProfile.id,
          status: ApplicationStatus.INTERVIEW_SCHEDULED,
          matchScore: 94,
          matchedSkills: ['Python', 'FastAPI', 'PostgreSQL', 'Docker', 'SQL', 'Scikit-Learn'],
          missingSkills: ['Problem Solving'],
          matchExplanation: 'Matches 100% of required technical stack with relevant data analytics internship and ML project.',
          coverNote: 'Built FastAPI ML services and PostgreSQL ETL pipelines during my internship.',
        },
      });

      await prisma.savedJob.create({
        data: {
          jobId: job1.id,
          studentId: student1User.studentProfile.id,
        },
      });
    }
  }

  // 8. Learning Resources (for missing skills & personalized roadmaps)
  const existingResources = await prisma.learningResource.count();
  if (existingResources === 0) {
    await prisma.learningResource.createMany({
      data: [
        {
          skillName: 'Node.js',
          title: 'Node.js Official Learn Guide & Event Loop Architecture',
          provider: 'Node.js Foundation',
          url: 'https://nodejs.org/en/learn/getting-started/introduction-to-nodejs',
          difficulty: ResourceDifficulty.BEGINNER,
          importance: PriorityLevel.HIGH,
          topics: ['Async I/O', 'Streams', 'HTTP Modules', 'npm Scripts'],
          estimatedHours: 8,
          sequenceOrder: 1,
          description: 'Master server-side JavaScript fundamentals and asynchronous runtime mechanics.',
        },
        {
          skillName: 'Express.js',
          title: 'Building Production REST APIs with Express & Middleware',
          provider: 'MDN Web Docs',
          url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Server-side/Express_Nodejs',
          difficulty: ResourceDifficulty.INTERMEDIATE,
          importance: PriorityLevel.HIGH,
          topics: ['Routing', 'Middleware Chains', 'Error Handling', 'Validation'],
          estimatedHours: 10,
          sequenceOrder: 2,
          description: 'Design clean REST controllers, authentication middleware, and structured responses.',
        },
        {
          skillName: 'PostgreSQL',
          title: 'Relational Database Design, Joins & Indexing in PostgreSQL',
          provider: 'PostgreSQL Tutorial',
          url: 'https://www.postgresql.org/docs/current/tutorial.html',
          difficulty: ResourceDifficulty.BEGINNER,
          importance: PriorityLevel.HIGH,
          topics: ['Schema Normalization', 'Foreign Keys', 'B-Tree Indexes', 'Transactions'],
          estimatedHours: 12,
          sequenceOrder: 3,
          description: 'Learn relational modeling, query optimization, and ACID transactions.',
        },
        {
          skillName: 'REST APIs',
          title: 'RESTful API Design Best Practices & OpenAPI Contracts',
          provider: 'Microsoft Learn / Swagger',
          url: 'https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design',
          difficulty: ResourceDifficulty.INTERMEDIATE,
          importance: PriorityLevel.HIGH,
          topics: ['HTTP Semantics', 'Status Codes', 'Pagination', 'Rate Limiting'],
          estimatedHours: 6,
          sequenceOrder: 4,
          description: 'Architect predictable, secure, and well-documented REST services.',
        },
        {
          skillName: 'Docker',
          title: 'Docker Containers & Multi-Stage Builds for Full-Stack Apps',
          provider: 'Docker Docs',
          url: 'https://docs.docker.com/get-started/',
          difficulty: ResourceDifficulty.INTERMEDIATE,
          importance: PriorityLevel.MEDIUM,
          topics: ['Dockerfiles', 'Docker Compose', 'Networking', 'Multi-stage Builds'],
          estimatedHours: 7,
          sequenceOrder: 5,
          description: 'Package Node.js, Python FastAPI, and PostgreSQL services reproducibly.',
        },
        {
          skillName: 'FastAPI',
          title: 'FastAPI High-Performance Python APIs & Pydantic Validation',
          provider: 'FastAPI Official Docs',
          url: 'https://fastapi.tiangolo.com/tutorial/',
          difficulty: ResourceDifficulty.BEGINNER,
          importance: PriorityLevel.HIGH,
          topics: ['Type Hints', 'Pydantic Models', 'Dependency Injection', 'Async Endpoints'],
          estimatedHours: 8,
          sequenceOrder: 1,
          description: 'Build fast, self-documenting AI microservices in Python.',
        },
        {
          skillName: 'Testing',
          title: 'Automated Unit & Integration Testing with Vitest and Playwright',
          provider: 'Vitest Docs',
          url: 'https://vitest.dev/guide/',
          difficulty: ResourceDifficulty.INTERMEDIATE,
          importance: PriorityLevel.MEDIUM,
          topics: ['Unit Tests', 'Mocking', 'API Integration Tests', 'E2E Flows'],
          estimatedHours: 6,
          sequenceOrder: 6,
          description: 'Ensure application reliability with fast automated test suites.',
        },
        {
          skillName: 'Kubernetes',
          title: 'Kubernetes Basics: Pods, Deployments & Services',
          provider: 'Kubernetes.io',
          url: 'https://kubernetes.io/docs/tutorials/kubernetes-basics/',
          difficulty: ResourceDifficulty.ADVANCED,
          importance: PriorityLevel.MEDIUM,
          topics: ['Pods', 'Services', 'ConfigMaps', 'Scaling'],
          estimatedHours: 14,
          sequenceOrder: 7,
          description: 'Orchestrate containerized microservices in production clusters.',
        },
        {
          skillName: 'AWS',
          title: 'AWS Cloud Foundations: IAM, EC2, RDS & S3',
          provider: 'AWS Skill Builder',
          url: 'https://aws.amazon.com/training/',
          difficulty: ResourceDifficulty.INTERMEDIATE,
          importance: PriorityLevel.HIGH,
          topics: ['IAM Security', 'RDS Postgres', 'ECS/EC2', 'S3 Storage'],
          estimatedHours: 12,
          sequenceOrder: 5,
          description: 'Deploy and secure full-stack cloud applications on AWS.',
        },
        {
          skillName: 'System Design',
          title: 'Scalable Backend Architecture & Caching Fundamentals',
          provider: 'System Design Primer',
          url: 'https://github.com/donnemartin/system-design-primer',
          difficulty: ResourceDifficulty.ADVANCED,
          importance: PriorityLevel.MEDIUM,
          topics: ['Load Balancing', 'Caching', 'Message Queues', 'Database Sharding'],
          estimatedHours: 16,
          sequenceOrder: 8,
          description: 'Prepare for technical architecture interviews and large-scale systems.',
        },
      ],
    });
  }

  // 9. Notifications
  const existingNotifs = await prisma.notification.count();
  if (existingNotifs === 0) {
    await prisma.notification.createMany({
      data: [
        {
          userId: student1User.id,
          title: 'Application Shortlisted!',
          message: 'ApexCloud Systems shortlisted your application for Frontend Engineer (New Grad).',
          type: 'SUCCESS',
          link: '/student/applications',
        },
        {
          userId: student1User.id,
          title: 'Resume Analysis Ready',
          message: 'Your resume scored 78/100. Check missing skills like Node.js and PostgreSQL to boost matches.',
          type: 'INFO',
          link: '/student/resume',
        },
        {
          userId: recruiter1User.id,
          title: 'New High-Match Candidate',
          message: 'Maya Lin matched 91% with Frontend Engineer (New Grad).',
          type: 'INFO',
          link: '/recruiter/applicants',
        },
        {
          userId: admin.id,
          title: 'Platform Health Nominal',
          message: 'All Career Shield services and seeded datasets are active.',
          type: 'INFO',
          link: '/admin/dashboard',
        },
      ],
    });
  }

  console.log(`Seed complete. Created/verified ${createdJobs.length} initial jobs.`);
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
