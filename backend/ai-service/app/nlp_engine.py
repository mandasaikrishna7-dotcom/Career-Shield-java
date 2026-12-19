import io
import logging
import re
from typing import Any

from docx import Document
from pypdf import PdfReader

from app.openai_client import OpenAIClientError, chat_completion_json, get_ai_config

logger = logging.getLogger("career_shield.ai")

# Canonical skill taxonomy with regex aliases -> canonical name
TECHNICAL_SKILLS: dict[str, list[str]] = {
    "HTML": [r"\bhtml5?\b"],
    "CSS": [r"\bcss3?\b", r"\bsass\b", r"\bscss\b"],
    "JavaScript": [r"\bjavascript\b", r"\bjs\b", r"\becmascript\b"],
    "TypeScript": [r"\btypescript\b", r"\bts\b"],
    "React": [r"\breact(?:\.js|js)?\b"],
    "Next.js": [r"\bnext(?:\.js|js)\b"],
    "Tailwind CSS": [r"\btailwind(?:\s*css)?\b"],
    "Node.js": [r"\bnode(?:\.js|js)\b"],
    "Express.js": [r"\bexpress(?:\.js|js)?\b"],
    "Python": [r"\bpython\b"],
    "FastAPI": [r"\bfastapi\b"],
    "Django": [r"\bdjango\b"],
    "Flask": [r"\bflask\b"],
    "Java": [r"\bjava\b"],
    "Spring Boot": [r"\bspring\s*boot\b"],
    "C++": [r"\bc\+\+\b"],
    "Go": [r"\bgolang\b"],
    "SQL": [r"\bsql\b"],
    "PostgreSQL": [r"\bpostgres(?:ql)?\b"],
    "MySQL": [r"\bmysql\b"],
    "MongoDB": [r"\bmongodb\b", r"\bmongo\b"],
    "Redis": [r"\bredis\b"],
    "Prisma": [r"\bprisma\b"],
    "REST APIs": [r"\brest(?:ful)?\s*apis?\b"],
    "GraphQL": [r"\bgraphql\b"],
    "Docker": [r"\bdocker\b"],
    "Kubernetes": [r"\bkubernetes\b", r"\bk8s\b"],
    "AWS": [r"\baws\b", r"\bamazon web services\b"],
    "GCP": [r"\bgcp\b", r"\bgoogle cloud\b"],
    "Azure": [r"\bazure\b"],
    "Git": [r"\bgit\b", r"\bgithub\b", r"\bgitlab\b"],
    "CI/CD": [r"\bci/?cd\b", r"\bgithub actions\b"],
    "Linux": [r"\blinux\b", r"\bubuntu\b"],
    "Machine Learning": [r"\bmachine learning\b", r"\bml\b"],
    "NLP": [r"\bnlp\b", r"\bnatural language processing\b"],
    "TensorFlow": [r"\btensorflow\b"],
    "PyTorch": [r"\bpytorch\b"],
    "Scikit-Learn": [r"\bscikit-?learn\b", r"\bsklearn\b"],
    "Pandas": [r"\bpandas\b"],
    "NumPy": [r"\bnumpy\b"],
    "Testing": [r"\bjest\b", r"\bvitest\b", r"\bpytest\b", r"\bplaywright\b", r"\bcypress\b", r"\bunit testing\b"],
    "System Design": [r"\bsystem design\b", r"\bmicroservices\b"],
}

SOFT_SKILLS: dict[str, list[str]] = {
    "Communication": [r"\bcommunication\b", r"\bcommunicate\b", r"\bpresented\b", r"\bpresentation\b"],
    "Team Collaboration": [r"\bcollaboration\b", r"\bcollaborated\b", r"\bteamwork\b", r"\bcross-functional\b"],
    "Problem Solving": [r"\bproblem[- ]solving\b", r"\btroubleshoot(?:ing)?\b", r"\bdebugging\b"],
    "Leadership": [r"\bleadership\b", r"\bled\b", r"\bmentored\b", r"\bpresident\b"],
    "Agile": [r"\bagile\b", r"\bscrum\b", r"\bsprint\b"],
    "Time Management": [r"\btime management\b", r"\bdeadline\b"],
    "Analytical Thinking": [r"\banalytical\b", r"\banalysis\b"],
}

