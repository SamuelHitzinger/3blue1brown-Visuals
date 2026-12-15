"""Strict structured-output contracts shared by API generation stages."""


def obj(properties):
    return {"type": "object", "properties": properties, "required": list(properties), "additionalProperties": False}


TEXT = {"type": "string"}
NUMBER = {"type": "number"}
TEXTS = {"type": "array", "items": TEXT}
CUE = obj({"action": TEXT, "phrase": TEXT, "fraction": NUMBER})
BEAT = obj({"id": TEXT, "narration": TEXT, "visual": TEXT, "objects": TEXTS,
            "teaches": TEXTS, "requires": TEXTS,
            "dimension": {"type": "string", "enum": ["2d", "3d", "high-d", "physical", "diagram"]},
            "delivery": TEXT, "pause_after": NUMBER, "duration_seconds": NUMBER,
            "cues": {"type": "array", "items": CUE}})
FILM = obj({"title": TEXT, "audience": TEXT, "assumed": TEXTS,
            "sources": {"type": "array", "items": obj({"id": TEXT, "coverage": TEXTS})},
            "concepts": {"type": "array", "items": obj({"id": TEXT, "requires": TEXTS})},
            "beats": {"type": "array", "items": BEAT}})
PLAN = obj({"film": FILM, "explanation_audit": obj({"coverage": TEXTS, "prerequisites": TEXTS,
                                                   "scope_limits": TEXTS, "pacing_rationale": TEXT})})
WRITER = obj({"animation_code": TEXT, "scene_class": TEXT,
              "renderer": {"type": "string", "enum": ["opengl", "cairo"]}})
REVIEW = obj({"verdict": {"type": "string", "enum": ["pass", "revise"]},
              "issues": {"type": "array", "items": obj({"severity": {"type": "string", "enum": ["minor", "major", "critical"]},
                                                           "location": TEXT, "problem": TEXT, "fix": TEXT})},
              "strengths": TEXTS})


class BackendError(RuntimeError):
    """Public error with a stable code and intentionally sanitized message."""

    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def validate_shape(value, schema, path="result"):
    """Validate our deliberately small JSON-schema subset without a dependency."""
    kind = schema["type"]
    valid = {"object": isinstance(value, dict), "array": isinstance(value, list),
             "string": isinstance(value, str), "number": type(value) in (int, float)}[kind]
    if not valid:
        return [f"{path}: expected {kind}"]
    if "enum" in schema and value not in schema["enum"]:
        return [f"{path}: unsupported value"]
    errors = []
    if kind == "object":
        for key in schema["required"]:
            if key not in value:
                errors.append(f"{path}.{key}: missing")
        if set(value) - set(schema["properties"]):
            errors.append(f"{path}: unexpected fields")
        for key, subschema in schema["properties"].items():
            if key in value:
                errors.extend(validate_shape(value[key], subschema, f"{path}.{key}"))
    elif kind == "array":
        for i, item in enumerate(value):
            errors.extend(validate_shape(item, schema["items"], f"{path}[{i}]"))
    return errors
