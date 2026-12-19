import asyncio
import io
import json
import httpx
import pytest
from docx import Document
from fastapi.testclient import TestClient

from app.main import app
from app.matcher import compute_job_match, compute_skill_gap
from app.nlp_engine import (
    RESUME_ANALYSIS_RESPONSE_SCHEMA,
    _validate_resume_analysis_payload,
    analyze_resume_with_ai,
    parse_resume_rule_based,
)
from app.openai_client import OpenAIClientError, chat_completion_json, get_ai_config

client = TestClient(app)


def _make_docx_bytes(lines: list[str]) -> bytes:
    doc = Document()
    for line in lines:
        doc.add_paragraph(line)
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def test_health_endpoint():
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_docx_resume_parsing_no_fabrication():
    docx_bytes = _make_docx_bytes([
        "Jordan Taylor",
        "jordan.taylor@college.edu | (555) 234-5678 | github.com/jordant",
        "Education",
        "B.S. in Computer Science, State University, 2026",
        "Skills",
        "HTML, CSS, JavaScript, React, Git, Communication",
        "Projects",
        "Portfolio Builder - Built a responsive web app using React and improved load time by 35%",
    ])
    resp = client.post(
        "/parse-resume",
        files={"file": ("Jordan_Resume.docx", docx_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
        data={"targetRole": "Full Stack Developer"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["parsedContact"]["name"] == "Jordan Taylor"
    assert data["parsedContact"]["email"] == "jordan.taylor@college.edu"
    skill_names = {s["name"] for s in data["extractedSkills"]}
    assert {"HTML", "CSS", "JavaScript", "React", "Git", "Communication"}.issubset(skill_names)
    # Must not fabricate unmentioned backend skills into extractedSkills
    assert "Kubernetes" not in skill_names
    assert "PostgreSQL" not in skill_names
    assert "PostgreSQL" in data["missingSkills"]
    assert 40 <= data["qualityScore"] <= 100


def test_rejects_unsupported_extension():
    resp = client.post(
        "/parse-resume",
        files={"file": ("notes.txt", b"hello world", "text/plain")},
    )
    assert resp.status_code == 400


def test_explainable_deterministic_job_matching():
    student = {
        "degree": "B.S. Computer Science",
        "technicalSkills": ["HTML", "CSS", "JavaScript", "React"],
        "softSkills": ["Communication"],
        "projects": [{"title": "Web App"}],
        "workExperience": [],
        "certifications": [],
    }
    job = {
        "id": "job-1",
        "minEducation": "Bachelor's",
        "minExperienceYrs": 0,
        "skills": [
            {"skillName": "React", "requirementType": "REQUIRED", "category": "TECHNICAL"},
            {"skillName": "JavaScript", "requirementType": "REQUIRED", "category": "TECHNICAL"},
            {"skillName": "Node.js", "requirementType": "REQUIRED", "category": "TECHNICAL"},
            {"skillName": "PostgreSQL", "requirementType": "REQUIRED", "category": "TECHNICAL"},
            {"skillName": "Communication", "requirementType": "REQUIRED", "category": "SOFT"},
        ],
    }
    first = compute_job_match(student, job)
    second = compute_job_match(student, job)
    # Must be deterministic, never random
    assert first == second
    assert 0 <= first["matchScore"] <= 100
    assert "React" in first["matchedSkills"]
    assert "Node.js" in first["missingSkills"]
    assert "PostgreSQL" in first["missingSkills"]
    assert "Matched 3 of 5 job skills" in first["explanation"]


def test_skill_gap_calculation():
    gap = compute_skill_gap(
        existing_skills=["HTML", "CSS", "JavaScript", "React"],
        required_skills=[
            {"skillName": "HTML", "requirementType": "REQUIRED", "priority": "MEDIUM"},
            {"skillName": "CSS", "requirementType": "REQUIRED", "priority": "MEDIUM"},
            {"skillName": "JavaScript", "requirementType": "REQUIRED", "priority": "HIGH"},
            {"skillName": "React", "requirementType": "REQUIRED", "priority": "HIGH"},
            {"skillName": "Node.js", "requirementType": "REQUIRED", "priority": "HIGH"},
            {"skillName": "Express.js", "requirementType": "REQUIRED", "priority": "HIGH"},
            {"skillName": "PostgreSQL", "requirementType": "REQUIRED", "priority": "HIGH"},
            {"skillName": "REST APIs", "requirementType": "REQUIRED", "priority": "HIGH"},
        ],
        target_title="Full Stack Developer",
    )
    assert gap["completionPercentage"] == 50
    assert set(gap["availableSkills"]) == {"HTML", "CSS", "JavaScript", "React"}
    assert set(gap["missingSkills"]) == {"Node.js", "Express.js", "PostgreSQL", "REST APIs"}
    assert len(gap["roadmap"]) == 4
    assert gap["roadmap"][0]["sequenceOrder"] == 1


def test_analyze_job_and_skill_gap_endpoints():
    analyze_resp = client.post(
        "/analyze-job",
        json={
            "title": "Full Stack Engineer",
            "description": "Build TypeScript, React, Next.js, Node.js, PostgreSQL, and Docker applications with strong Communication.",
        },
    )
    assert analyze_resp.status_code == 200
    body = analyze_resp.json()
    assert "TypeScript" in body["suggestedTechnicalSkills"]
    assert "PostgreSQL" in body["suggestedTechnicalSkills"]
    assert "Communication" in body["suggestedSoftSkills"]

    gap_resp = client.post(
        "/skill-gap",
        json={
            "existingSkills": ["React", "TypeScript"],
            "requiredSkills": [
                {"skillName": "React", "requirementType": "REQUIRED", "priority": "HIGH"},
                {"skillName": "PostgreSQL", "requirementType": "REQUIRED", "priority": "HIGH"},
            ],
            "targetTitle": "Full Stack Engineer",
        },
    )
    assert gap_resp.status_code == 200
    assert gap_resp.json()["completionPercentage"] == 50
    assert gap_resp.json()["missingSkills"] == ["PostgreSQL"]


def test_openai_config_reads_root_env():
    cfg = get_ai_config()
    assert cfg["provider"] == "groq"
    assert cfg["model"] == "openai/gpt-oss-20b"
    assert cfg["base_url"] == "https://api.groq.com/openai/v1"
    assert cfg["configured"] is True


def test_groq_resume_analysis_grounded_and_redacted(monkeypatch):
    monkeypatch.setenv("AI_PROVIDER", "groq")
    monkeypatch.setenv("AI_API_KEY", "gsk_test_secret_key_12345")
    monkeypatch.setenv("AI_MODEL", "openai/gpt-oss-20b")
    monkeypatch.setenv("AI_BASE_URL", "https://api.groq.com/openai/v1")

    def handler(request: httpx.Request) -> httpx.Response:
        assert str(request.url) == "https://api.groq.com/openai/v1/chat/completions"
        assert request.headers["Authorization"] == "Bearer gsk_test_secret_key_12345"
        payload = json.loads(request.content.decode("utf-8"))
        assert payload["model"] == "openai/gpt-oss-20b"
        assert payload["response_format"]["type"] == "json_schema"
        assert payload["response_format"]["json_schema"]["strict"] is True
        return httpx.Response(
            200,
            json={
                "model": "openai/gpt-oss-20b",
                "choices": [
                    {
                        "message": {
                            "content": json.dumps({
                                "extractedSkills": ["Playwright", "Rust"],
                                "strengths": ["Strong React and Playwright testing foundation."],
                                "weaknesses": ["Missing database layer."],
                                "suggestions": ["Add PostgreSQL project examples."],
                                "missingSkills": ["PostgreSQL", "Docker"],
                                "qualityScore": 84,
                            })
                        }
                    }
                ],
            },
        )

    transport = httpx.MockTransport(handler)

    async def fake_chat(*args, **kwargs):
        return await chat_completion_json(*args, transport=transport, **kwargs)

    monkeypatch.setattr("app.nlp_engine.chat_completion_json", fake_chat)

    sample = (
        "Jordan Taylor\njordan@college.edu\n"
        "Education\nB.S. Computer Science, 2026\n"
        "Skills\nReact, JavaScript, Playwright\n"
    )
    res = asyncio.run(analyze_resume_with_ai(sample, target_role="Full Stack Developer"))
    assert res["analysisProvider"] == "groq:openai/gpt-oss-20b"
    assert res["qualityScore"] == 84
    skill_names = {s["name"] for s in res["extractedSkills"]}
    assert "Playwright" in skill_names
    assert "Rust" not in skill_names  # Must not fabricate unmentioned skill


@pytest.mark.parametrize(
    "status,body,expected_category",
    [
        (401, {"error": {"type": "authentication_error", "code": "invalid_api_key", "message": "Incorrect key gsk_secret_xyz"}}, "invalid_api_key"),
        (429, {"error": {"type": "insufficient_quota", "code": "credit_balance_exhausted", "message": "No credits remaining"}}, "insufficient_quota"),
        (429, {"error": {"type": "rate_limit_error", "code": "rate_limit_exceeded", "message": "Rate limit reached"}}, "rate_limit"),
        (404, {"error": {"type": "invalid_request_error", "code": "model_not_found", "message": "The model does not exist"}}, "model_error"),
    ],
)
def test_openai_error_classification_and_fallback(monkeypatch, status, body, expected_category):
    secret = "gsk_secret_xyz"
    monkeypatch.setenv("AI_PROVIDER", "groq")
    monkeypatch.setenv("AI_API_KEY", secret)
    monkeypatch.setenv("AI_MODEL", "openai/gpt-oss-20b")
    monkeypatch.setenv("AI_BASE_URL", "https://api.groq.com/openai/v1")

    transport = httpx.MockTransport(lambda req: httpx.Response(status, json=body))

    with pytest.raises(OpenAIClientError) as exc_info:
        asyncio.run(chat_completion_json("sys", "user", transport=transport))
    assert exc_info.value.category == expected_category
    assert secret not in str(exc_info.value)

    async def failing_chat(*args, **kwargs):
        return await chat_completion_json(*args, transport=transport, **kwargs)

    monkeypatch.setattr("app.nlp_engine.chat_completion_json", failing_chat)
    fallback_res = asyncio.run(
        analyze_resume_with_ai("Alex Rivera\nalex@edu.org\nSkills: Python, React, PostgreSQL")
    )
    assert fallback_res["analysisProvider"] == "rule-based"
    assert fallback_res["qualityScore"] >= 10


def test_openai_network_failure_falls_back_to_rule_based(monkeypatch):
    monkeypatch.setenv("AI_PROVIDER", "groq")
    monkeypatch.setenv("AI_API_KEY", "gsk_net_test_key")

    def broken_handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("DNS lookup failed", request=request)

    transport = httpx.MockTransport(broken_handler)

    async def failing_chat(*args, **kwargs):
        return await chat_completion_json(*args, transport=transport, **kwargs)

    monkeypatch.setattr("app.nlp_engine.chat_completion_json", failing_chat)
    res = asyncio.run(
        analyze_resume_with_ai("Alex Rivera\nalex@edu.org\nSkills: Python, FastAPI, PostgreSQL")
    )
    assert res["analysisProvider"] == "rule-based"
    assert any(s["name"] == "Python" for s in res["extractedSkills"])


def test_resume_schema_strict_requirements_and_invalid_json_fallback(monkeypatch):
    schema = RESUME_ANALYSIS_RESPONSE_SCHEMA["schema"]
    assert RESUME_ANALYSIS_RESPONSE_SCHEMA["strict"] is True
    assert schema["additionalProperties"] is False
    assert set(schema["required"]) == set(schema["properties"].keys())

    with pytest.raises(ValueError):
        _validate_resume_analysis_payload({"extractedSkills": ["Python"], "qualityScore": True})

    monkeypatch.setenv("AI_PROVIDER", "groq")
    monkeypatch.setenv("AI_API_KEY", "gsk_schema_test_key")

    transport = httpx.MockTransport(
        lambda req: httpx.Response(
            200,
            json={
                "model": "openai/gpt-oss-20b",
                "choices": [{"message": {"content": json.dumps({"extractedSkills": "not-a-list"})}}],
            },
        )
    )

    async def invalid_schema_chat(*args, **kwargs):
        return await chat_completion_json(*args, transport=transport, **kwargs)

    monkeypatch.setattr("app.nlp_engine.chat_completion_json", invalid_schema_chat)
    res = asyncio.run(
        analyze_resume_with_ai("Alex Rivera\nalex@edu.org\nSkills: Python, React, PostgreSQL")
    )
    assert res["analysisProvider"] == "rule-based"
    assert res["qualityScore"] >= 10
