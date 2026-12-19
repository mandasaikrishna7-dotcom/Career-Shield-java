from typing import Any

SKILL_ROADMAP_DEFAULTS: dict[str, dict[str, Any]] = {
    "Node.js": {
        "difficulty": "BEGINNER",
        "importance": "HIGH",
        "topics": ["Event Loop & Async I/O", "Modules & npm", "HTTP Servers", "Streams"],
        "url": "https://nodejs.org/en/learn/getting-started/introduction-to-nodejs",
        "estimatedHours": 8,
    },
    "Express.js": {
        "difficulty": "INTERMEDIATE",
        "importance": "HIGH",
        "topics": ["REST Routing", "Middleware", "Error Handling", "Input Validation"],
        "url": "https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Server-side/Express_Nodejs",
        "estimatedHours": 10,
    },
    "PostgreSQL": {
        "difficulty": "BEGINNER",
        "importance": "HIGH",
        "topics": ["Relational Modeling", "Joins & Aggregations", "Indexing", "Transactions"],
        "url": "https://www.postgresql.org/docs/current/tutorial.html",
        "estimatedHours": 12,
    },
    "REST APIs": {
        "difficulty": "INTERMEDIATE",
        "importance": "HIGH",
        "topics": ["HTTP Methods & Status Codes", "Auth & JWT", "Pagination", "OpenAPI"],
        "url": "https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design",
        "estimatedHours": 6,
    },
    "Docker": {
        "difficulty": "INTERMEDIATE",
        "importance": "MEDIUM",
        "topics": ["Dockerfiles", "Images & Containers", "Docker Compose", "Networking"],
        "url": "https://docs.docker.com/get-started/",
        "estimatedHours": 7,
    },
    "FastAPI": {
        "difficulty": "BEGINNER",
        "importance": "HIGH",
        "topics": ["Path & Query Params", "Pydantic Models", "Async Dependencies", "Testing"],
        "url": "https://fastapi.tiangolo.com/tutorial/",
        "estimatedHours": 8,
    },
    "Testing": {
        "difficulty": "INTERMEDIATE",
        "importance": "MEDIUM",
        "topics": ["Unit Assertions", "Mocking", "API Integration Tests", "E2E Workflows"],
        "url": "https://vitest.dev/guide/",
        "estimatedHours": 6,
    },
    "Kubernetes": {
        "difficulty": "ADVANCED",
        "importance": "MEDIUM",
        "topics": ["Pods & Deployments", "Services", "ConfigMaps & Secrets", "Autoscaling"],
        "url": "https://kubernetes.io/docs/tutorials/kubernetes-basics/",
        "estimatedHours": 14,
    },
    "AWS": {
        "difficulty": "INTERMEDIATE",
        "importance": "HIGH",
        "topics": ["IAM", "EC2 & ECS", "RDS PostgreSQL", "S3"],
        "url": "https://aws.amazon.com/training/",
        "estimatedHours": 12,
    },
}

EDU_RANK = {
    "high school": 1,
    "associate": 2,
    "bachelor": 3,
    "b.s": 3,
    "b.tech": 3,
    "b.e": 3,
    "master": 4,
    "m.s": 4,
    "m.tech": 4,
    "phd": 5,
}


def _education_rank(text: str | None) -> int:
    if not text:
        return 0
    lower = text.lower()
    for key, rank in EDU_RANK.items():
        if key in lower:
            return rank
    return 2


