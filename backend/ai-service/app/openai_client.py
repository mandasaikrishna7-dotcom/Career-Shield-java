import json
import logging
import os
from pathlib import Path
from typing import Any

import httpx

logger = logging.getLogger("career_shield.ai")

SUPPORTED_PROVIDERS = {"openai", "groq"}
_ENV_LOADED = False


def load_env_files() -> None:
    """Load .env from ai-service or project root into os.environ without overwriting existing vars."""
    global _ENV_LOADED
    if _ENV_LOADED:
        return

    app_dir = Path(__file__).resolve().parent
    service_dir = app_dir.parent
    repo_root = service_dir.parent.parent

    candidates = [
        service_dir / ".env.local",
        service_dir / ".env",
        repo_root / ".env.local",
        repo_root / ".env",
    ]

    for env_path in candidates:
        if not env_path.is_file():
            continue
        try:
            for raw_line in env_path.read_text(encoding="utf-8").splitlines():
                line = raw_line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, value = line.split("=", 1)
                key = key.strip()
                if not key:
                    continue
                value = value.strip()
                if (value.startswith('"') and value.endswith('"')) or (
                    value.startswith("'") and value.endswith("'")
                ):
                    value = value[1:-1]
                os.environ.setdefault(key, value)
        except OSError as exc:
            logger.warning("Unable to read env file %s: %s", env_path.name, type(exc).__name__)

    _ENV_LOADED = True


def get_ai_config() -> dict[str, Any]:
    """Return normalized OpenAI-compatible configuration (OpenAI or Groq) from env vars without exposing secrets."""
    load_env_files()
    provider = (os.getenv("AI_PROVIDER") or "openai").strip().lower()
    api_key = (os.getenv("AI_API_KEY") or "").strip()
    default_model = "openai/gpt-oss-20b" if provider == "groq" else "gpt-4o-mini"
    default_base_url = "https://api.groq.com/openai/v1" if provider == "groq" else "https://api.openai.com/v1"
    model = (os.getenv("AI_MODEL") or default_model).strip()
    base_url = (os.getenv("AI_BASE_URL") or default_base_url).strip().rstrip("/")
    return {
        "provider": provider,
        "api_key": api_key,
        "model": model,
        "base_url": base_url,
        "configured": provider in SUPPORTED_PROVIDERS and bool(api_key) and bool(model) and bool(base_url),
    }


class OpenAIClientError(Exception):
    """Sanitized OpenAI API error that never exposes API keys."""

    def __init__(self, category: str, message: str, status_code: int | None = None):
        self.category = category
        self.status_code = status_code
        self.message = message
        super().__init__(f"[{category}] {message}")


def _sanitize_text(text: str, api_key: str) -> str:
    if api_key and api_key in text:
        return text.replace(api_key, "[REDACTED]")
    return text


def _classify_http_error(resp: httpx.Response, api_key: str) -> OpenAIClientError:
    status = resp.status_code
    err_type = ""
    err_code = ""
    err_msg = f"OpenAI API returned HTTP {status}"

    try:
        payload = resp.json()
        if isinstance(payload, dict) and isinstance(payload.get("error"), dict):
            err = payload["error"]
            err_type = str(err.get("type") or "").lower()
            err_code = str(err.get("code") or "").lower()
            if err.get("message"):
                err_msg = str(err["message"])
    except Exception:
        pass

    err_msg = _sanitize_text(err_msg, api_key)
    lower_msg = err_msg.lower()

    if status == 401 or err_code == "invalid_api_key" or err_type == "authentication_error":
        return OpenAIClientError("invalid_api_key", err_msg, status)

    if (
        status == 402
        or err_code in {"insufficient_quota", "credit_balance_exhausted", "billing_hard_limit_reached"}
        or err_type == "insufficient_quota"
        or "quota" in lower_msg
        or "credit" in lower_msg
    ):
        return OpenAIClientError("insufficient_quota", err_msg, status)

    if status == 429:
        return OpenAIClientError("rate_limit", err_msg, status)

    if status == 400 or status == 404 or status == 422 or "model" in err_code or status >= 500:
        safe_err_msg = err_msg[:240]
        return OpenAIClientError("model_error", safe_err_msg, status)

    return OpenAIClientError("model_error", err_msg[:240], status)


async def chat_completion_json(
    system_prompt: str,
    user_prompt: str,
    *,
    temperature: float = 0.2,
    timeout_seconds: float = 20.0,
    max_tokens: int | None = None,
    response_schema: dict[str, Any] | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> tuple[dict[str, Any], str]:
    """Call OpenAI-compatible Chat Completions endpoint with JSON Schema or JSON Object response format."""
    cfg = get_ai_config()
    provider = cfg["provider"]
    api_key = cfg["api_key"]
    model = cfg["model"]
    base_url = cfg["base_url"]

    if provider not in SUPPORTED_PROVIDERS:
        raise OpenAIClientError("provider_disabled", f"AI_PROVIDER '{provider}' is not enabled for remote LLM calls.")
    if not api_key:
        raise OpenAIClientError("missing_api_key", "AI_API_KEY is not configured.")

    response_format: dict[str, Any] = (
        {"type": "json_schema", "json_schema": response_schema}
        if response_schema is not None
        else {"type": "json_object"}
    )

    body: dict[str, Any] = {
        "model": model,
        "temperature": temperature,
        "response_format": response_format,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }
    if max_tokens is not None:
        body["max_tokens"] = max_tokens

    client_kwargs: dict[str, Any] = {"timeout": timeout_seconds}
    if transport is not None:
        client_kwargs["transport"] = transport

    try:
        async with httpx.AsyncClient(**client_kwargs) as client:
            resp = await client.post(
                f"{base_url}/chat/completions",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json=body,
            )
    except httpx.TimeoutException as exc:
        raise OpenAIClientError("network_error", _sanitize_text(f"OpenAI request timed out: {exc}", api_key)) from exc
    except httpx.RequestError as exc:
        raise OpenAIClientError("network_error", _sanitize_text(f"OpenAI network failure: {exc}", api_key)) from exc

    if not resp.is_success:
        raise _classify_http_error(resp, api_key)

    try:
        payload = resp.json()
        raw_content = str(payload["choices"][0]["message"]["content"] or "").strip()
        if raw_content.startswith("```"):
            lines = raw_content.splitlines()
            if lines and lines[0].startswith("```"):
                lines = lines[1:]
            if lines and lines[-1].strip() == "```":
                lines = lines[:-1]
            raw_content = "\n".join(lines).strip()
        if not raw_content:
            raise ValueError("Empty completion content from model.")
        parsed = json.loads(raw_content)
        if not isinstance(parsed, dict):
            raise ValueError("Expected a JSON object from LLM completion.")
        return parsed, str(payload.get("model") or model)
    except (ValueError, KeyError, IndexError, TypeError, json.JSONDecodeError) as exc:
        raise OpenAIClientError(
            "model_error",
            _sanitize_text(f"Invalid JSON completion response from {provider} model '{model}': {exc}", api_key),
            resp.status_code,
        ) from exc
