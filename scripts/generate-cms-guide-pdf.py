#!/usr/bin/env python3
"""Generate PDF Panduan Penggunaan Dashboard CMS dari docs/panduan-dashboard-cms.md.

Parser Markdown subset: heading (#..####), paragraf, daftar bullet/nomor,
tabel pipe, **bold**, `code`, dan [teks](url). Memakai reportlab.
Output: backend-agent/openapi/panduan-cms.pdf (disajikan lewat
GET /api/v1/docs/panduan-cms.pdf dengan permission docs.read).
"""
import pathlib
import re
from datetime import date

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    HRFlowable,
    ListFlowable,
    ListItem,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

ROOT = pathlib.Path(__file__).resolve().parent.parent
MD_PATH = ROOT / "docs" / "panduan-dashboard-cms.md"
OUT_PATH = ROOT / "backend-agent" / "openapi" / "panduan-cms.pdf"


def inline(text):
    text = (
        str(text)
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )
    text = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r"\1 (\2)", text)
    text = re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", text)
    text = re.sub(r"`([^`]+)`", r'<font face="Courier">\1</font>', text)
    return text


def parse_markdown(text, styles):
    s_title, s_h1, s_h2, s_h3, s_body, s_cell, s_cell_h = styles
    story = []
    lines = text.splitlines()
    i = 0
    while i < len(lines):
        line = lines[i].rstrip()
        stripped = line.strip()
        if not stripped:
            i += 1
            continue
        if stripped == "---":
            story.append(Spacer(1, 4))
            story.append(HRFlowable(width="100%", thickness=0.6, color=colors.HexColor("#cbd5e1")))
            story.append(Spacer(1, 4))
            i += 1
            continue
        m = re.match(r"^(#{1,4})\s+(.*)$", stripped)
        if m:
            level = len(m.group(1))
            content = inline(m.group(2))
            if level == 1:
                story.append(Paragraph(content, s_title))
            elif level == 2:
                story.append(Paragraph(content, s_h1))
            elif level == 3:
                story.append(Paragraph(content, s_h2))
            else:
                story.append(Paragraph(content, s_h3))
            i += 1
            continue
        if stripped.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                if not all(re.fullmatch(r":?-{3,}:?", c) for c in cells):
                    rows.append(cells)
                i += 1
            if rows:
                ncols = max(len(r) for r in rows)
                widths = [175 * mm / ncols] * ncols if ncols else []
                table_rows = []
                for r_idx, row in enumerate(rows):
                    style = s_cell_h if r_idx == 0 else s_cell
                    table_rows.append([Paragraph(inline(c), style) for c in row])
                table = Table(table_rows, colWidths=widths, repeatRows=1)
                table.setStyle(TableStyle([
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e40af")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 4),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                    ("TOPPADDING", (0, 0), (-1, -1), 3),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
                ]))
                story.append(table)
                story.append(Spacer(1, 6))
            continue
        bullet = re.match(r"^[-*]\s+(.*)$", stripped)
        numbered = re.match(r"^\d+\.\s+(.*)$", stripped)
        if bullet or numbered:
            items = []
            pattern = bullet and r"^[-*]\s+(.*)$" or r"^\d+\.\s+(.*)$"
            while i < len(lines):
                m = re.match(pattern, lines[i].strip())
                if not m:
                    break
                items.append(ListItem(Paragraph(inline(m.group(1)), s_body)))
                i += 1
            story.append(ListFlowable(
                items,
                bulletType="bullet" if bullet else "1",
                leftIndent=12,
                bulletFontSize=9,
            ))
            story.append(Spacer(1, 4))
            continue
        # paragraf: gabungkan baris berurutan sampai blok kosong/heading/list/tabel
        para_lines = [stripped]
        i += 1
        while i < len(lines):
            nxt = lines[i].strip()
            if not nxt or nxt.startswith("#") or nxt.startswith("|") or nxt == "---":
                break
            if re.match(r"^[-*]\s+", nxt) or re.match(r"^\d+\.\s+", nxt):
                break
            para_lines.append(nxt)
            i += 1
        story.append(Paragraph(inline(" ".join(para_lines)), s_body))
        story.append(Spacer(1, 4))
    return story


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
        canvas.drawString(15 * mm, 282 * mm, "Panduan Penggunaan Dashboard CMS")
        canvas.drawRightString(195 * mm, 282 * mm, "Bank Soal CMS")
        canvas.drawCentredString(105 * mm, 12 * mm, f"Halaman {doc.page}")
        canvas.restoreState()

    doc = SimpleDocTemplate(
        str(OUT_PATH),
        pagesize=A4,
        leftMargin=15 * mm,
        rightMargin=15 * mm,
        topMargin=20 * mm,
        bottomMargin=16 * mm,
        title="Panduan Penggunaan Dashboard CMS — Bank Soal",
        author="Hanyadi Virtual Office & Bank Soal",
    )
    doc.build(story, onFirstPage=header_footer, onLaterPages=header_footer)
    print(f"PDF panduan dibuat: {OUT_PATH} ({OUT_PATH.stat().st_size/1024:.0f} KB)")


if __name__ == "__main__":
    build()
