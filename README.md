# Career Shield â€” Intelligent Career, Resume \& Placement Platform

**Career Shield** is a full-stack AI-powered career intelligence and placement management platform built with **Java 17**, **Spring Boot 3.4.5 (Spring MVC, Spring Security, Spring Data JPA / Hibernate)**, **Thymeleaf**, **Bootstrap 5**, and **MySQL 8.x**, featuring a **Dual AI Provider Architecture** (**Groq + Google Gemini + deterministic NLP fallback**).

\---

## Technology Stack

### Backend

* **Java 17** (`maven.compiler.release` 17) â€” Core application runtime and backend language.
* **Spring Boot 3.4.5** (`spring-boot-starter-parent`) â€” Application framework, auto-configuration, and embedded Tomcat server.
* **Spring Web / Spring MVC** (`spring-boot-starter-web`) â€” Server-rendered MVC controllers, REST notification APIs, multipart upload handling, and Jackson JSON serialization.
* **Spring Validation** (`spring-boot-starter-validation`) â€” Request and domain validation support.
* **Apache PDFBox 3.0.3** (`org.apache.pdfbox:pdfbox`) â€” Native Java text extraction and PDF signature verification for uploaded resumes.
* **Apache POI 5.3.0** (`org.apache.poi:poi-ooxml`) â€” Native Java DOCX parsing (`XWPFDocument` / `XWPFWordExtractor`).

### Frontend

* **Thymeleaf** (`spring-boot-starter-thymeleaf`, `thymeleaf-extras-springsecurity6`) â€” Server-side HTML template engine with Spring Security integration.
* **HTML5 \& CSS3** (`careershield.css`) â€” Responsive multi-portal layouts with Dark/Light theme switching, Space Grotesk typography, and JetBrains Mono labels.
* **Bootstrap 5.3.3 \& Bootstrap Icons 1.11.3** â€” Responsive grid system, navigation shell, and iconography.
* **Vanilla JavaScript** (`app.js`) â€” Interactive SVG skill radar charts, 5-stage isometric landing core, notification polling/read-state controls, and mobile sidebar drawer toggle.

### Database

* **MySQL 8.x** (`com.mysql:mysql-connector-j`) â€” Primary relational database across 14 tables (`users`, `student\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_profiles`, `recruiter\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_profiles`, `companies`, `resumes`, `resume\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_files`, `extracted\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_skills`, `jobs`, `job\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_skills`, `applications`, `saved\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_jobs`, `learning\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_resources`, `notifications`, `platform\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_settings`).
* **H2 Database** (`com.h2database:h2`, `test` scope in `MODE=MySQL`) â€” Isolated in-memory database used for automated integration tests.

### Authentication and Security

* **Spring Security** (`spring-boot-starter-security`) â€” Role-based access control (`STUDENT`, `RECRUITER`, `ADMIN`, `OAUTH\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_PENDING`), CSRF protection, cookie-based HTTP sessions, session fixation protection (`changeSessionId`), and `/403` access-denied handling.
* **Google OAuth 2.0 / OpenID Connect** (`spring-boot-starter-oauth2-client`) â€” Verified Google identity sign-in (`openid`, `profile`, `email`) with safe first-time Student/Recruiter role onboarding (`CustomOidcUserService`).
* **BCrypt Password Hashing** (`BCryptPasswordEncoder`, strength `12`) â€” Password hashing for local credentials.
* **Maintenance Mode Filter** (`MaintenanceModeFilter`) â€” Backend `OncePerRequestFilter` enforcing database-persisted platform availability restrictions on student and recruiter routes.

### ORM and Persistence

* **Spring Data JPA** (`spring-boot-starter-data-jpa`) â€” Repository abstractions with `@EntityGraph` query optimization for `open-in-view=false`.
* **Hibernate ORM** â€” Entity-to-table mapping, custom JSON attribute converters, and MySQL `LONGBLOB` binary persistence (`ResumeFile` mapped to `resume\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_files`).

### AI Integration

* **Dual AI Orchestrator** (`DualAiOrchestrator`) â€” Configurable multi-provider client (`dual`, `groq`, `gemini`, `rule-based`) over Java's built-in `HttpClient`.
* **Groq** (`openai/gpt-oss-20b` via OpenAI-compatible structured JSON output endpoint) â€” Primary LLM provider for resume analysis, job-description parsing, match explanations, and career guidance.
* **Google Gemini** (`gemini-3.5-flash-lite` via `generateContent` REST API) â€” Secondary / automatic fallback LLM provider.
* **Deterministic NLP \& Matching Engine** (`ResumeParserService`, `MatchingService`) â€” Rule-based skill extraction and weighted 5-axis match scoring fallback.

### Build and Development Tools

