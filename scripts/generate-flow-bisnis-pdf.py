#!/usr/bin/env python3
"""Generate PDF Flow Bisnis Proses dari docs/flow-bisnis-proses.md.

Memakai ulang parser Markdown subset dari generate-cms-guide-pdf.py
(heading, paragraf, daftar, tabel pipe, bold, code, link) via importlib.
Output: reff/FLOW-BISNIS-PROSES-BIMBEL.pdf (folder reff bersifat lokal).
"""
import importlib.util
import pathlib
import re
from datetime import date

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from PIL import Image as PILImage
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Spacer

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

    s_caption = ParagraphStyle(
        "Caption", parent=s_body, fontSize=8.5, leading=11.5,
        textColor=colors.HexColor("#475569"), alignment=1, spaceBefore=3, spaceAfter=10,
    )
    style_tuple = (s_title, s_h1, s_h2, s_h3, s_body, s_cell, s_cell_h)
    segments = re.split(r"(?m)^!\[([^\]]*)\]\(([^)]+)\)\s*$", text)
    story = []
    for idx, seg in enumerate(segments):
        if idx % 3 == 1:
            continue  # caption, ditangani bersama gambar
        if idx % 3 == 2:
            caption = segments[idx - 1]
            img_path = MD_PATH.parent / seg
            if img_path.exists():
                with PILImage.open(img_path) as im:
                    iw, ih = im.size
                width = 175 * mm
                height = width * ih / max(iw, 1)
                max_height = 150 * mm
                if height > max_height:
                    height = max_height
                    width = height * iw / max(ih, 1)
                story.append(Image(str(img_path), width=width, height=height))
                if caption:
                    story.append(Paragraph(caption, s_caption))
            else:
                story.append(Paragraph(f"[Gambar tidak ditemukan: {seg}]", s_body))
            continue
        if seg.strip():
            story.extend(parse_markdown(seg, style_tuple))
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
