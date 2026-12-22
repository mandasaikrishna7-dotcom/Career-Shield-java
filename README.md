# Career Shield — Intelligent Career, Resume \& Placement Platform

**Career Shield** is a full-stack AI-powered career intelligence and placement management platform built with **Java 17**, **Spring Boot 3.4.5 (Spring MVC, Spring Security, Spring Data JPA / Hibernate)**, **Thymeleaf**, **Bootstrap 5**, and **MySQL 8.x**, featuring a **Dual AI Provider Architecture** (**Groq + Google Gemini + deterministic NLP fallback**).

\---

## Technology Stack

### Backend

* **Java 17** (`maven.compiler.release` 17) — Core application runtime and backend language.
* **Spring Boot 3.4.5** (`spring-boot-starter-parent`) — Application framework, auto-configuration, and embedded Tomcat server.
* **Spring Web / Spring MVC** (`spring-boot-starter-web`) — Server-rendered MVC controllers, REST notification APIs, multipart upload handling, and Jackson JSON serialization.
* **Spring Validation** (`spring-boot-starter-validation`) — Request and domain validation support.
* **Apache PDFBox 3.0.3** (`org.apache.pdfbox:pdfbox`) — Native Java text extraction and PDF signature verification for uploaded resumes.
* **Apache POI 5.3.0** (`org.apache.poi:poi-ooxml`) — Native Java DOCX parsing (`XWPFDocument` / `XWPFWordExtractor`).

### Frontend

* **Thymeleaf** (`spring-boot-starter-thymeleaf`, `thymeleaf-extras-springsecurity6`) — Server-side HTML template engine with Spring Security integration.
* **HTML5 \& CSS3** (`careershield.css`) — Responsive multi-portal layouts with Dark/Light theme switching, Space Grotesk typography, and JetBrains Mono labels.
* **Bootstrap 5.3.3 \& Bootstrap Icons 1.11.3** — Responsive grid system, navigation shell, and iconography.
* **Vanilla JavaScript** (`app.js`) — Interactive SVG skill radar charts, 5-stage isometric landing core, notification polling/read-state controls, and mobile sidebar drawer toggle.

### Database

* **MySQL 8.x** (`com.mysql:mysql-connector-j`) — Primary relational database across 14 tables (`users`, `student\_profiles`, `recruiter\_profiles`, `companies`, `resumes`, `resume\_files`, `extracted\_skills`, `jobs`, `job\_skills`, `applications`, `saved\_jobs`, `learning\_resources`, `notifications`, `platform\_settings`).
* **H2 Database** (`com.h2database:h2`, `test` scope in `MODE=MySQL`) — Isolated in-memory database used for automated integration tests.

### Authentication and Security

* **Spring Security** (`spring-boot-starter-security`) — Role-based access control (`STUDENT`, `RECRUITER`, `ADMIN`, `OAUTH\_PENDING`), CSRF protection, cookie-based HTTP sessions, session fixation protection (`changeSessionId`), and `/403` access-denied handling.
* **Google OAuth 2.0 / OpenID Connect** (`spring-boot-starter-oauth2-client`) — Verified Google identity sign-in (`openid`, `profile`, `email`) with safe first-time Student/Recruiter role onboarding (`CustomOidcUserService`).
* **BCrypt Password Hashing** (`BCryptPasswordEncoder`, strength `12`) — Password hashing for local credentials.
* **Maintenance Mode Filter** (`MaintenanceModeFilter`) — Backend `OncePerRequestFilter` enforcing database-persisted platform availability restrictions on student and recruiter routes.

### ORM and Persistence

* **Spring Data JPA** (`spring-boot-starter-data-jpa`) — Repository abstractions with `@EntityGraph` query optimization for `open-in-view=false`.
* **Hibernate ORM** — Entity-to-table mapping, custom JSON attribute converters, and MySQL `LONGBLOB` binary persistence (`ResumeFile` mapped to `resume\_files`).

### AI Integration

