"""Generate source bundles or run a loopback development WSGI server."""

import argparse
import ipaddress
import os
from pathlib import Path
import sys
from wsgiref.simple_server import make_server

from .artifacts import artifact_files, build_bundle
from .http import MAX_REQUEST_BYTES, create_app, parse_request


def _generate(request):
    from .pipeline import generate
    return generate(request)


def _loopback(host):
    if host.lower() == "localhost":
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def main(argv=None):
    parser = argparse.ArgumentParser(description="OpenAI backend for explanation animation source generation")
    commands = parser.add_subparsers(dest="command", required=True)
    generate = commands.add_parser("generate", help="Generate source and JSON artifacts; do not execute source")
    generate.add_argument("--request", required=True, type=Path)
    generate.add_argument("--output", required=True, type=Path)
    serve = commands.add_parser("serve", help="Run a development server; use a production WSGI server for deployment")
    serve.add_argument("--host", default="127.0.0.1")
    serve.add_argument("--port", default=8000, type=int)
    args = parser.parse_args(argv)
    try:
        if args.command == "serve":
            token = os.environ.get("EXPLANATION_BACKEND_TOKEN", "")
            if not _loopback(args.host) and not token:
                print("Non-loopback serving requires EXPLANATION_BACKEND_TOKEN.", file=sys.stderr)
                return 1
            if not 1 <= args.port <= 65535:
                print("Port must be between 1 and 65535.", file=sys.stderr)
                return 1
            with make_server(args.host, args.port, create_app(token=token, allow_unauthenticated=_loopback(args.host) and not token)) as server:
                print(f"Development server listening on {args.host}:{args.port}; generation is synchronous.", flush=True)
                server.serve_forever()
            return 0
        if args.output.exists() and (not args.output.is_dir() or any(args.output.iterdir())):
            print("Output must be a new or empty directory; existing artifacts were not changed.", file=sys.stderr)
            return 1
        with args.request.open("rb") as handle:
            data = handle.read(MAX_REQUEST_BYTES + 1)
        if len(data) > MAX_REQUEST_BYTES:
            raise ValueError("Request exceeds 1 MiB")
        result = _generate(parse_request(data))
        files = artifact_files(result)
        bundle = build_bundle(result)
        args.output.mkdir(parents=True, exist_ok=True)
        for name, content in files.items():
            (args.output / name).write_bytes(content)
        (args.output / "animation.zip").write_bytes(bundle)
        print(f"Saved animation source and bundle to {args.output}")
        return 2 if result.get("status") == "needs_revision" else 0
    except KeyboardInterrupt:
        return 130
    except Exception as exc:
        code = getattr(exc, "code", "")
        safe_codes = {"invalid_request", "configuration_error", "invalid_plan", "invalid_response",
                      "api_http_error", "api_transport_error", "api_incomplete", "api_refusal"}
        label = code if isinstance(code, str) and code in safe_codes else "backend_error"
        print(f"Generation failed ({label}). Check request, configuration, and output permissions.", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
