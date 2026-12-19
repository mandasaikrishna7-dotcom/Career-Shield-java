# Career Shield — Java 17 & Spring Boot 3 Migration Scaffold

This directory contains the isolated **Java 17 + Spring Boot 3.4.3** migration scaffold created in **Phase 2B** on branch `migration/java17-springboot`. The existing Next.js + FastAPI application in the repository root remains untouched.

## Tech Stack (Approved)
- **Java:** 17 LTS (Eclipse Temurin, installed alongside JDK 25 without altering global `JAVA_HOME` or `PATH`)
- **Framework:** Spring Boot `3.4.3` (Spring MVC, Thymeleaf, Spring Security, Spring Data JPA, Hibernate, Bean Validation)
- **Build Tool:** Maven Wrapper (`mvnw` / `mvnw.cmd`)
- **Database Driver:** MySQL Connector/J (MySQL 8.x target)
- **Document Parsing:** Apache PDFBox `3.0.4`, Apache POI OOXML `5.4.0`
- **Frontend:** Thymeleaf, HTML5, CSS3, Bootstrap `5.3.3`, Vanilla JavaScript

## Selecting JDK 17 for This Project
Global `JAVA_HOME` and `PATH` are intentionally left unchanged so JDK 25 remains undisturbed. Select JDK 17 explicitly in PowerShell when working in `java-app`:

```powershell
$env:JAVA_HOME = "C:\Users\K.ANURAG REDDY\AppData\Local\Programs\Eclipse Adoptium\jdk-17.0.21.1+2"
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
java -version
```

## Build, Test, and Run (Phase 2B Scaffold)
From `java-app`:

```powershell
# Compile and run unit tests
.\mvnw.cmd test

# Boot the Phase 2B scaffold without requiring the career_shield MySQL schema yet
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=scaffold"
```

Verify locally:
- Landing page: `http://localhost:8080/`
- Health endpoint: `http://localhost:8080/api/health`

## Documentation
- Authentication architecture: [AUTHENTICATION_ARCHITECTURE.md](docs/AUTHENTICATION_ARCHITECTURE.md)
- Environment template: [.env.example](.env.example)