* **Apache Maven 3.9.9** (`mvnw` / `mvnw.cmd` Maven Wrapper 3.3.4) â€” Dependency management, test execution, and packaging.
* **Spring Boot Maven Plugin 3.4.5** â€” Executable fat-JAR packaging (`career-shield-1.0.0.jar`).
* **JUnit 5, Spring Boot Test \& Spring Security Test** (`spring-boot-starter-test`, `spring-security-test`) â€” Automated `MockMvc` controller, OAuth2, maintenance mode, and JPA integration tests.
* **`.env` \& `.env.example`** â€” Externalized configuration loaded at startup by `CareerShieldApplication`.

\---

## 1\. Architecture \& Directory Layout

```text
career-shield/
â”œâ”€â”€ .env                          # Local environment config (gitignored; never commit)
â”œâ”€â”€ .env.example                  # Safe environment placeholder template
â”œâ”€â”€ .gitignore
â”œâ”€â”€ README.md
â”œâ”€â”€ frontend/                     # All UI templates, CSS, and client-side JavaScript
â”‚   â”œâ”€â”€ static/
â”‚   â”‚   â”œâ”€â”€ css/careershield.css  # OpportunityX Dark/Light theme \\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\& responsive dashboard shell
â”‚   â”‚   â””â”€â”€ js/app.js             # Interactive SVG radar, 5-stage hero, notifications \\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\& sidebar
â”‚   â””â”€â”€ templates/                # Thymeleaf HTML views
â”‚       â”œâ”€â”€ index.html
â”‚       â”œâ”€â”€ login.html
â”‚       â”œâ”€â”€ oauth-complete.html
â”‚       â”œâ”€â”€ register-student.html
â”‚       â”œâ”€â”€ register-recruiter.html
â”‚       â”œâ”€â”€ settings.html
â”‚       â”œâ”€â”€ maintenance.html
â”‚       â”œâ”€â”€ 403.html
â”‚       â”œâ”€â”€ error.html
â”‚       â”œâ”€â”€ fragments/layout.html
â”‚       â”œâ”€â”€ admin/                # dashboard.html, users.html, jobs.html
â”‚       â”œâ”€â”€ recruiter/            # dashboard.html, job-form.html, applicants.html, applicant-detail.html
â”‚       â””â”€â”€ student/              # dashboard.html, resume.html, jobs.html, skill-gap.html, roadmap.html, saved-jobs.html, applications.html
â””â”€â”€ backend/                      # Spring Boot 3.4.5 Maven backend \\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\& database layer
    â”œâ”€â”€ pom.xml                   # Maven dependencies + frontend resource packaging
    â”œâ”€â”€ mvnw / mvnw.cmd           # Maven Wrapper 3.3.4 (Apache Maven 3.9.9)
    â”œâ”€â”€ sql/
    â”‚   â””â”€â”€ schema.sql            # Complete MySQL 8.x DDL (14 relational tables)
    â””â”€â”€ src/
        â”œâ”€â”€ main/
        â”‚   â”œâ”€â”€ java/com/careershield/
        â”‚   â”‚   â”œâ”€â”€ ai/           # AiClient, GroqClient, GeminiClient, DualAiOrchestrator
        â”‚   â”‚   â”œâ”€â”€ config/       # SecurityConfig, MaintenanceModeFilter, AiProperties, DataSeeder
        â”‚   â”‚   â”œâ”€â”€ controller/   # Landing, Auth, Student, Recruiter, Admin, Settings, Notification, Maintenance
        â”‚   â”‚   â”œâ”€â”€ entity/       # 14 JPA Entities (User, StudentProfile, Resume, ResumeFile, Job, Application, PlatformSettings, ...)
        â”‚   â”‚   â”œâ”€â”€ repository/   # Spring Data JPA Repositories (@EntityGraph optimized)
        â”‚   â”‚   â”œâ”€â”€ security/     # CareerShieldOidcUser, PendingOAuthUser
        â”‚   â”‚   â””â”€â”€ service/      # StudentService, RecruiterService, AdminService, MatchingService, ResumeParserService, CustomOidcUserService, ...
        â”‚   â””â”€â”€ resources/
        â”‚       â””â”€â”€ application.properties
        â””â”€â”€ test/
            â”œâ”€â”€ java/com/careershield/
            â”‚   â”œâ”€â”€ CareerShieldApplicationTests.java
            â”‚   â”œâ”€â”€ DualAiProviderTests.java
            â”‚   â”œâ”€â”€ GoogleOAuthIntegrationTests.java
            â”‚   â”œâ”€â”€ MaintenanceModeTests.java
            â”‚   â”œâ”€â”€ PortalOpenInViewIntegrationTests.java
            â”‚   â””â”€â”€ ResumeStorageAndPortalAuditTests.java
            â””â”€â”€ resources/
                â””â”€â”€ application-test.properties
```

\---

## 2\. Core Features by Portal

### Student Portal (`/student/\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\*\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\*`)