INDUSTRY_BENCHMARKS: dict[str, list[str]] = {
    "Full Stack Developer": [
        "HTML", "CSS", "JavaScript", "TypeScript", "React", "Next.js",
        "Node.js", "Express.js", "PostgreSQL", "REST APIs", "Git", "Docker", "Testing"
    ],
    "Frontend Engineer": [
        "HTML", "CSS", "JavaScript", "TypeScript", "React", "Next.js",
        "Tailwind CSS", "REST APIs", "Git", "Testing"
    ],
    "Backend Engineer": [
        "Python", "Node.js", "PostgreSQL", "SQL", "REST APIs", "Docker",
        "Redis", "Testing", "Git", "System Design"
    ],
    "AI / Machine Learning Engineer": [
        "Python", "SQL", "PostgreSQL", "FastAPI", "Machine Learning",
        "Scikit-Learn", "Pandas", "PyTorch", "NLP", "Docker", "Git"
    ],
    "Default": [
        "Python", "JavaScript", "TypeScript", "React", "Node.js",
        "PostgreSQL", "REST APIs", "Git", "Docker", "Testing"
    ],
}

CERT_PATTERNS = [
    r"aws\s+certified[^\n,;]*",
    r"google\s+(?:cloud|data|ux|project)[^\n,;]*",
    r"microsoft\s+certified[^\n,;]*",
    r"meta\s+(?:front-?end|back-?end)[^\n,;]*",
    r"deeplearning\.ai[^\n,;]*",
    r"oracle\s+certified[^\n,;]*",
    r"comptia\s+[a-z0-9+]+",
    r"certified\s+kubernetes[^\n,;]*",
]


