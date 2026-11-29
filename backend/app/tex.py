"""Deterministic, constrained LaTeX rendering for validated note transcriptions."""

from __future__ import annotations

import re
from collections.abc import Mapping
from typing import Any

from pydantic import ValidationError

from app.vision import TranscriptionResult


TEX_TEMPLATE_DESCRIPTION = (
    "A self-contained article using only article, amsmath, and geometry; all "
    "dynamic prose is escaped and math is limited to an allowlist."
)

_ALLOWED_MATH_COMMANDS = {
    "alpha",
    "beta",
    "gamma",
    "delta",
    "epsilon",
    "theta",
    "lambda",
    "mu",
    "pi",
    "sigma",
    "phi",
    "omega",
    "Delta",
    "Gamma",
    "Lambda",
    "Pi",
    "Sigma",
    "Phi",
    "Omega",
    "cdot",
    "circ",
    "div",
    "frac",
    "geq",
    "infty",
    "leq",
    "left",
    "neq",
    "partial",
    "pm",
    "rightarrow",
    "sqrt",
    "sum",
    "times",
    "to",
    "vec",
}
_MATH_COMMAND = re.compile(r"\\([A-Za-z]+)")
_ALLOWED_MATH_CHARACTERS = set(
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
    " +-*/=()[]{}<>.,:;|!^_"
)


def escape_tex_text(value: str) -> str:
    """Escape all TeX-significant characters in untrusted prose."""
    replacements = {
        "\\": r"\textbackslash{}",
        "{": r"\{",
        "}": r"\}",
        "$": r"\$",
        "&": r"\&",
        "%": r"\%",
        "#": r"\#",
        "_": r"\_",
        "^": r"\textasciicircum{}",
        "~": r"\textasciitilde{}",
    }
    return "".join(replacements.get(character, character) for character in value)


def _safe_math(value: str) -> str | None:
    """Allow a small mathematical subset, rejecting TeX control primitives."""
    if not value or any(character not in _ALLOWED_MATH_CHARACTERS and character != "\\" for character in value):
        return None
    index = 0
    depth = 0
    while index < len(value):
        character = value[index]
        if character == "\\":
            match = _MATH_COMMAND.match(value, index)
            if match is None or match.group(1) not in _ALLOWED_MATH_COMMANDS:
                return None
            index = match.end()
            continue
        if character == "{":
            depth += 1
        elif character == "}":
            depth -= 1
            if depth < 0:
                return None
        index += 1
    return value if depth == 0 else None


def _review_marker(message: str) -> str:
    return rf"\noindent\fbox{{\parbox{{0.95\linewidth}}{{\textbf{{Review needed:}} {escape_tex_text(message)}}}}}\par"


def _render_valid_result(result: TranscriptionResult) -> str:
    lines = [
        r"\documentclass[11pt]{article}",
        r"\usepackage[margin=1in]{geometry}",
        r"\usepackage{amsmath}",
        r"\begin{document}",
        r"\section*{Transcribed notes}",
        escape_tex_text(result.source_transcription),
        r"\par",
    ]
    if result.outline:
        lines.extend([r"\subsection*{Outline}", r"\begin{itemize}"])
        lines.extend(rf"\item {escape_tex_text(item)}" for item in result.outline)
        lines.append(r"\end{itemize}")
    for section in result.sections:
        lines.extend(
            [
                rf"\subsection*{{{escape_tex_text(section.heading)}}}",
                escape_tex_text(section.content),
                r"\par",
            ]
        )
    if result.math_blocks:
        lines.append(r"\subsection*{Equations and math}")
        for block in result.math_blocks:
            math = _safe_math(block.source)
            if math is None:
                lines.append(_review_marker("An unsupported or unsafe equation was omitted."))
                continue
            if block.display:
                lines.extend([r"\[", math, r"\]"])
            else:
                lines.append(rf"\( {math} \)")
    if result.ambiguities or result.uncertainty:
        lines.append(r"\subsection*{Review markers}")
        if result.uncertainty:
            lines.append(_review_marker(result.uncertainty))
        lines.extend(
            _review_marker(
                f"{ambiguity.location + ': ' if ambiguity.location else ''}{ambiguity.description}"
            )
            for ambiguity in result.ambiguities
        )
    lines.append(rf"\paragraph{{Transcription confidence}} {result.confidence:.0%}")
    if result.generated_study_suggestions:
        lines.extend(
            [
                r"\section*{Generated study aids (not original notes)}",
                r"\begin{itemize}",
            ]
        )
        lines.extend(
            rf"\item {escape_tex_text(suggestion)}"
            for suggestion in result.generated_study_suggestions
        )
        lines.append(r"\end{itemize}")
    lines.extend([r"\end{document}", ""])
    return "\n".join(lines)


def render_tex_document(data: TranscriptionResult | Mapping[str, Any]) -> str:
    """Render complete TeX and preserve malformed input as an explicit review item."""
    try:
        result = (
            data
            if isinstance(data, TranscriptionResult)
            else TranscriptionResult.model_validate(data)
        )
    except ValidationError:
        return "\n".join(
            [
                r"\documentclass[11pt]{article}",
                r"\begin{document}",
                r"\section*{Transcribed notes}",
                _review_marker("The transcription result was malformed and requires review."),
                r"\end{document}",
                "",
            ]
        )
    return _render_valid_result(result)


def extracted_text(result: TranscriptionResult) -> str:
    """Build plain text for future discovery work without implementing search."""
    parts = [result.source_transcription, *result.outline]
    parts.extend(f"{section.heading}\n{section.content}" for section in result.sections)
    parts.extend(block.source for block in result.math_blocks)
    return "\n\n".join(part.strip() for part in parts if part.strip())