* **Overview Dashboard**: Resume quality KPI, verified skill count, top match percentage, application \& bookmark counters, interactive 5-axis SVG skill radar, and ranked job cards.
* **Resume Analyzer \& Original Archive**: Upload `.pdf` or `.docx` (up to 5 MB) validated via magic-byte inspection (`PDFBox` / `Apache POI`), analyzed via Groq/Gemini or deterministic fallback, with original binaries persisted in MySQL `resume\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_files` (`LONGBLOB`) for secure viewing/downloading/deletion.
* **Job Search \& Applications**: Search active postings by keyword and work mode, bookmark jobs, submit applications with optional cover notes, inspect explainable compatibility scores, and track or withdraw active applications.
* **Skill Gap Radar \& Learning Roadmap**: Benchmark skills against target career tracks or specific job requirements and follow curated multi-step roadmaps backed by `learning\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_resources`.

### Recruiter Portal (`/recruiter/\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\*\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\*`)

* **Recruiter Dashboard \& Company Profile**: Hiring KPIs, managed postings table, and editable employer/company profile.
* **Job Publishing \& Editing**: Create/edit/delete job requirements with weighted `REQUIRED` (2x) and `OPTIONAL` skills (or auto-extract skills from job descriptions).
* **Applicant Pipeline \& Candidate Dossier**: Filter applicants by job and status, inspect candidate academic profiles, cover notes, match breakdowns, parsed resume summaries, and securely view/download candidate PDF/DOCX files stored in `resume\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_files`.

### Admin Portal (`/admin/\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\*\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\*`)

* **Platform Telemetry**: Real-time student/recruiter/company/job/application counters, marketplace skill-demand radar, pipeline breakdown, and recent application audit log.
* **Platform Availability Control (Maintenance Mode)**: Database-persisted `platform\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_settings` toggle with explicit confirmation before enabling; blocks authenticated Student and Recruiter portals via `MaintenanceModeFilter` while preserving uninterrupted Admin access.
* **User \& Job Governance**: Filter/search users by role, suspend/activate or delete non-admin accounts, and moderate or delete job postings.

\---

## 3\. Prerequisites \& Local Setup

1. **Java 17+** (tested on JDK 17â€“25)
2. **MySQL 8.x** running locally
3. **Maven Wrapper** (`.\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\mvnw.cmd` included under `backend/`)

### Step 1: Configure `.env` in `career-shield/.env`

Create `career-shield/.env` locally (do not commit secrets):

```dotenv
MYSQL\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_HOST=localhost
MYSQL\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_PORT=3306
MYSQL\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_DATABASE=career\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_shield
MYSQL\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_USER=root
MYSQL\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_PASSWORD=your\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_mysql\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_password

AI\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_PROVIDER=dual
GROQ\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_API\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_KEY=your\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_groq\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_api\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_key
GROQ\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_MODEL=openai/gpt-oss-20b
GROQ\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_BASE\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_URL=https://api.groq.com/openai/v1

GEMINI\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_API\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_KEY=your\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_gemini\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_api\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_key
GEMINI\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_MODEL=gemini-3.5-flash-lite
GEMINI\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_BASE\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\_URL=https://generativelanguage.googleapis.com/v1beta
```

### Step 2: Run Tests \& Build

```powershell
cd backend
.\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\mvnw.cmd test
.\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\mvnw.cmd package -DskipTests
```

### Step 3: Run the Application

```powershell
java -jar target\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\career-shield-1.0.0.jar
```

Open `http://localhost:8080`.

\---

## 4\. Seeded Demo Accounts

When running against an empty database, `DataSeeder` seeds demo accounts (password: `CareerShield@123`):

|Role|Email|Portal URL|
|-|-|-|
|**Student**|`student@careershield.ai`|`/login/student`|
|**Recruiter**|`recruiter@apexcloud.com`|`/login/recruiter`|
|**Admin**|`admin@careershield.ai`|`/login/admin`|







## Career Shield - Project Flowchart



\## Project Workflow



```mermaid

flowchart TD

  A[Start] --> B[Login or Register]
   B --> C{Select Role}



   C --> D[Student]

   C --> E[Recruiter]

   C --> F[Admin]



   %% Student Flow

   D --> D1[Upload Resume]

   D1 --> D2[AI Resume Analysis]

   D2 --> D3[Identify Skill Gaps]

   D3 --> D4[Get Job Recommendations]

  D4 --> D5[Apply and Track Applications]



   %% Recruiter Flow

   E --> E1[Create Company Profile]

   E1 --> E2[Post Jobs]

   E2 --> E3[Review and Rank Applicants]

   E3 --> E4[Update Application Status]



   %% Admin Flow

   F --> F1[Manage Users and Jobs]

   F1 --> F2[Monitor Platform]

   F2 --> F3[Manage Maintenance Mode]



  %% End Flow

  D5 --> G[Logout]

   E4 --> G

   F3 --> G

   G --> H[End]

