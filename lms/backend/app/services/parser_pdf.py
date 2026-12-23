"""
Parses .pdf files into the same {sections, html_content, raw_text} shape
as docx and tex parsers, feeding the chapter renderer and ChromaDB RAG index.

Strategy:
  1. Extract text page by page using pypdf.
  2. Detect section headings using regex heuristics (e.g., "Chapter 1", "1. Introduction", "Section A", ALL-CAPS titles).
  3. Format body paragraphs into clean HTML fragments, preserving KaTeX-compatible math delimiters ($...$, $$...$$) if authored in the PDF.
  4. Build section tree: [{"heading": heading, "level": level, "content_html": ..., "content_text": ...}]
"""

import re
from typing import List, Dict
from pypdf import PdfReader

HEADING_RE = re.compile(
    r"^(chapter\s+\d+|section\s+\d+|\d+(\.\d+)*\.?\s+[A-Z0-9\s]{3,60}|[A-Z0-9\s]{4,50})$",
    re.IGNORECASE,
)
NUMBERED_HEADING_RE = re.compile(r"^\d+(\.\d+)*\.?\s+[A-Z0-9]")


def escape_html(text: str) -> str:
    return (
        text.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )


def paragraphs_to_html(text: str) -> str:
    paras = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    html_parts = []
    for p in paras:
        cleaned_para = escape_html(p)
        # Restore literal math delimiters if present
        cleaned_para = re.sub(r"&lt;\$&gt;", "$", cleaned_para)
        html_parts.append(f"<p>{cleaned_para}</p>")
    return "\n".join(html_parts)


def parse_pdf(file_path: str) -> Dict:
    """Returns {sections: [...], html_content: str, raw_text: str}"""
    reader = PdfReader(file_path)
    page_texts: List[str] = []

    for page in reader.pages:
        txt = page.extract_text() or ""
        if txt.strip():
            page_texts.append(txt)

    full_text = "\n\n".join(page_texts)

    if not full_text.strip():
        return {
            "sections": [{"heading": "Introduction", "level": 1, "content_html": "<p>No text content extracted from PDF.</p>", "content_text": ""}],
            "html_content": "<p>No text content extracted from PDF.</p>",
            "raw_text": "",
        }

    # Split lines and identify potential section headings
    lines = [line.strip() for line in full_text.splitlines() if line.strip()]
    sections: List[Dict] = []
    current_heading = "Introduction"
    current_level = 1
    current_lines: List[str] = []

    for line in lines:
        is_heading = False
        level = 2

        if len(line) < 80 and HEADING_RE.match(line):
            is_heading = True
            if line.lower().startswith("chapter"):
                level = 1
        elif len(line) < 80 and NUMBERED_HEADING_RE.match(line):
            is_heading = True
            level = 2

        if is_heading:
            # Flush existing section
            if current_lines or not sections:
                body_raw = "\n".join(current_lines)
                html_body = paragraphs_to_html(body_raw)
                sections.append({
                    "heading": current_heading,
                    "level": current_level,
                    "content_html": html_body,
                    "content_text": body_raw,
                })
            current_heading = line
            current_level = level
            current_lines = []
        else:
            current_lines.append(line)

    # Flush final section
    if current_lines or not sections:
        body_raw = "\n".join(current_lines)
        html_body = paragraphs_to_html(body_raw)
        sections.append({
            "heading": current_heading,
            "level": current_level,
            "content_html": html_body,
            "content_text": body_raw,
        })

    # Assemble html_content and raw_text
    html_parts = []
    raw_parts = []

    for sec in sections:
        heading_tag = f'<h{min(sec["level"]+1, 6)} class="chapter-heading">{escape_html(sec["heading"])}</h{min(sec["level"]+1, 6)}>'
        html_parts.append(heading_tag)
        if sec["content_html"]:
            html_parts.append(sec["content_html"])
        raw_parts.append(sec["heading"])
        if sec["content_text"]:
            raw_parts.append(sec["content_text"])

    return {
        "sections": sections,
        "html_content": "\n".join(html_parts),
        "raw_text": "\n".join(raw_parts),
    }