* **Dual AI Orchestrator** (`DualAiOrchestrator`) — Configurable multi-provider client (`dual`, `groq`, `gemini`, `rule-based`) over Java's built-in `HttpClient`.
* **Groq** (`openai/gpt-oss-20b` via OpenAI-compatible structured JSON output endpoint) — Primary LLM provider for resume analysis, job-description parsing, match explanations, and career guidance.
* **Google Gemini** (`gemini-3.5-flash-lite` via `generateContent` REST API) — Secondary / automatic fallback LLM provider.
* **Deterministic NLP \& Matching Engine** (`ResumeParserService`, `MatchingService`) — Rule-based skill extraction and weighted 5-axis match scoring fallback.

### Build and Development Tools

* **Apache Maven 3.9.9** (`mvnw` / `mvnw.cmd` Maven Wrapper 3.3.4) — Dependency management, test execution, and packaging.
* **Spring Boot Maven Plugin 3.4.5** — Executable fat-JAR packaging (`career-shield-1.0.0.jar`).
* **JUnit 5, Spring Boot Test \& Spring Security Test** (`spring-boot-starter-test`, `spring-security-test`) — Automated `MockMvc` controller, OAuth2, maintenance mode, and JPA integration tests.
* **`.env` \& `.env.example`** — Externalized configuration loaded at startup by `CareerShieldApplication`.

\---

## 1\. Architecture \& Directory Layout

```text
career-shield/
├── .env                          # Local environment config (gitignored; never commit)
├── .env.example                  # Safe environment placeholder template
├── .gitignore
├── README.md
├── frontend/                     # All UI templates, CSS, and client-side JavaScript
│   ├── static/
│   │   ├── css/careershield.css  # OpportunityX Dark/Light theme \& responsive dashboard shell
│   │   └── js/app.js             # Interactive SVG radar, 5-stage hero, notifications \& sidebar
│   └── templates/                # Thymeleaf HTML views
│       ├── index.html
│       ├── login.html
│       ├── oauth-complete.html
│       ├── register-student.html
│       ├── register-recruiter.html
│       ├── settings.html
│       ├── maintenance.html
│       ├── 403.html
│       ├── error.html
│       ├── fragments/layout.html
│       ├── admin/                # dashboard.html, users.html, jobs.html
│       ├── recruiter/            # dashboard.html, job-form.html, applicants.html, applicant-detail.html
│       └── student/              # dashboard.html, resume.html, jobs.html, skill-gap.html, roadmap.html, saved-jobs.html, applications.html
└── backend/                      # Spring Boot 3.4.5 Maven backend \& database layer
    ├── pom.xml                   # Maven dependencies + frontend resource packaging
    ├── mvnw / mvnw.cmd           # Maven Wrapper 3.3.4 (Apache Maven 3.9.9)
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
        │   │   ├── security/     # CareerShieldOidcUser, PendingOAuthUser
        │   │   └── service/      # StudentService, RecruiterService, AdminService, MatchingService, ResumeParserService, CustomOidcUserService, ...
        │   └── resources/
        │       └── application.properties
        └── test/
            ├── java/com/careershield/
            │   ├── CareerShieldApplicationTests.java
            │   ├── DualAiProviderTests.java
            │   ├── GoogleOAuthIntegrationTests.java
            │   ├── MaintenanceModeTests.java
            │   ├── PortalOpenInViewIntegrationTests.java
            │   └── ResumeStorageAndPortalAuditTests.java
            └── resources/
                └── application-test.properties
```

\---

## 2\. Core Features by Portal

### Student Portal (`/student/\*\*`)

* **Overview Dashboard**: Resume quality KPI, verified skill count, top match percentage, application \& bookmark counters, interactive 5-axis SVG skill radar, and ranked job cards.
* **Resume Analyzer \& Original Archive**: Upload `.pdf` or `.docx` (up to 5 MB) validated via magic-byte inspection (`PDFBox` / `Apache POI`), analyzed via Groq/Gemini or deterministic fallback, with original binaries persisted in MySQL `resume\_files` (`LONGBLOB`) for secure viewing/downloading/deletion.
* **Job Search \& Applications**: Search active postings by keyword and work mode, bookmark jobs, submit applications with optional cover notes, inspect explainable compatibility scores, and track or withdraw active applications.
* **Skill Gap Radar \& Learning Roadmap**: Benchmark skills against target career tracks or specific job requirements and follow curated multi-step roadmaps backed by `learning\_resources`.

