"""Minimal OpenAI Responses transport; no credentials enter returned records."""
import json
import os
import socket
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from .schemas import BackendError


class ResponsesClient:
    def __init__(self, api_key=None, model=None, review_model=None, timeout=180, max_output_tokens=24000):
        self._api_key = api_key or os.environ.get("OPENAI_API_KEY", "")
        self.model = model or os.environ.get("OPENAI_MODEL", "")
        self.review_model = review_model or os.environ.get("OPENAI_REVIEW_MODEL") or self.model
        self.timeout = timeout
        self.max_output_tokens = max_output_tokens
        self.call_records = []
        if not self._api_key or not self.model:
            raise BackendError("configuration_error", "Set OPENAI_API_KEY and OPENAI_MODEL before generation.")

    def complete(self, stage, instructions, payload, schema):
        # File IDs were validated by the pipeline. Never fetch arbitrary source URLs.
        file_ids = payload.get("request", {}).get("source_file_ids", [])
        content = [{"type": "input_text", "text": json.dumps(payload, ensure_ascii=False, allow_nan=False)}]
        content.extend({"type": "input_file", "file_id": file_id} for file_id in file_ids)
        model = self.review_model if stage == "critic" else self.model
        body = {"model": model, "store": False, "instructions": instructions,
                "input": [{"role": "user", "content": content}],
                "max_output_tokens": self.max_output_tokens,
                "text": {"format": {"type": "json_schema", "name": "explanation_" + stage,
                                    "strict": True, "schema": schema}}}
        request = Request("https://api.openai.com/v1/responses", data=json.dumps(body).encode(),
                          headers={"Authorization": "Bearer " + self._api_key, "Content-Type": "application/json"}, method="POST")
        record = {"stage": stage, "model": model, "status": "failed", "usage": {}}
        self.call_records.append(record)
        try:
            with urlopen(request, timeout=self.timeout) as response:
                raw = response.read(4_000_001)
            if len(raw) > 4_000_000:
                raise BackendError("invalid_response", "API response exceeded the bounded response size.")
            result = json.loads(raw)
        except HTTPError as exc:
            record["http_status"] = exc.code
            raise BackendError("api_http_error", f"OpenAI request failed with HTTP {exc.code}; request was not retried.") from None
        except (URLError, TimeoutError, socket.timeout, OSError):
            raise BackendError("api_transport_error", "OpenAI transport failed; request was not retried because completion may have been billed.") from None
        except (ValueError, UnicodeError):
            raise BackendError("invalid_response", "OpenAI returned unreadable JSON.") from None
        if not isinstance(result, dict):
            raise BackendError("invalid_response", "OpenAI returned an unexpected response structure.")
        usage = result.get("usage", {})
        if isinstance(usage, dict):
            record["usage"] = {key: usage[key] for key in ("input_tokens", "output_tokens", "total_tokens")
                               if type(usage.get(key)) is int and usage[key] >= 0}
        if result.get("status") != "completed":
            raise BackendError("api_incomplete", "OpenAI response did not complete; no partial source was accepted.")
        texts = []
        output = result.get("output")
        if not isinstance(output, list):
            raise BackendError("invalid_response", "OpenAI response has no structured output.")
        for item in output:
            if not isinstance(item, dict) or item.get("type") != "message":
                continue
            blocks = item.get("content", [])
            if not isinstance(blocks, list):
                raise BackendError("invalid_response", "OpenAI message content is malformed.")
            for block in blocks:
                if not isinstance(block, dict):
                    raise BackendError("invalid_response", "OpenAI message content is malformed.")
                if block.get("type") == "refusal":
                    raise BackendError("api_refusal", "OpenAI declined this generation request.")
                if block.get("type") == "output_text" and isinstance(block.get("text"), str):
                    texts.append(block["text"])
        try:
            parsed = json.loads("".join(texts))
            if not isinstance(parsed, dict):
                raise ValueError("not an object")
        except ValueError:
            raise BackendError("invalid_response", "OpenAI output was not a complete JSON object.") from None
        record["status"] = "completed"
        return parsed