def extract_text_from_bytes(file_bytes: bytes, filename: str) -> str:
    """Extract plain text from an uploaded PDF or DOCX file without fabricating content."""
    lower = filename.lower()
    if lower.endswith(".pdf"):
        reader = PdfReader(io.BytesIO(file_bytes))
        pages = [page.extract_text() or "" for page in reader.pages]
        return "\n".join(pages).strip()
    if lower.endswith(".docx"):
        doc = Document(io.BytesIO(file_bytes))
        parts: list[str] = [p.text for p in doc.paragraphs if p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_text:
                    parts.append(row_text)
        return "\n".join(parts).strip()
    raise ValueError("Unsupported file format. Only PDF and DOCX are supported.")


def _extract_section_lines(text: str, headers: tuple[str, ...]) -> list[str]:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    stop_headers = (
        "education", "experience", "work experience", "projects",
        "skills", "technical skills", "certifications", "summary", "objective", "awards"
    )
    capturing = False
    collected: list[str] = []
    for line in lines:
        normalized = re.sub(r"[:\-_]+$", "", line.lower()).strip()
        if any(normalized == h or normalized.startswith(h + " ") for h in headers):
            capturing = True
            continue
        if capturing and any(normalized == s or normalized.startswith(s + ":") for s in stop_headers):
            break
        if capturing:
            collected.append(line)
            if len(collected) >= 12:
                break
    return collected


def parse_resume_rule_based(raw_text: str, target_role: str | None = None) -> dict[str, Any]:
    """Deterministic NLP resume analyzer strictly grounded in the extracted resume text."""
    lines = [ln.strip() for ln in raw_text.splitlines() if ln.strip()]
    lower_text = raw_text.lower()

    # 1. Contact details (only extracted if present)
    email_match = re.search(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", raw_text)
    phone_match = re.search(r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}", raw_text)
    linkedin_match = re.search(r"(?:https?://)?(?:www\.)?linkedin\.com/in/[a-zA-Z0-9_-]+", raw_text, re.I)
    github_match = re.search(r"(?:https?://)?(?:www\.)?github\.com/[a-zA-Z0-9_-]+", raw_text, re.I)

    candidate_name = None
    if lines:
        first_line = re.sub(r"\s+", " ", lines[0]).strip()
        if (
            2 <= len(first_line.split()) <= 4
            and "@" not in first_line
            and not any(ch.isdigit() for ch in first_line)
            and first_line.lower() not in {"resume", "curriculum vitae", "cv"}
        ):
            candidate_name = first_line

    contact: dict[str, str] = {}
    if candidate_name:
        contact["name"] = candidate_name
    if email_match:
        contact["email"] = email_match.group(0)
    if phone_match:
        contact["phone"] = phone_match.group(0)
    if linkedin_match:
        contact["linkedin"] = linkedin_match.group(0)
    if github_match:
        contact["github"] = github_match.group(0)

    # 2. Skills extraction
    technical_found: list[dict[str, Any]] = []
    for canonical, patterns in TECHNICAL_SKILLS.items():
        if any(re.search(pat, lower_text) for pat in patterns):
            technical_found.append({"name": canonical, "category": "TECHNICAL", "confidence": 0.92})

    soft_found: list[dict[str, Any]] = []
    for canonical, patterns in SOFT_SKILLS.items():
        if any(re.search(pat, lower_text) for pat in patterns):
            soft_found.append({"name": canonical, "category": "SOFT", "confidence": 0.86})

    # 3. Education extraction
    edu_lines = _extract_section_lines(raw_text, ("education", "academic background"))
    education: list[dict[str, str]] = []
    degree_regex = re.compile(
        r"(B\.?S\.?|B\.?Tech|B\.?E\.?|M\.?S\.?|M\.?Tech|Bachelor(?:'s)?|Master(?:'s)?|Ph\.?D\.?)[^\n]*",
        re.I,
    )
    for line in edu_lines or lines:
        if degree_regex.search(line) or re.search(r"\b(university|college|institute of technology)\b", line, re.I):
            year_match = re.search(r"\b(20\d{2}|19\d{2})\b", line)
            education.append({
                "entry": line[:180],
                "year": year_match.group(0) if year_match else "",
            })
            if len(education) >= 4:
                break

    # 4. Projects & Experience
    project_lines = _extract_section_lines(raw_text, ("projects", "academic projects", "key projects"))
    projects = [{"title": ln[:180]} for ln in project_lines[:5]]

    exp_lines = _extract_section_lines(raw_text, ("experience", "work experience", "internships"))
    experience = [{"entry": ln[:180]} for ln in exp_lines[:5]]

    # 5. Certifications
    cert_lines = _extract_section_lines(raw_text, ("certifications", "licenses & certifications", "certificates"))
    certs: list[str] = list(dict.fromkeys([ln[:120] for ln in cert_lines[:6]]))
    for pat in CERT_PATTERNS:
        for m in re.finditer(pat, raw_text, re.I):
            val = m.group(0).strip()
            if val and not any(val.lower() in existing.lower() for existing in certs):
                certs.append(val)

    # 6. Industry benchmark comparison
    benchmark_key = target_role if target_role in INDUSTRY_BENCHMARKS else "Default"
    benchmark_skills = INDUSTRY_BENCHMARKS[benchmark_key]
    found_tech_names = {s["name"].lower() for s in technical_found}
    missing_skills = [s for s in benchmark_skills if s.lower() not in found_tech_names]

    # 7. Transparent Quality Score (0-100)
    score = 0
    if contact.get("email"):
        score += 8
    if contact.get("phone") or contact.get("linkedin") or contact.get("github"):
        score += 7
    if education:
        score += 15
    score += min(25, len(technical_found) * 3)
    score += min(10, len(soft_found) * 3)
    if projects:
        score += 15
    elif re.search(r"\bproject\b", lower_text):
        score += 8
    if experience:
        score += 10
    elif re.search(r"\bintern(?:ship)?\b", lower_text):
        score += 6
    if certs:
        score += 5
    # Quantified metrics bonus (e.g., 25%, 100+, 3x)
    if re.search(r"\b\d+(?:\.\d+)?%|\b\d+\+\b|\b\d+x\b", raw_text):
        score += 5
    score = max(10, min(100, score))

    # 8. Grounded strengths, weaknesses, suggestions
    strengths: list[str] = []
    weaknesses: list[str] = []
    suggestions: list[str] = []

    if len(technical_found) >= 5:
        top_names = ", ".join(s["name"] for s in technical_found[:5])
        strengths.append(f"Solid technical skill coverage identified ({top_names}).")
    else:
        weaknesses.append("Limited technical keywords detected compared to target industry roles.")
        suggestions.append("Add a dedicated Technical Skills section listing languages, frameworks, and databases.")

    if education:
        strengths.append("Education credentials are clearly present in the resume.")
    else:
        weaknesses.append("Education details could not be clearly detected.")
        suggestions.append("Include your university, degree program, expected graduation year, and GPA if >= 3.0.")

    if projects:
        strengths.append(f"Includes {len(projects)} project highlight(s) demonstrating hands-on implementation.")
    else:
        weaknesses.append("No dedicated Projects section detected.")
        suggestions.append("Add 2-3 academic or personal projects with tech stack and measurable results.")

    if experience:
        strengths.append("Work/internship experience section present.")
    else:
        weaknesses.append("No work or internship experience section detected.")
        suggestions.append("Highlight internships, research assistantships, or open-source contributions under Experience.")

    if not re.search(r"\b\d+(?:\.\d+)?%|\b\d+\+\b", raw_text):
        weaknesses.append("Few quantified impact metrics (percentages, user counts, latency gains) found.")
        suggestions.append("Quantify bullet points using action verbs and measurable outcomes (e.g., 'Reduced API latency by 30%').")

    if missing_skills:
        suggestions.append(f"Consider building projects with high-demand missing skills: {', '.join(missing_skills[:4])}.")

    if not contact.get("github") and not contact.get("linkedin"):
        suggestions.append("Add clickable GitHub and LinkedIn profile URLs in your header.")

    return {
        "rawText": raw_text,
        "parsedContact": contact,
        "parsedEducation": education,
        "parsedProjects": projects,
        "parsedExperience": experience,
        "parsedCertifications": certs,
        "extractedSkills": technical_found + soft_found,
        "missingSkills": missing_skills[:8],
        "strengths": strengths,
        "weaknesses": weaknesses,
        "suggestions": suggestions,
        "qualityScore": score,
        "analysisProvider": "rule-based",
    }


RESUME_ANALYSIS_RESPONSE_SCHEMA: dict[str, Any] = {
    "name": "resume_analysis",
    "strict": True,
    "schema": {
        "type": "object",
        "properties": {
            "extractedSkills": {
                "type": "array",
                "items": {"type": "string"},
            },
            "strengths": {
                "type": "array",
                "items": {"type": "string"},
            },
            "weaknesses": {
                "type": "array",
                "items": {"type": "string"},
            },
            "suggestions": {
                "type": "array",
                "items": {"type": "string"},
            },
            "missingSkills": {
                "type": "array",
                "items": {"type": "string"},
            },
            "qualityScore": {
                "type": "integer",
                "description": "Overall resume quality score as an integer from 0 to 100 (100-point scale, never 0-10).",
            },
        },
        "required": [
            "extractedSkills",
            "strengths",
            "weaknesses",
            "suggestions",
            "missingSkills",
            "qualityScore",
        ],
        "additionalProperties": False,
    },
}


def _validate_resume_analysis_payload(parsed: dict[str, Any]) -> dict[str, Any]:
    """Validate structured resume analysis JSON before merging into deterministic baseline."""
    required_list_keys = ("extractedSkills", "strengths", "weaknesses", "suggestions", "missingSkills")
    validated: dict[str, Any] = {}

    for key in required_list_keys:
        val = parsed.get(key)
        if not isinstance(val, list) or not all(isinstance(item, str) for item in val):
            raise ValueError(f"Invalid or missing string array field '{key}' in LLM response.")
        validated[key] = [item.strip() for item in val if item.strip()]

    score = parsed.get("qualityScore")
    if isinstance(score, bool) or not isinstance(score, (int, float)):
        raise ValueError("Invalid or missing numeric field 'qualityScore' in LLM response.")
    validated["qualityScore"] = max(0, min(100, int(round(score))))
    return validated


async def analyze_resume_with_ai(raw_text: str, target_role: str | None = None) -> dict[str, Any]:
    """
    Runs LLM-backed analysis when an OpenAI-compatible provider (e.g. Groq or OpenAI via AI_PROVIDER/AI_API_KEY)
    is configured, grounded strictly in raw_text. Falls back seamlessly to deterministic NLP rule-based analysis
    on missing keys, invalid keys, quota exhaustion, rate limits, network failures, or model errors.
    """
    baseline = parse_resume_rule_based(raw_text, target_role=target_role)
    cfg = get_ai_config()
    if not cfg["configured"]:
        return baseline

    prompt = (
        "Analyze the resume text strictly using only skills, education, projects, and experience explicitly stated below. "
        "Do not invent credentials or skills. Keep each bullet concise (<= 140 chars), return up to 6 items per feedback list, "
        "list missingSkills as concise skill names absent from the resume, and score qualityScore as an integer on a 0 to 100 scale "
        "(100-point scale, e.g., 40-95, never 0-10).\n"
        f"Target Role: {target_role or 'Software Engineer'}\n\n"
        f"Resume Text:\n{raw_text[:6000]}"
    )

    try:
        raw_parsed, used_model = await chat_completion_json(
            "You are a factual technical resume analyst. Respond strictly matching the JSON schema and never fabricate credentials.",
            prompt,
            temperature=0.2,
            timeout_seconds=20.0,
            response_schema=RESUME_ANALYSIS_RESPONSE_SCHEMA,
        )
        parsed = _validate_resume_analysis_payload(raw_parsed)

        # Merge only LLM-extracted skills that explicitly appear in the resume text (zero hallucination)
        existing_names = {s["name"].strip().lower() for s in baseline["extractedSkills"]}
        lower_raw = raw_text.lower()
        for skill_name in parsed["extractedSkills"][:25]:
            if len(skill_name) > 40:
                continue
            low = skill_name.lower()
            if low in existing_names:
                continue
            if re.search(rf"(?<!\w){re.escape(low)}(?!\w)", lower_raw):
                baseline["extractedSkills"].append(
                    {"name": skill_name, "category": "TECHNICAL", "confidence": 0.9}
                )
                existing_names.add(low)

        if parsed["strengths"]:
            baseline["strengths"] = parsed["strengths"][:6]
        if parsed["weaknesses"]:
            baseline["weaknesses"] = parsed["weaknesses"][:6]
        if parsed["suggestions"]:
            baseline["suggestions"] = parsed["suggestions"][:6]
        if parsed["missingSkills"]:
            extracted_lower = {s["name"].strip().lower() for s in baseline["extractedSkills"]}
            merged_missing: list[str] = []
            seen_missing: set[str] = set()
            for item in [*baseline["missingSkills"][:5], *parsed["missingSkills"], *baseline["missingSkills"][5:]]:
                low = item.lower()
                if not item or low in extracted_lower or low in seen_missing:
                    continue
                seen_missing.add(low)
                merged_missing.append(item)
                if len(merged_missing) >= 8:
                    break
            baseline["missingSkills"] = merged_missing

        baseline["qualityScore"] = parsed["qualityScore"]
        baseline["analysisProvider"] = f"{cfg['provider']}:{used_model}"
        return baseline
    except OpenAIClientError as exc:
        logger.warning(
            "LLM resume analysis (%s) fallback to rule-based (%s, status=%s): %s",
            cfg["provider"],
            exc.category,
            exc.status_code,
            exc.message,
        )
        return baseline
    except ValueError as exc:
        logger.warning("LLM resume analysis (%s) failed schema validation (%s); using rule-based fallback.", cfg["provider"], exc)
        return baseline
    except Exception as exc:
        logger.warning("Unexpected resume analysis error (%s); using rule-based fallback.", type(exc).__name__)
        return baseline
