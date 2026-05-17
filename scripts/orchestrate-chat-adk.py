#!/usr/bin/env python3
import argparse
import json
import os
import sys
import time
from urllib import error, parse, request

try:
    # Avoid Windows default "charmap" encoding crashes when printing unicode.
    # Available on Python 3.7+.
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
except Exception:
    pass


def _load_payload() -> dict:
    raw = ""
    if not sys.stdin.isatty():
        raw = sys.stdin.read().strip()
        if raw:
            try:
                payload = json.loads(raw)
                if isinstance(payload, dict):
                    return payload
            except json.JSONDecodeError:
                pass

    parser = argparse.ArgumentParser(description="Chat with a watsonx Orchestrate agent.")
    parser.add_argument("--message", required=True, help="User message to send to the agent")
    parser.add_argument("--thread-id", default=None, help="Optional existing thread id")
    args = parser.parse_args()
    return {
        "message": args.message,
        "threadId": args.thread_id,
    }


def _require_env(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value


def _http_json(method: str, url: str, *, body: dict | None = None, headers: dict | None = None, timeout: int = 60) -> dict:
    payload = None
    request_headers = {
        "Accept": "application/json",
    }
    if headers:
        request_headers.update(headers)

    if body is not None:
        payload = json.dumps(body).encode("utf-8")
        request_headers["Content-Type"] = "application/json"

    req = request.Request(url, data=payload, headers=request_headers, method=method)
    try:
        with request.urlopen(req, timeout=timeout) as response:
            text = response.read().decode("utf-8").strip()
            if not text:
                return {}
            return json.loads(text)
    except error.HTTPError as exc:
        details = exc.read().decode("utf-8", errors="replace").strip()
        raise RuntimeError(f"HTTP {exc.code} calling {url}: {details or exc.reason}") from exc
    except error.URLError as exc:
        raise RuntimeError(f"Failed to call {url}: {exc.reason}") from exc


def _get_iam_token(api_key: str) -> str:
    data = parse.urlencode(
        {
            "apikey": api_key,
            "grant_type": "urn:ibm:params:oauth:grant-type:apikey",
        }
    ).encode("utf-8")

    req = request.Request(
        "https://iam.cloud.ibm.com/identity/token",
        data=data,
        headers={"Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json"},
        method="POST",
    )

    try:
        with request.urlopen(req, timeout=30) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except error.HTTPError as exc:
        details = exc.read().decode("utf-8", errors="replace").strip()
        raise RuntimeError(f"Unable to get IAM token: HTTP {exc.code} {details or exc.reason}") from exc
    except error.URLError as exc:
        raise RuntimeError(f"Unable to get IAM token: {exc.reason}") from exc

    token = payload.get("access_token")
    if not isinstance(token, str) or not token.strip():
        raise RuntimeError("IBM IAM token response did not include an access token")
    return token.strip()


def _flatten_message_content(content) -> str:
    if isinstance(content, str):
        return content.strip()

    if isinstance(content, list):
        parts = []
        for item in content:
            if isinstance(item, dict):
                text = item.get("text")
                if isinstance(text, str) and text.strip():
                    parts.append(text.strip())
        return "\n".join(parts).strip()

    if content is None:
        return ""

    return str(content).strip()


def _truncate_text(value: str, limit: int = 5000) -> str:
    text = value.strip()
    if len(text) <= limit:
        return text
    return text[: limit - 20].rstrip() + "\n...[truncated]"


def _build_context_block(context: dict) -> str:
    if not isinstance(context, dict):
        return ""

    sections = []

    transcript = context.get("transcript")
    if isinstance(transcript, str) and transcript.strip():
        sections.append("Full transcript:\n" + _truncate_text(transcript, 6000))

    recent_transcript = context.get("recentTranscript")
    if isinstance(recent_transcript, str) and recent_transcript.strip():
        sections.append("Recent transcript:\n" + _truncate_text(recent_transcript, 2500))

    typical_phrases = context.get("typicalPhrases")
    if isinstance(typical_phrases, list) and typical_phrases:
        rendered_phrases = []
        for item in typical_phrases[:10]:
            if not isinstance(item, dict):
                continue

            phrase = str(item.get("phrase", "")).strip()
            if not phrase:
                continue

            translation = str(item.get("translation", "")).strip()
            category = str(item.get("category", "")).strip()
            frequency = item.get("frequency")
            suffix_bits = []
            if category:
                suffix_bits.append(category)
            if isinstance(frequency, (int, float)):
                suffix_bits.append(f"freq {int(frequency)}")

            suffix = f" ({', '.join(suffix_bits)})" if suffix_bits else ""
            rendered_phrases.append(f"- {phrase}{suffix}" + (f" | {translation}" if translation else ""))

        if rendered_phrases:
            sections.append("Relevant typical phrases:\n" + "\n".join(rendered_phrases))

    style_profile = context.get("styleProfile")
    if isinstance(style_profile, dict) and style_profile:
        style_lines = []
        for key in [
            "preferredLength",
            "formalityLevel",
            "directness",
            "vocabularyLevel",
            "wordsPerMinute",
            "pauseFrequency",
            "pauseDuration",
            "argumentationStyle",
            "questionFrequency",
            "sampleCount",
        ]:
            value = style_profile.get(key)
            if value is not None and value != "":
                style_lines.append(f"- {key}: {value}")

        idioms = style_profile.get("idiomaticExpressions")
        if isinstance(idioms, list) and idioms:
            style_lines.append("- idiomaticExpressions: " + ", ".join(str(item).strip() for item in idioms if str(item).strip()))

        openings = style_profile.get("openingPatterns")
        if isinstance(openings, list) and openings:
            style_lines.append("- openingPatterns: " + ", ".join(str(item).strip() for item in openings if str(item).strip()))

        closings = style_profile.get("closingPatterns")
        if isinstance(closings, list) and closings:
            style_lines.append("- closingPatterns: " + ", ".join(str(item).strip() for item in closings if str(item).strip()))

        if style_lines:
            sections.append("Style profile:\n" + "\n".join(style_lines))

    return "\n\n".join(sections).strip()


def _extract_assistant_text(status: dict, thread_messages) -> str:
    message = (
        status.get("result", {})
        .get("data", {})
        .get("message", {})
    )
    text = _flatten_message_content(message.get("content"))
    if text:
        return text

    if isinstance(thread_messages, list):
        messages = thread_messages
    elif isinstance(thread_messages, dict):
        messages = thread_messages.get("data", [])
    else:
        messages = []

    for item in reversed(messages):
        if isinstance(item, dict) and item.get("role") == "assistant":
            text = _flatten_message_content(item.get("content"))
            if text:
                return text

    return ""


def main() -> int:
    try:
        payload = _load_payload()
        message = str(payload.get("message", "")).strip()
        thread_id = payload.get("threadId")
        context_block = _build_context_block(payload.get("context") or {})

        if not message:
            raise RuntimeError("Message cannot be empty")

        instance_url = _require_env("WATSONX_ORCHESTRATE_URL").rstrip("/")
        api_key = _require_env("WATSONX_ORCHESTRATE_API_KEY")
        agent_id = _require_env("WATSONX_ORCHESTRATE_AGENT_ID")
        base_api_url = f"{instance_url}/v1/orchestrate"

        token = _get_iam_token(api_key)
        auth_headers = {"Authorization": f"Bearer {token}"}

        enriched_message = message
        if context_block:
            enriched_message = (
                "Use the meeting context below to answer the user's request. "
                "Be concise (1-3 sentences), specific, and grounded in the transcript and phrase bank. "
                "Do not repeat the meeting context back to the user. Do not include meta commentary.\n\n"
                f"User request:\n{message}\n\n"
                f"Meeting context:\n{context_block}"
            )

        run_response = _http_json(
            "POST",
            f"{base_api_url}/runs",
            body={
                "message": {
                    "role": "user",
                    "content": enriched_message,
                },
                "agent_id": agent_id,
                "thread_id": thread_id,
                "capture_logs": False,
            },
            headers=auth_headers,
            timeout=60,
        )

        run_id = run_response.get("run_id")
        thread_id = run_response.get("thread_id") or thread_id

        if not isinstance(run_id, str) or not run_id.strip():
            raise RuntimeError("Orchestrate run response did not include a run_id")
        if not isinstance(thread_id, str) or not thread_id.strip():
            raise RuntimeError("Orchestrate run response did not include a thread_id")

        run_status = {}
        for _ in range(120):
            run_status = _http_json(
                "GET",
                f"{base_api_url}/runs/{run_id}",
                headers=auth_headers,
                timeout=30,
            )
            status_value = str(run_status.get("status", "")).lower()
            if status_value in {"completed", "failed", "cancelled"}:
                break
            time.sleep(1)

        if str(run_status.get("status", "")).lower() != "completed":
            error_message = run_status.get("error") or run_status.get("last_error") or "Orchestrate run did not complete"
            raise RuntimeError(str(error_message))

        thread_messages = _http_json(
            "GET",
            f"{base_api_url}/threads/{thread_id}/messages",
            headers=auth_headers,
            timeout=30,
        )
        reply = _extract_assistant_text(run_status, thread_messages)

        if not reply:
            raise RuntimeError("Orchestrate returned an empty assistant message")

        output = {
            "ok": True,
            "threadId": thread_id,
            "runId": run_id,
            "reply": reply,
            "status": run_status.get("status", "completed"),
        }
        print(json.dumps(output, ensure_ascii=False))
        return 0
    except Exception as exc:
        output = {
            "ok": False,
            "error": str(exc),
        }
        print(json.dumps(output, ensure_ascii=False))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
