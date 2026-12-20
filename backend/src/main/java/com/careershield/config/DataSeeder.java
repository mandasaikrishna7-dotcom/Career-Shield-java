package com.careershield.config;

import com.careershield.entity.*;
import com.careershield.repository.*;
import java.util.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class DataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final StudentProfileRepository studentProfileRepository;
    private final CompanyRepository companyRepository;
    private final RecruiterProfileRepository recruiterProfileRepository;
    private final ResumeRepository resumeRepository;
    private final JobRepository jobRepository;
    private final ApplicationRepository applicationRepository;
    private final SavedJobRepository savedJobRepository;
    private final LearningResourceRepository learningResourceRepository;
    private final NotificationRepository notificationRepository;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(
        UserRepository userRepository,
        StudentProfileRepository studentProfileRepository,
        CompanyRepository companyRepository,
        RecruiterProfileRepository recruiterProfileRepository,
        ResumeRepository resumeRepository,
        JobRepository jobRepository,
        ApplicationRepository applicationRepository,
        SavedJobRepository savedJobRepository,
        LearningResourceRepository learningResourceRepository,
        NotificationRepository notificationRepository,
        PasswordEncoder passwordEncoder
    ) {
        this.userRepository = userRepository;
        this.studentProfileRepository = studentProfileRepository;
        this.companyRepository = companyRepository;
        this.recruiterProfileRepository = recruiterProfileRepository;
        this.resumeRepository = resumeRepository;
        this.jobRepository = jobRepository;
        this.applicationRepository = applicationRepository;
        this.savedJobRepository = savedJobRepository;
        this.learningResourceRepository = learningResourceRepository;
        this.notificationRepository = notificationRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (userRepository.count() > 0) {
            return;
        }

        String demoPass = passwordEncoder.encode("CareerShield@123");

        // 1. Admin
        User admin = new User();
        admin.setEmail("admin@careershield.ai");
        admin.setFullName("Career Shield Admin");
        admin.setRole(UserRole.ADMIN);
        admin.setPasswordHash(demoPass);
        userRepository.save(admin);

        // 2. Companies
        Company apex = createCompany("ApexCloud Systems", "Cloud Infrastructure", "San Francisco, CA", "500-1000", "https://apexcloud.example.com",
            "Distributed cloud platforms, developer tooling, and high-throughput telemetry.");
        Company finpulse = createCompany("FinPulse Analytics", "FinTech & Data AI", "New York, NY", "200-500", "https://finpulse.example.com",
            "Real-time algorithmic risk modeling and institutional portfolio analytics.");
        Company veridian = createCompany("Veridian Health", "Digital Health AI", "Austin, TX", "100-250", "https://veridian.example.com",
            "Clinical workflow automation and privacy-preserving diagnostics.");

        // 3. Recruiters
        User elenaUser = createUser("recruiter@apexcloud.com", "Elena Vance", UserRole.RECRUITER, demoPass);
        RecruiterProfile elena = createRecruiter(elenaUser, apex, "VP of Engineering Talent");

        User marcusUser = createUser("talent@finpulse.com", "Marcus Sterling", UserRole.RECRUITER, demoPass);
        RecruiterProfile marcus = createRecruiter(marcusUser, finpulse, "Lead Technical Recruiter");

        // 4. Students
        User aaravUser = createUser("student@careershield.ai", "Aarav Sharma", UserRole.STUDENT, demoPass);
        StudentProfile aarav = createStudent(
            aaravUser,
            "Full Stack Software Engineer • Distributed Systems & Cloud",
            "Computer Science honors student building resilient SaaS backends, TypeScript frontends, and containerized cloud services.",
            "Stanford University", "Bachelor of Science", "Computer Science", 2026, 3.85,
            "Full Stack Developer",
            List.of("Java", "Spring Boot", "TypeScript", "React", "PostgreSQL", "Docker", "REST APIs", "Git", "HTML", "CSS", "JavaScript"),
            List.of("Leadership", "Communication", "Problem Solving", "Agile Teamwork"),
            List.of("AWS Certified Cloud Practitioner", "Oracle Java SE 17 Developer"),
            "https://github.com/aaravsharma-dev", "https://linkedin.com/in/aaravsharma"
        );

        User ethanUser = createUser("ethan.nair@university.edu", "Ethan Nair", UserRole.STUDENT, demoPass);
        StudentProfile ethan = createStudent(
            ethanUser,
            "ML & NLP Engineer • Applied Transformers & Data Pipelines",
            "Data Science senior focusing on interpretable NLP classifiers, FastAPI inference microservices, and reproducible benchmarks.",
            "UC Berkeley", "Bachelor of Science", "Data Science", 2026, 3.74,
            "AI / Machine Learning Engineer",
            List.of("Python", "FastAPI", "Pandas", "Scikit-Learn", "NLP", "SQL", "PostgreSQL", "Git"),
            List.of("Analytical Thinking", "Technical Writing", "Collaboration"),
            List.of("DeepLearning.AI NLP Specialization"),
            "https://github.com/ethannair", "https://linkedin.com/in/ethannair"
        );

        User ananyaUser = createUser("ananya.patel@university.edu", "Ananya Patel", UserRole.STUDENT, demoPass);
        StudentProfile ananya = createStudent(
            ananyaUser,
            "Site Reliability & Cloud Platform Engineer",
            "Graduate engineer specializing in Kubernetes orchestration, multi-region observability, and zero-downtime CI/CD pipelines.",
            "Carnegie Mellon University", "Master of Science", "Software Engineering", 2025, 3.91,
            "Cloud & DevOps Engineer",
            List.of("Linux", "Docker", "Kubernetes", "AWS", "CI/CD", "Git", "Python", "PostgreSQL"),
            List.of("Incident Response", "Mentorship", "Cross-Functional Leadership"),
            List.of("Certified Kubernetes Administrator (CKA)"),
            "https://github.com/ananyapatel", "https://linkedin.com/in/ananyapatel"
        );

        // 5. Resumes
        createResumeForStudent(
            aarav,
            "Aarav_Sharma_FullStack_Resume.pdf",
            86,
            List.of("Java", "Spring Boot", "TypeScript", "React", "PostgreSQL", "Docker", "REST APIs", "Git"),
            List.of("Kubernetes", "GraphQL", "Redis"),
            List.of("Strong production architecture experience across Java Spring Boot and React.",
                    "Quantified latency improvements across relational PostgreSQL workloads.",
                    "Active cloud certification and verified containerization skills."),
            List.of("Missing Kubernetes orchestration exposure for senior platform tracks.",
                    "No explicit caching layer benchmarks (Redis / Memcached) listed."),
            List.of("Add quantitative SLA metrics to your distributed telemetry project.",
                    "Include a unit & integration testing coverage summary (JUnit 5 / MockMvc).")
        );

        createResumeForStudent(
            ethan,
            "Ethan_Nair_ML_Resume.pdf",
            82,
            List.of("Python", "FastAPI", "Pandas", "Scikit-Learn", "NLP", "SQL", "Git"),
            List.of("Docker", "PostgreSQL", "PyTorch"),
            List.of("Clean end-to-end NLP pipeline design with FastAPI serving.",
                    "Solid statistical evaluation and SQL feature-store preparation."),
            List.of("Containerized deployment with Docker is not demonstrated in work history."),
            List.of("Benchmark inference p95 latency and document Docker image optimizations.")
        );

        // 6. Jobs
        Job fullStackJob = createJob(
            elena, apex,
            "Software Engineer I — Full Stack Platform",
            "Design high-throughput SaaS dashboards and Spring Boot / Node microservices powering ApexCloud's developer observability control plane.",
            "San Francisco, CA", "Hybrid", "Full-time", "Entry Level", "Bachelor's", 1.0, 118000, 148000,
            List.of("Java", "Spring Boot", "TypeScript", "React", "PostgreSQL", "REST APIs", "Git"),
            List.of("Docker", "Kubernetes", "AWS")
        );

        Job backendCloudJob = createJob(
            elena, apex,
            "Cloud Backend Engineer — Distributed Telemetry",
            "Build fault-tolerant ingestion pipelines, database query optimizers, and containerized orchestration agents.",
            "Remote (US)", "Remote", "Full-time", "Mid Level", "Bachelor's", 2.0, 132000, 165000,
            List.of("Java", "Docker", "Kubernetes", "AWS", "PostgreSQL", "Linux"),
            List.of("CI/CD", "Python")
        );

        Job aiEngineerJob = createJob(
            marcus, finpulse,
            "Applied AI / ML Engineer",
            "Productionize low-latency NLP scoring services, structured financial entity extraction, and drift monitoring dashboards.",
            "New York, NY", "Hybrid", "Full-time", "Entry Level", "Bachelor's", 1.0, 130000, 162000,
            List.of("Python", "FastAPI", "NLP", "Scikit-Learn", "Pandas", "PostgreSQL"),
            List.of("Docker", "AWS")
        );

        Job fintechInternJob = createJob(
            marcus, finpulse,
            "Software Engineering Intern — FinTech APIs",
            "Collaborate with core payments engineers to deliver idempotent ledger endpoints and audit-ready UI tools.",
            "New York, NY", "On-site", "Internship", "Internship", "Bachelor's", 0.0, 62000, 78000,
            List.of("Java", "Spring Boot", "REST APIs", "SQL", "Git"),
            List.of("React", "Docker")
        );

        Job devopsJob = createJob(
            elena, veridian,
            "Site Reliability Engineer (SRE)",
            "Own multi-cluster Kubernetes rollouts, HIPAA-grade audit pipelines, and automated infrastructure testing.",
            "Austin, TX", "Hybrid", "Full-time", "Mid Level", "Bachelor's", 2.0, 125000, 155000,
            List.of("Linux", "Docker", "Kubernetes", "AWS", "CI/CD"),
            List.of("Python", "PostgreSQL")
        );

        Job uiEngineerJob = createJob(
            marcus, veridian,
            "Frontend & Design Systems Engineer",
            "Craft accessible clinical dashboards in modern TypeScript, HTML5, CSS3, and responsive component systems.",
            "Austin, TX", "Remote", "Full-time", "Entry Level", "Bachelor's", 1.0, 108000, 134000,
            List.of("HTML", "CSS", "JavaScript", "TypeScript", "React", "Git"),
            List.of("REST APIs", "Testing")
        );

        // 7. Applications & Saved Jobs
        createApplication(fullStackJob, aarav, ApplicationStatus.SHORTLISTED, 91,
            List.of("Java", "Spring Boot", "TypeScript", "React", "PostgreSQL", "REST APIs", "Git", "Docker"),
            List.of("Kubernetes", "AWS"),
            "Strong full-stack match across core Java/Spring Boot backend, React/TypeScript frontend, and relational modeling.",
            "Excited to apply my distributed telemetry experience at ApexCloud.",
            "Strong resume quality score (86/100). Advancing to technical loop.");

        createApplication(fintechInternJob, aarav, ApplicationStatus.UNDER_REVIEW, 88,
            List.of("Java", "Spring Boot", "REST APIs", "Git", "React", "Docker"),
            List.of("SQL"),
            "Meets core backend requirements with verified Spring Boot and REST API implementation.",
            "Looking forward to contributing to FinPulse ledger microservices.",
            null);

        createApplication(aiEngineerJob, ethan, ApplicationStatus.INTERVIEW_SCHEDULED, 89,
            List.of("Python", "FastAPI", "NLP", "Scikit-Learn", "Pandas", "PostgreSQL"),
            List.of("Docker", "AWS"),
            "Matches all required Python ML and FastAPI serving criteria.",
            "Built deterministic NLP parsers aligned with FinPulse extraction goals.",
            "Panel interview scheduled for Thursday.");

        createApplication(devopsJob, ananya, ApplicationStatus.APPLIED, 94,
            List.of("Linux", "Docker", "Kubernetes", "AWS", "CI/CD", "Python", "PostgreSQL"),
            List.of(),
            "Full overlap across cloud infrastructure, Kubernetes administration, and CI/CD pipelines.",
            "CKA-certified engineer experienced in multi-region clusters.",
            null);

        SavedJob saved1 = new SavedJob();
        saved1.setJob(backendCloudJob);
        saved1.setStudent(aarav);
        savedJobRepository.save(saved1);

        SavedJob saved2 = new SavedJob();
        saved2.setJob(uiEngineerJob);
        saved2.setStudent(aarav);
        savedJobRepository.save(saved2);

        // 8. Learning Resources
        seedResource("Kubernetes", "Kubernetes Fundamentals & Cluster Operations", "Linux Foundation / Docs",
            "https://kubernetes.io/docs/tutorials/kubernetes-basics/", ResourceDifficulty.INTERMEDIATE, PriorityLevel.HIGH,
            List.of("Pods & Deployments", "Services & Ingress", "ConfigMaps & Secrets", "Horizontal Autoscaling"), 14, 1,
            "Deploy resilient Spring Boot and Python microservices cleanly on Kubernetes.");
        seedResource("AWS", "AWS Cloud Solutions Architecture Track", "AWS Training",
            "https://aws.amazon.com/training/", ResourceDifficulty.INTERMEDIATE, PriorityLevel.HIGH,
            List.of("IAM & Security", "ECS / EKS Containers", "RDS MySQL & PostgreSQL", "S3 Storage"), 12, 2,
            "Master production cloud IAM, managed relational databases, and private object storage.");
        seedResource("Docker", "Production Containers & Multi-Stage Builds", "Docker Docs",
            "https://docs.docker.com/get-started/", ResourceDifficulty.BEGINNER, PriorityLevel.HIGH,
            List.of("Multi-stage Dockerfiles", "Compose Networks", "Image Hardening", "Healthchecks"), 7, 3,
            "Package JVM and Python applications into lightweight immutable images.");
        seedResource("PostgreSQL", "Indexing, Query Plans & ACID Transactions", "PostgreSQL Tutorial",
            "https://www.postgresql.org/docs/current/tutorial.html", ResourceDifficulty.INTERMEDIATE, PriorityLevel.HIGH,
            List.of("B-Tree Indexes", "EXPLAIN ANALYZE", "Connection Pooling", "Schema Migrations"), 10, 4,
            "Optimize relational persistence across MySQL and PostgreSQL engines.");
        seedResource("Node.js", "Asynchronous Event Loops & Backend Patterns", "Node.js Learn",
            "https://nodejs.org/en/learn/getting-started/introduction-to-nodejs", ResourceDifficulty.BEGINNER, PriorityLevel.MEDIUM,
            List.of("Event Loop", "Streams", "Async I/O", "Error Handling"), 8, 5,
            "Understand event-driven I/O internals and service concurrency.");
        seedResource("FastAPI", "High-Performance Python Microservices", "FastAPI Docs",
            "https://fastapi.tiangolo.com/tutorial/", ResourceDifficulty.BEGINNER, PriorityLevel.HIGH,
            List.of("Pydantic Schemas", "Dependency Injection", "Async Endpoints", "OpenAPI Docs"), 8, 6,
            "Build typed ML and NLP inference endpoints in Python.");
        seedResource("Testing", "Automated Integration & Contract Testing", "JUnit & MockMvc Guide",
            "https://spring.io/guides/gs/testing-web", ResourceDifficulty.INTERMEDIATE, PriorityLevel.MEDIUM,
            List.of("Unit Mocks", "Spring MockMvc", "Transactional Rollbacks", "CI Regression Suites"), 6, 7,
            "Guarantee zero regressions across MVC controllers and service layers.");

        // 9. Notifications (unread by default so notification bell shows live items + read dismissal)
        createNotification(aaravUser, "Shortlisted at ApexCloud Systems",
            "Your application for Software Engineer I — Full Stack Platform moved to SHORTLISTED (91% match).",
            "SUCCESS", "/student/applications");
        createNotification(aaravUser, "Resume Score Updated: 86/100",
            "Aarav_Sharma_FullStack_Resume.pdf was analyzed. Review 3 actionable optimization tips.",
            "INFO", "/student/resume");
        createNotification(elenaUser, "New High-Match Candidate (91%)",
            "Aarav Sharma applied to Software Engineer I — Full Stack Platform.",
            "INFO", "/recruiter/applicants");
        createNotification(admin, "Platform Seeded Successfully",
            "Career Shield MySQL/Spring Boot environment initialized with demo profiles, jobs, and telemetry.",
            "INFO", "/admin/dashboard");
    }

    private User createUser(String email, String fullName, UserRole role, String passwordHash) {
        User u = new User();
        u.setEmail(email);
        u.setFullName(fullName);
        u.setRole(role);
        u.setPasswordHash(passwordHash);
        u.setActive(true);
        return userRepository.save(u);
    }

    private Company createCompany(String name, String industry, String location, String size, String website, String description) {
        Company c = new Company();
        c.setName(name);
        c.setIndustry(industry);
        c.setLocation(location);
        c.setSize(size);
        c.setWebsite(website);
        c.setDescription(description);
        return companyRepository.save(c);
    }

    private RecruiterProfile createRecruiter(User user, Company company, String title) {
        RecruiterProfile rp = new RecruiterProfile();
        rp.setUser(user);
        rp.setCompany(company);
        rp.setJobTitle(title);
        rp.setVerified(true);
        return recruiterProfileRepository.save(rp);
    }

    private StudentProfile createStudent(
        User user, String headline, String bio, String university, String degree, String major,
        int gradYear, double gpa, String targetRole, List<String> techSkills, List<String> softSkills,
        List<String> certs, String githubUrl, String linkedinUrl
    ) {
        StudentProfile sp = new StudentProfile();
        sp.setUser(user);
        sp.setHeadline(headline);
        sp.setBio(bio);
        sp.setUniversity(university);
        sp.setDegree(degree);
        sp.setMajor(major);
        sp.setGraduationYear(gradYear);
        sp.setGpa(gpa);
        sp.setTargetRole(targetRole);
        sp.setTechnicalSkills(new ArrayList<>(techSkills));
        sp.setSoftSkills(new ArrayList<>(softSkills));
        sp.setCertifications(new ArrayList<>(certs));
        sp.setGithubUrl(githubUrl);
        sp.setLinkedinUrl(linkedinUrl);
        sp.setProjects(List.of(Map.of("title", "Career Telemetry Engine", "stack", String.join(", ", techSkills.subList(0, Math.min(4, techSkills.size()))))));
        sp.setWorkExperience(List.of(Map.of("role", "Software Engineering Intern", "company", "CloudScale Labs", "duration", "Summer 2025")));
        sp.setEducationDetails(List.of(Map.of("school", university, "degree", degree + " in " + major)));
        return studentProfileRepository.save(sp);
    }

    private void createResumeForStudent(
        StudentProfile student, String fileName, int score,
        List<String> foundSkills, List<String> missingSkills,
        List<String> strengths, List<String> weaknesses, List<String> suggestions
    ) {
        Resume r = new Resume();
        r.setStudentProfile(student);
        r.setFileName(fileName);
        r.setFileType("application/pdf");
        r.setFileSizeBytes(184320);
        r.setRawText("Resume for " + student.getUser().getFullName() + " - Skills: " + String.join(", ", foundSkills));
        r.setParsedContact(Map.of("email", student.getUser().getEmail(), "location", "United States"));
        r.setParsedEducation(student.getEducationDetails());
        r.setParsedProjects(student.getProjects());
        r.setParsedExperience(student.getWorkExperience());
        r.setParsedCertifications(student.getCertifications());
        r.setMissingSkills(missingSkills);
        r.setStrengths(strengths);
        r.setWeaknesses(weaknesses);
        r.setSuggestions(suggestions);
        r.setQualityScore(score);
        r.setAnalysisProvider("rule-based");
        for (String skill : foundSkills) {
            ExtractedSkill es = new ExtractedSkill();
            es.setResume(r);
            es.setName(skill);
            es.setCategory(SkillCategory.TECHNICAL);
            es.setConfidence(0.92);
            r.getExtractedSkills().add(es);
        }
        resumeRepository.save(r);
    }

    private Job createJob(
        RecruiterProfile recruiter, Company company, String title, String description,
        String location, String workMode, String empType, String expLevel, String minEdu,
        double minYrs, int salMin, int salMax, List<String> required, List<String> optional
    ) {
        Job job = new Job();
        job.setRecruiter(recruiter);
        job.setCompany(company);
        job.setTitle(title);
        job.setDescription(description);
        job.setLocation(location);
        job.setWorkMode(workMode);
        job.setEmploymentType(empType);
        job.setExperienceLevel(expLevel);
        job.setMinEducation(minEdu);
        job.setMinExperienceYrs(minYrs);
        job.setSalaryMin(salMin);
        job.setSalaryMax(salMax);
        job.setStatus(JobStatus.ACTIVE);

        for (String req : required) {
            JobSkill js = new JobSkill();
            js.setJob(job);
            js.setSkillName(req);
            js.setRequirementType(SkillRequirementType.REQUIRED);
            js.setCategory(SkillCategory.TECHNICAL);
            js.setPriority(PriorityLevel.HIGH);
            job.getSkills().add(js);
        }
        for (String opt : optional) {
            JobSkill js = new JobSkill();
            js.setJob(job);
            js.setSkillName(opt);
            js.setRequirementType(SkillRequirementType.OPTIONAL);
            js.setCategory(SkillCategory.TOOL);
            js.setPriority(PriorityLevel.MEDIUM);
            job.getSkills().add(js);
        }
        return jobRepository.save(job);
    }

    private void createApplication(
        Job job, StudentProfile student, ApplicationStatus status, int matchScore,
        List<String> matched, List<String> missing, String explanation, String coverNote, String recNotes
    ) {
        Application app = new Application();
        app.setJob(job);
        app.setStudent(student);
        app.setStatus(status);
        app.setMatchScore(matchScore);
        app.setMatchedSkills(new ArrayList<>(matched));
        app.setMissingSkills(new ArrayList<>(missing));
        app.setMatchExplanation(explanation);
        app.setCoverNote(coverNote);
        app.setRecruiterNotes(recNotes);
        applicationRepository.save(app);
    }

    private void seedResource(
        String skill, String title, String provider, String url,
        ResourceDifficulty difficulty, PriorityLevel importance, List<String> topics,
        int hours, int seq, String desc
    ) {
        LearningResource lr = new LearningResource();
        lr.setSkillName(skill);
        lr.setTitle(title);
        lr.setProvider(provider);
        lr.setUrl(url);
        lr.setDifficulty(difficulty);
        lr.setImportance(importance);
        lr.setTopics(topics);
        lr.setEstimatedHours(hours);
        lr.setSequenceOrder(seq);
        lr.setDescription(desc);
        learningResourceRepository.save(lr);
    }

    private void createNotification(User user, String title, String message, String type, String link) {
        Notification n = new Notification();
        n.setUser(user);
        n.setTitle(title);
        n.setMessage(message);
        n.setType(type);
        n.setRead(false);
        n.setLink(link);
        notificationRepository.save(n);
    }
}
