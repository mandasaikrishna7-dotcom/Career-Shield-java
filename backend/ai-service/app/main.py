from typing import Any

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.matcher import compute_job_match, compute_skill_gap
from app.nlp_engine import TECHNICAL_SKILLS, SOFT_SKILLS, analyze_resume_with_ai, extract_text_from_bytes
from app.openai_client import get_ai_config, load_env_files
import re

load_env_files()

app = FastAPI(
    title="Career Shield AI Service",
    version="1.0.0",
    description="NLP resume parsing, explainable job matching, and skill-gap roadmap engine.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB


class MatchJobsRequest(BaseModel):
    student: dict[str, Any]
    jobs: list[dict[str, Any]] = Field(default_factory=list)


class SkillGapRequest(BaseModel):
    existingSkills: list[str] = Field(default_factory=list)
    requiredSkills: list[dict[str, Any]] = Field(default_factory=list)
    targetTitle: str = "Target Role"


class AnalyzeJobRequest(BaseModel):
    title: str
    description: str


@app.get("/health")
def health() -> dict[str, Any]:
    cfg = get_ai_config()
    return {
        "status": "ok",
        "service": "career-shield-ai",
        "aiProvider": cfg["provider"],
        "aiModel": cfg["model"],
        "aiBaseUrl": cfg["base_url"],
        "aiConfigured": cfg["configured"],
    }


@app.post("/parse-resume")
async def parse_resume(
    file: UploadFile = File(...),
    targetRole: str | None = Form(default=None),
) -> dict[str, Any]:
    filename = file.filename or ""
    if not (filename.lower().endswith(".pdf") or filename.lower().endswith(".docx")):
        raise HTTPException(status_code=400, detail="Only PDF and DOCX resumes are supported.")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Resume exceeds 5MB size limit.")

    try:
        raw_text = extract_text_from_bytes(content, filename)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to read resume file: {exc}") from exc

    if len(raw_text.strip()) < 20:
        raise HTTPException(
            status_code=422,
            detail="Could not extract sufficient readable text from this resume. Please upload a text-based PDF or DOCX.",
        )

    return await analyze_resume_with_ai(raw_text, target_role=targetRole)


@app.post("/match-jobs")
def match_jobs(payload: MatchJobsRequest) -> dict[str, Any]:
    results = [compute_job_match(payload.student, job) for job in payload.jobs]
    results.sort(key=lambda r: r["matchScore"], reverse=True)
    return {"matches": results}


@app.post("/skill-gap")
def skill_gap(payload: SkillGapRequest) -> dict[str, Any]:
    return compute_skill_gap(payload.existingSkills, payload.requiredSkills, payload.targetTitle)


@app.post("/analyze-job")
def analyze_job(payload: AnalyzeJobRequest) -> dict[str, Any]:
    lower = f"{payload.title}\n{payload.description}".lower()
    suggested_tech = [
        name for name, patterns in TECHNICAL_SKILLS.items() if any(re.search(pat, lower) for pat in patterns)
    ]
    suggested_soft = [
        name for name, patterns in SOFT_SKILLS.items() if any(re.search(pat, lower) for pat in patterns)
    ]
    return {
        "suggestedTechnicalSkills": suggested_tech,
        "suggestedSoftSkills": suggested_soft,
    }
