"""Deterministic and safe rendering checks for image-note TeX output."""

from __future__ import annotations

from app.tex import TEX_TEMPLATE_DESCRIPTION, render_tex_document
from app.vision import Ambiguity, MathBlock, TranscriptionResult, TranscriptionSection


def test_renderer_produces_complete_stem_tex_with_escaped_prose() -> None:
    result = TranscriptionResult(
        source_transcription="Energy is 50% of m_c^2 & depends on #1.",
        outline=["Mechanics"],
        sections=[TranscriptionSection(heading="Work & energy", content="Use x_1.")],
        math_blocks=[MathBlock(source=r"E = m c^2")],
        ambiguities=[],
        confidence=0.9,
    )

    tex = render_tex_document(result)

    assert tex.startswith(r"\documentclass")
    assert tex.endswith("\\end{document}\n")
    assert r"50\%" in tex
    assert r"m\_c\textasciicircum{}2 \&" in tex
    assert "\\[\nE = m c^2\n\\]" in tex
    assert "Generated study aids" not in tex
    assert "allowlist" in TEX_TEMPLATE_DESCRIPTION


def test_renderer_marks_uncertain_and_unsafe_math_for_review() -> None:
    result = TranscriptionResult(
        source_transcription="A calculation.",
        outline=[],
        sections=[],
        math_blocks=[MathBlock(source=r"\input{secrets}")],
        ambiguities=[Ambiguity(description="Exponent is faint.", location="line 2")],
        confidence=0.4,
        uncertainty="The denominator may be 7.",
        generated_study_suggestions=["Explain dimensional analysis."],
    )

    tex = render_tex_document(result)

    assert "unsupported or unsafe equation was omitted" in tex
    assert r"\input" not in tex
    assert "Review needed" in tex
    assert "Generated study aids (not original notes)" in tex


def test_renderer_keeps_malformed_input_as_a_review_document() -> None:
    tex = render_tex_document({"confidence": "not-a-number"})

    assert tex.startswith(r"\documentclass")
    assert "malformed and requires review" in tex
    assert tex.endswith("\\end{document}\n")
