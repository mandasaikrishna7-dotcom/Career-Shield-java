# Career Shield — Intelligent Career, Resume & Placement Platform

**Career Shield** is a full-stack AI-powered career intelligence and placement management platform built with **Java 17**, **Spring Boot 3.4.5 (Spring MVC, Spring Security, Spring Data JPA / Hibernate)**, **Thymeleaf**, **Bootstrap 5**, and **MySQL 8.x**, featuring a **Dual AI Provider Architecture** (**Groq + Google Gemini + deterministic NLP fallback**).

---

## 1. Architecture & Directory Layout

```text
career-shield/
├── .env                          # Local environment config (gitignored; never commit)
├── .gitignore
├── README.md
└── java-app/
    ├── pom.xml                   # Maven dependencies (Spring Boot 3.4.5, PDFBox, Apache POI, MySQL, H2)
    ├── sql/
    │   └── schema.sql            # Complete MySQL 8.x DDL (14 relational tables)
    └── src/
        ├── main/
        │   ├── java/com/careershield/
        │   │   ├── ai/           # AiClient, GroqClient, GeminiClient, DualAiOrchestrator
        │   │   ├── config/       # SecurityConfig, MaintenanceModeFilter, AiProperties, DataSeeder
        │   │   ├── controller/   # Landing, Auth, Student, Recruiter, Admin, Settings, Notification, Maintenance
        │   │   ├── entity/       # 14 JPA Entities (User, StudentProfile, Resume, ResumeFile, Job, Application, PlatformSettings, ...)
        │   │   ├── repository/   # Spring Data JPA Repositories (@EntityGraph optimized)
        │   │   └── service/      # StudentService, RecruiterService, AdminService, MatchingService, ResumeParserService, ...
        │   └── resources/
        │       ├── application.properties
        │       ├── static/       # css/careershield.css & js/app.js (Radar SVG, 5-stage hero, theme & notifications)
        │       └── templates/    # Thymeleaf views (index, login, register, settings, maintenance, student/*, recruiter/*, admin/*)
        └── test/
            ├── java/com/careershield/
            │   ├── CareerShieldApplicationTests.java
            │   ├── DualAiProviderTests.java
            │   ├── MaintenanceModeTests.java
            │   └── PortalOpenInViewIntegrationTests.java
            └── resources/
                └── application-test.properties
```

---

## 2. Core Features by Portal

### Student Portal (`/student/**`)
- **Overview Dashboard**: Resume quality KPI, verified skill count, top match percentage, application & bookmark counters, interactive 5-axis SVG skill radar, and ranked job cards.
- **Resume Analyzer & Original Archive**: Upload `.pdf` or `.docx` (up to 5 MB) validated via magic-byte inspection (`PDFBox` / `Apache POI`), analyzed via Groq/Gemini or deterministic fallback, with original binaries persisted in MySQL `resume_files` (`LONGBLOB`) for secure viewing/downloading/deletion.
- **Job Search & Applications**: Search active postings by keyword and work mode, bookmark jobs, submit applications with optional cover notes, inspect explainable compatibility scores, and track or withdraw active applications.
- **Skill Gap Radar & Learning Roadmap**: Benchmark skills against target career tracks or specific job requirements and follow curated multi-step roadmaps backed by `learning_resources`.

### Recruiter Portal (`/recruiter/**`)
- **Recruiter Dashboard & Company Profile**: Hiring KPIs, managed postings table, and editable employer/company profile.
- **Job Publishing & Editing**: Create/edit/delete job requirements with weighted `REQUIRED` (2x) and `OPTIONAL` skills (or auto-extract skills from job descriptions).
- **Applicant Pipeline & Candidate Dossier**: Filter applicants by job and status, inspect candidate academic profiles, cover notes, match breakdowns, parsed resume summaries, and securely view/download candidate PDF/DOCX files stored in `resume_files`.

### Admin Portal (`/admin/**`)
- **Platform Telemetry**: Real-time student/recruiter/company/job/application counters, marketplace skill-demand radar, pipeline breakdown, and recent application audit log.
- **Platform Availability Control (Maintenance Mode)**: Database-persisted `platform_settings` toggle with explicit confirmation before enabling; blocks authenticated Student and Recruiter portals via `MaintenanceModeFilter` while preserving uninterrupted Admin access.
- **User & Job Governance**: Filter/search users by role, suspend/activate or delete non-admin accounts, and moderate or delete job postings.

---

## 3. Prerequisites & Local Setup

1. **Java 17+** (tested on JDK 17–25)
2. **MySQL 8.x** running locally
3. **Maven Wrapper** (`.\mvnw.cmd` included under `java-app/`)

### Step 1: Configure `.env` in `career-shield/.env`

Create `career-shield/.env` locally (do not commit secrets):

```dotenv
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_DATABASE=career_shield
MYSQL_USER=root
MYSQL_PASSWORD=your_mysql_password

AI_PROVIDER=dual
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-20b
GROQ_BASE_URL=https://api.groq.com/openai/v1

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_BASE_URL=https://generativelanguage.googleapis.com/v1beta
```

### Step 2: Run Tests & Build

```powershell
cd java-app
.\mvnw.cmd test
.\mvnw.cmd package -DskipTests
```

### Step 3: Run the Application

```powershell
java -jar target\career-shield-1.0.0.jar
```

Open `http://localhost:8080`.

---

## 4. Seeded Demo Accounts

When running against an empty database, `DataSeeder` seeds demo accounts (password: `CareerShield@123`):

| Role | Email | Portal URL |
| --- | --- | --- |
| **Student** | `student@careershield.ai` | `/login/student` |
| **Recruiter** | `recruiter@apexcloud.com` | `/login/recruiter` |
| **Admin** | `admin@careershield.ai` | `/login/admin` |
