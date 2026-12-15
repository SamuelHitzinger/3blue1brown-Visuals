"""Small synchronous WSGI adapter for source generation, without code execution."""

import hmac
import json
import os

from .artifacts import build_bundle, json_bytes

MAX_REQUEST_BYTES = 1024 * 1024
_ERRORS = {
    "invalid_request": ("400 Bad Request", "Invalid generation request."),
    "configuration_error": ("503 Service Unavailable", "Backend configuration is incomplete."),
    "invalid_plan": ("502 Bad Gateway", "The provider returned an invalid teaching plan."),
    "invalid_response": ("502 Bad Gateway", "The provider returned an invalid response."),
    "api_http_error": ("502 Bad Gateway", "The generation provider returned an error."),
    "api_transport_error": ("502 Bad Gateway", "The generation provider could not be reached."),
    "api_incomplete": ("502 Bad Gateway", "The generation provider did not complete the response."),
    "api_refusal": ("422 Unprocessable Entity", "The generation provider declined the request."),
}


def _generate(request):
    from .pipeline import generate
    return generate(request)


def _reject_constant(value):
    raise ValueError("Non-finite JSON value")


def parse_request(data):
    try:
        value = json.loads(data.decode("utf-8"), parse_constant=_reject_constant)
    except RecursionError as exc:
        raise ValueError("JSON nesting is too deep") from exc
    if not isinstance(value, dict):
        raise ValueError("Request must be an object")
    pending = [(value, 0)]
    while pending:
        item, depth = pending.pop()
        if depth > 64:
            raise ValueError("JSON nesting is too deep")
        children = item.values() if isinstance(item, dict) else item if isinstance(item, list) else ()
        pending.extend((child, depth + 1) for child in children)
    return value


def create_app(generate_fn=None, token=None, *, allow_unauthenticated=False):
    """Create an app. Authentication is required unless local development explicitly opts out."""
    generate_fn = generate_fn or _generate
    token = os.environ.get("EXPLANATION_BACKEND_TOKEN", "") if token is None else token
    if not isinstance(token, str):
        raise ValueError("Backend token must be a string")
    if not token and not allow_unauthenticated:
        raise ValueError("Set EXPLANATION_BACKEND_TOKEN before creating the backend application")

    def app(environ, start_response):
        def respond(status, body, content_type="application/json", extra=()):
            headers = [("Content-Type", content_type), ("Content-Length", str(len(body))),
                       ("Cache-Control", "no-store"), ("X-Content-Type-Options", "nosniff"), *extra]
            start_response(status, headers)
            return [body]

        def error(status, code, message):
            return respond(status, json_bytes({"error": {"code": code, "message": message}}))

        path = environ.get("PATH_INFO", "")
        method = environ.get("REQUEST_METHOD", "")
        if path == "/health" and method == "GET":
            return respond("200 OK", json_bytes({"status": "ok"}))
        if path not in ("/v1/animations", "/v1/animations/bundle", "/health"):
            return error("404 Not Found", "not_found", "Route not found.")
        if method != "POST" or path == "/health":
            return error("405 Method Not Allowed", "method_not_allowed", "Method not allowed.")
        authorization = environ.get("HTTP_AUTHORIZATION", "")
        if token and not hmac.compare_digest(authorization.encode("utf-8"), ("Bearer " + token).encode("utf-8")):
            return error("401 Unauthorized", "unauthorized", "Authentication required.")
        content_type = environ.get("CONTENT_TYPE", "").split(";", 1)[0].strip().lower()
        if content_type != "application/json":
            return error("415 Unsupported Media Type", "unsupported_media_type", "Use application/json.")
        raw_length = environ.get("CONTENT_LENGTH", "")
        if not raw_length:
            return error("411 Length Required", "length_required", "Content-Length is required.")
        try:
            length = int(raw_length)
            if length < 0:
                raise ValueError()
        except (ValueError, TypeError):
            return error("400 Bad Request", "invalid_request", "Invalid Content-Length.")
        if length > MAX_REQUEST_BYTES:
            return error("413 Payload Too Large", "payload_too_large", "Request exceeds 1 MiB.")
        try:
            data = environ["wsgi.input"].read(length)
            if len(data) != length:
                raise ValueError()
            request = parse_request(data)
        except (UnicodeError, ValueError, KeyError, OSError):
            return error("400 Bad Request", "invalid_request", "Invalid JSON request.")
        try:
            result = generate_fn(request)
            if path.endswith("/bundle"):
                return respond("200 OK", build_bundle(result), "application/zip",
                               [("Content-Disposition", 'attachment; filename="animation.zip"')])
            return respond("200 OK", json_bytes(result))
        except Exception as exc:
            code = getattr(exc, "code", "")
            if isinstance(code, str) and code in _ERRORS:
                status, message = _ERRORS[code]
                return error(status, code, message)
            return error("500 Internal Server Error", "internal_error", "Generation failed.")

    return app