def compute_job_match(student: dict[str, Any], job: dict[str, Any]) -> dict[str, Any]:
    """
    Explainable, deterministic compatibility score (0-100):
    - Technical skills (50 pts; required skills weighted 2x optional skills)
    - Soft skills (12 pts)
    - Education alignment (13 pts)
    - Work experience (12 pts)
    - Projects & certifications (13 pts)
    """
    student_tech = {s.strip().lower(): s.strip() for s in student.get("technicalSkills", []) if s.strip()}
    student_soft = {s.strip().lower(): s.strip() for s in student.get("softSkills", []) if s.strip()}
    student_all = {**student_tech, **student_soft}

    job_skills = job.get("skills", [])
    tech_jobs = [s for s in job_skills if s.get("category", "TECHNICAL") != "SOFT"]
    soft_jobs = [s for s in job_skills if s.get("category") == "SOFT"]

    matched_skills: list[str] = []
    missing_skills: list[str] = []

    # Technical weighted score (max 50)
    if tech_jobs:
        total_weight = 0.0
        earned_weight = 0.0
        for js in tech_jobs:
            name = js["skillName"].strip()
            weight = 2.0 if js.get("requirementType", "REQUIRED") == "REQUIRED" else 1.0
            total_weight += weight
            if name.lower() in student_all:
                earned_weight += weight
                matched_skills.append(name)
            else:
                missing_skills.append(name)
        tech_score = round((earned_weight / total_weight) * 50, 2) if total_weight > 0 else 50.0
    else:
        tech_score = 40.0

    # Soft skills score (max 12)
    if soft_jobs:
        soft_hits = 0
        for js in soft_jobs:
            name = js["skillName"].strip()
            if name.lower() in student_all:
                soft_hits += 1
                matched_skills.append(name)
            else:
                missing_skills.append(name)
        soft_score = round((soft_hits / len(soft_jobs)) * 12, 2)
    else:
        soft_score = 10.0 if student_soft else 6.0

    # Education alignment (max 13)
    student_edu = _education_rank(student.get("degree"))
    required_edu = _education_rank(job.get("minEducation"))
    if required_edu == 0 or student_edu >= required_edu:
        edu_score = 13.0
    elif student_edu == required_edu - 1:
        edu_score = 9.0
    elif student_edu > 0:
        edu_score = 6.0
    else:
        edu_score = 4.0

    # Work experience (max 12)
    exp_items = student.get("workExperience") or []
    exp_count = len(exp_items) if isinstance(exp_items, list) else 0
    min_exp = float(job.get("minExperienceYrs", 0) or 0)
    if min_exp <= 0:
        exp_score = 12.0 if exp_count > 0 else 8.0
    else:
        exp_score = min(12.0, round((exp_count / max(1.0, min_exp)) * 12, 2))

    # Projects & certifications (max 13)
    projects = student.get("projects") or []
    certs = student.get("certifications") or []
    proj_count = len(projects) if isinstance(projects, list) else 0
    cert_count = len(certs) if isinstance(certs, list) else 0
    proj_cert_score = min(13.0, proj_count * 4.5 + cert_count * 3.0)
    if proj_cert_score == 0:
        proj_cert_score = 2.0

    total_score = int(round(max(0, min(100, tech_score + soft_score + edu_score + exp_score + proj_cert_score))))

    total_req = len(job_skills)
    explanation_parts = [
        f"Matched {len(matched_skills)} of {total_req} job skills",
        f"technical alignment {round(tech_score)}/50",
        f"education {round(edu_score)}/13",
        f"projects & certs {round(proj_cert_score)}/13",
    ]
    if missing_skills:
        explanation_parts.append(f"key gaps: {', '.join(missing_skills[:3])}")
    else:
        explanation_parts.append("all listed skills satisfied")

    return {
        "jobId": job.get("id"),
        "matchScore": total_score,
        "matchedSkills": matched_skills,
        "missingSkills": missing_skills,
        "breakdown": {
            "technical": round(tech_score, 1),
            "softSkills": round(soft_score, 1),
            "education": round(edu_score, 1),
            "experience": round(exp_score, 1),
            "projectsAndCertifications": round(proj_cert_score, 1),
        },
        "explanation": "; ".join(explanation_parts).capitalize() + ".",
    }


def compute_skill_gap(
    existing_skills: list[str],
    required_skills: list[dict[str, Any]],
    target_title: str,
) -> dict[str, Any]:
    existing_lower = {s.strip().lower() for s in existing_skills if s.strip()}
    available: list[str] = []
    missing_items: list[dict[str, Any]] = []

    for req in required_skills:
        name = req["skillName"].strip()
        req_type = req.get("requirementType", "REQUIRED")
        priority = req.get("priority", "HIGH" if req_type == "REQUIRED" else "MEDIUM")
        if name.lower() in existing_lower:
            available.append(name)
        else:
            meta = SKILL_ROADMAP_DEFAULTS.get(name, {
                "difficulty": "INTERMEDIATE",
                "importance": priority,
                "topics": [f"{name} Core Concepts", f"{name} Hands-On Project", f"{name} Best Practices"],
                "url": f"https://developer.mozilla.org/en-US/search?q={name.replace(' ', '+')}",
                "estimatedHours": 8,
            })
            missing_items.append({
                "skillName": name,
                "requirementType": req_type,
                "priority": priority,
                "difficulty": meta["difficulty"],
                "importance": meta["importance"],
                "topics": meta["topics"],
                "url": meta["url"],
                "estimatedHours": meta["estimatedHours"],
            })

    total = len(required_skills)
    completion_pct = round((len(available) / total) * 100) if total > 0 else 100

    # Suggested learning sequence: BEGINNER -> INTERMEDIATE -> ADVANCED, HIGH -> MEDIUM -> LOW
    diff_order = {"BEGINNER": 1, "INTERMEDIATE": 2, "ADVANCED": 3}
    prio_order = {"HIGH": 1, "MEDIUM": 2, "LOW": 3}
    ordered_roadmap = sorted(
        missing_items,
        key=lambda item: (diff_order.get(item["difficulty"], 2), prio_order.get(item["priority"], 2)),
    )
    for idx, step in enumerate(ordered_roadmap, start=1):
        step["sequenceOrder"] = idx

    return {
        "targetTitle": target_title,
        "availableSkills": available,
        "missingSkills": [m["skillName"] for m in missing_items],
        "completionPercentage": completion_pct,
        "roadmap": ordered_roadmap,
    }