### Recruiter Portal (`/recruiter/\*\*`)

* **Recruiter Dashboard \& Company Profile**: Hiring KPIs, managed postings table, and editable employer/company profile.
* **Job Publishing \& Editing**: Create/edit/delete job requirements with weighted `REQUIRED` (2x) and `OPTIONAL` skills (or auto-extract skills from job descriptions).
* **Applicant Pipeline \& Candidate Dossier**: Filter applicants by job and status, inspect candidate academic profiles, cover notes, match breakdowns, parsed resume summaries, and securely view/download candidate PDF/DOCX files stored in `resume\_files`.

### Admin Portal (`/admin/\*\*`)

* **Platform Telemetry**: Real-time student/recruiter/company/job/application counters, marketplace skill-demand radar, pipeline breakdown, and recent application audit log.
* **Platform Availability Control (Maintenance Mode)**: Database-persisted `platform\_settings` toggle with explicit confirmation before enabling; blocks authenticated Student and Recruiter portals via `MaintenanceModeFilter` while preserving uninterrupted Admin access.
* **User \& Job Governance**: Filter/search users by role, suspend/activate or delete non-admin accounts, and moderate or delete job postings.

\---

## 3\. Prerequisites \& Local Setup

1. **Java 17+** (tested on JDK 17–25)
2. **MySQL 8.x** running locally
3. **Maven Wrapper** (`.\\mvnw.cmd` included under `backend/`)

### Step 1: Configure `.env` in `career-shield/.env`

Create `career-shield/.env` locally (do not commit secrets):

```dotenv
MYSQL\_HOST=localhost
MYSQL\_PORT=3306
MYSQL\_DATABASE=career\_shield
MYSQL\_USER=root
MYSQL\_PASSWORD=your\_mysql\_password

AI\_PROVIDER=dual
GROQ\_API\_KEY=your\_groq\_api\_key
GROQ\_MODEL=openai/gpt-oss-20b
GROQ\_BASE\_URL=https://api.groq.com/openai/v1

GEMINI\_API\_KEY=your\_gemini\_api\_key
GEMINI\_MODEL=gemini-3.5-flash-lite
GEMINI\_BASE\_URL=https://generativelanguage.googleapis.com/v1beta
```

### Step 2: Run Tests \& Build

```powershell
cd backend
.\\mvnw.cmd test
.\\mvnw.cmd package -DskipTests
```

### Step 3: Run the Application

```powershell
java -jar target\\career-shield-1.0.0.jar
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







\## Career Shield – Project Flowchart



```mermaid

flowchart TD

&#x20;   A(\[Start]) --> B\[Login / Register]

&#x20;   B --> C{User Role}



&#x20;   C -->|Student| D\[Student Dashboard]

&#x20;   C -->|Recruiter| E\[Recruiter Dashboard]

&#x20;   C -->|Admin| F\[Admin Dashboard]



&#x20;   D --> D1\[Upload Resume]

&#x20;   D1 --> D2\[AI Resume Analysis]

&#x20;   D2 --> D3\[Skill Gap Identification]

&#x20;   D3 --> D4\[Job Recommendations]

&#x20;   D4 --> D5\[Apply for Jobs]

&#x20;   D5 --> D6\[Track Application Status]



&#x20;   E --> E1\[Manage Company Profile]

&#x20;   E1 --> E2\[Post Jobs]

&#x20;   E2 --> E3\[View Applicants]

&#x20;   E3 --> E4\[Rank Candidates]

&#x20;   E4 --> E5\[Update Application Status]



&#x20;   F --> F1\[Manage Users]

&#x20;   F1 --> F2\[Manage Jobs]

&#x20;   F2 --> F3\[Monitor Analytics]

&#x20;   F3 --> F4\[Maintenance Mode]



&#x20;   D6 --> G(\[Logout])

&#x20;   E5 --> G

&#x20;   F4 --> G



&#x20;   style A fill:#16a34a,color:#fff

&#x20;   style G fill:#16a34a,color:#fff

&#x20;   style D fill:#2563eb,color:#fff

&#x20;   style E fill:#7c3aed,color:#fff

&#x20;   style F fill:#dc2626,color:#fff

```

