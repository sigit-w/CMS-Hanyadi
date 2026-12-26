#!/usr/bin/env python3
"""Generate PDF Flow Bisnis Proses dari docs/flow-bisnis-proses.md.

Memakai ulang parser Markdown subset dari generate-cms-guide-pdf.py
(heading, paragraf, daftar, tabel pipe, bold, code, link) via importlib.
Output: reff/FLOW-BISNIS-PROSES-BIMBEL.pdf (folder reff bersifat lokal).
"""
import importlib.util
import pathlib
from datetime import date

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
MD_PATH = ROOT / "docs" / "flow-bisnis-proses.md"
OUT_PATH = ROOT / "reff" / "FLOW-BISNIS-PROSES-BIMBEL.pdf"

spec = importlib.util.spec_from_file_location(
    "cms_guide_pdf", HERE / "generate-cms-guide-pdf.py"
)
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
parse_markdown = mod.parse_markdown


def build():
    text = MD_PATH.read_text()
    styles = getSampleStyleSheet()
    s_title = ParagraphStyle("Title2", parent=styles["Title"], fontSize=24, leading=30, alignment=TA_LEFT)
    s_h1 = ParagraphStyle("H1", parent=styles["Heading1"], fontSize=16, leading=20, spaceBefore=14, spaceAfter=8)
    s_h2 = ParagraphStyle("H2", parent=styles["Heading2"], fontSize=12.5, leading=16, spaceBefore=12, spaceAfter=4)
    s_h3 = ParagraphStyle("H3", parent=styles["Heading3"], fontSize=11, leading=14, spaceBefore=10, spaceAfter=3)
    s_body = ParagraphStyle("Body", parent=styles["BodyText"], fontSize=10, leading=14.5)
    s_cell = ParagraphStyle("Cell", parent=s_body, fontSize=8.5, leading=11)
    s_cell_h = ParagraphStyle("CellH", parent=s_cell, textColor=colors.white, fontName="Helvetica-Bold")

    story = parse_markdown(text, (s_title, s_h1, s_h2, s_h3, s_body, s_cell, s_cell_h))
    story.insert(1, Paragraph(f"Dibuat {date.today().isoformat()} · Hanyadi Virtual Office &amp; Bank Soal", s_body))
    story.insert(2, Spacer(1, 4))

    def header_footer(canvas, doc):
        canvas.saveState()
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(colors.HexColor("#64748b"))
        canvas.drawString(15 * mm, 282 * mm, "Flow Bisnis Proses — Sistem Bimbel & Tryout")
        canvas.drawRightString(195 * mm, 282 * mm, "Bank Soal")
        canvas.drawCentredString(105 * mm, 12 * mm, f"Halaman {doc.page}")
        canvas.restoreState()

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    doc = SimpleDocTemplate(
        str(OUT_PATH),
        pagesize=A4,
        leftMargin=15 * mm,
        rightMargin=15 * mm,
        topMargin=20 * mm,
        bottomMargin=16 * mm,
        title="Flow Bisnis Proses — Sistem Bimbel & Tryout Bank Soal",
        author="Hanyadi Virtual Office & Bank Soal",
    )
    doc.build(story, onFirstPage=header_footer, onLaterPages=header_footer)
    print(f"PDF flow bisnis dibuat: {OUT_PATH} ({OUT_PATH.stat().st_size/1024:.0f} KB)")


if __name__ == "__main__":
    build()
