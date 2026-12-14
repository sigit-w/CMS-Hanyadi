#!/usr/bin/env python3
"""Generate PDF dokumentasi API dari backend-agent/openapi/openapi.yaml.

Memakai reportlab (apt: python3-reportlab). Output: backend-agent/openapi/openapi.pdf
Jalankan ulang setiap spesifikasi berubah agar PDF selalu sinkron dengan YAML.
"""
import pathlib
import textwrap
from datetime import date

import yaml
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    KeepTogether,
    ListFlowable,
    ListItem,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

ROOT = pathlib.Path(__file__).resolve().parent.parent
SPEC_PATH = ROOT / "backend-agent" / "openapi" / "openapi.yaml"
OUT_PATH = ROOT / "backend-agent" / "openapi" / "openapi.pdf"

METHOD_COLORS = {
    "GET": colors.HexColor("#15803d"),
    "POST": colors.HexColor("#0369a1"),
    "PUT": colors.HexColor("#b45309"),
    "PATCH": colors.HexColor("#7c3aed"),
    "DELETE": colors.HexColor("#b91c1c"),
}


def esc(text):
    return (
        str(text)
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )


def ref_name(ref):
    return str(ref).rsplit("/", 1)[-1]


def resolve(ref, components):
    parts = str(ref).split("/")
    node = components
    for part in parts[1:]:
        if not isinstance(node, dict) or part not in node:
            return {}
        node = node[part]
    return node


def schema_type(schema, components, depth=0):
    if not isinstance(schema, dict) or depth > 3:
        return ""
    if "$ref" in schema:
        return ref_name(schema["$ref"])
    if "oneOf" in schema:
        return " | ".join(schema_type(s, components, depth + 1) for s in schema["oneOf"])
    if "anyOf" in schema:
        return " | ".join(schema_type(s, components, depth + 1) for s in schema["anyOf"])
    if "allOf" in schema:
        return " & ".join(schema_type(s, components, depth + 1) for s in schema["allOf"])
    base = schema.get("type", "")
    if schema.get("format"):
        base = f"{base}({schema['format']})"
    if "enum" in schema:
        values = ", ".join(str(v) for v in schema["enum"][:12])
        if len(schema["enum"]) > 12:
            values += ", …"
        return f"{base} enum[{values}]" if base else f"enum[{values}]"
    if base == "array" and "items" in schema:
        return f"array<{schema_type(schema['items'], components, depth + 1)}>"
    if base == "object" and "additionalProperties" in schema:
        return f"object<string,{schema_type(schema['additionalProperties'], components, depth + 1)}>"
    return base


def schema_properties(schema, components):
    if not isinstance(schema, dict):
        return []
    if "$ref" in schema:
        schema = resolve(schema["$ref"], components)
    if "allOf" in schema:
        merged = {}
        required = set()
        for sub in schema["allOf"]:
            for name, spec, req in schema_properties(sub, components):
                merged[name] = (spec, req)
        return [(name, spec, req) for name, (spec, req) in merged.items()]
    props = schema.get("properties") or {}
    required = set(schema.get("required") or [])
    return [
        (name, spec, name in required)
        for name, spec in props.items()
    ]


def truncate(text, limit=600):
    text = " ".join(str(text).split())
    if len(text) <= limit:
        return text
    return text[:limit].rsplit(" ", 1)[0] + " …"


def group_of(path):
    parts = [p for p in path.split("/") if p]
    if len(parts) >= 3 and parts[0] == "api" and parts[1] == "v1":
        return parts[2]
    return parts[0] if parts else "root"


def build():
    spec = yaml.safe_load(SPEC_PATH.read_text())
    info = spec.get("info") or {}
    components = spec.get("components") or {}
    paths = spec.get("paths") or {}

    styles = getSampleStyleSheet()
    sTitle = ParagraphStyle("Title2", parent=styles["Title"], fontSize=24, leading=30, alignment=TA_LEFT)
    sH1 = ParagraphStyle("H1", parent=styles["Heading1"], fontSize=16, leading=20, spaceBefore=14, spaceAfter=8)
    sH2 = ParagraphStyle("H2", parent=styles["Heading2"], fontSize=12.5, leading=16, spaceBefore=12, spaceAfter=4)
    sBody = ParagraphStyle("Body", parent=styles["BodyText"], fontSize=10, leading=14)
    sSmall = ParagraphStyle("Small", parent=sBody, fontSize=8.5, leading=11.5)
    sCell = ParagraphStyle("Cell", parent=sSmall, fontSize=8.5, leading=11)
    sCellH = ParagraphStyle("CellH", parent=sCell, textColor=colors.white, fontName="Helvetica-Bold")
    sMono = ParagraphStyle("Mono", parent=sSmall, fontName="Courier", fontSize=8.5, leading=11)

    def header_footer(canvas, doc):
        canvas.saveState()
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(colors.HexColor("#64748b"))
        canvas.drawString(15 * mm, 282 * mm, f"{info.get('title', 'API')} — v{info.get('version', '')}")
        canvas.drawRightString(195 * mm, 282 * mm, "Dokumentasi API (OpenAPI)")
        canvas.drawCentredString(105 * mm, 12 * mm, f"Halaman {doc.page}")
        canvas.restoreState()

    doc = SimpleDocTemplate(
        str(OUT_PATH),
        pagesize=A4,
        leftMargin=15 * mm,
        rightMargin=15 * mm,
        topMargin=20 * mm,
        bottomMargin=16 * mm,
        title=f"{info.get('title', 'API')} — Dokumentasi API",
        author="Hanyadi Virtual Office & Bank Soal",
    )
    story = []

    story.append(Paragraph(esc(info.get("title", "Dokumentasi API")), sTitle))
    story.append(Paragraph(f"Versi {esc(info.get('version', '-'))} · Dibuat {date.today().isoformat()}", sBody))
    story.append(Spacer(1, 6))
    if info.get("description"):
        for para in str(info["description"]).split("\n\n"):
            story.append(Paragraph(esc(para.strip()), sBody))
            story.append(Spacer(1, 4))

    servers = spec.get("servers") or []
    if servers:
        story.append(Paragraph("Server", sH1))
        rows = [[Paragraph("URL", sCellH), Paragraph("Keterangan", sCellH)]]
        for server in servers:
            rows.append([
                Paragraph(esc(server.get("url", "")), sMono),
                Paragraph(esc(server.get("description", "")), sCell),
            ])
        story.append(styled_table(rows, [70 * mm, 105 * mm]))

    story.append(Paragraph("Autentikasi & Otorisasi (RBAC)", sH1))
    story.append(Paragraph(
        "API memakai autentikasi sesi berbasis cookie (`cookieAuth`). Hak akses diatur "
        "per permission (RBAC); guard backend bersifat granular per operasi CRUD dengan "
        "fallback payung lama, misalnya <font face=\"Courier\">authorizeAny('mapels.create', 'mapels.manage')</font>.",
        sBody,
    ))
    rbac = info.get("x-rbac-matrix")
    if rbac:
        story.append(Spacer(1, 4))
        for line in str(rbac).strip().split("\n"):
            story.append(Paragraph(esc(line), sSmall))

    story.append(Paragraph("Daftar Isi Endpoint per Kelompok", sH1))
    groups = {}
    for path in paths:
        groups.setdefault(group_of(path), []).append(path)
    toc_items = []
    for group in sorted(groups):
        toc_items.append(ListItem(Paragraph(f"<b>{esc(group)}</b> — {len(groups[group])} path", sBody)))
    story.append(ListFlowable(toc_items, bulletType="bullet", leftIndent=10))

    story.append(PageBreak())

    current_group = None
    for path, ops in paths.items():
        group = group_of(path)
        if group != current_group:
            current_group = group
            story.append(Paragraph(f"Grup: {esc(group)}", sH1))
        for method, op in (ops or {}).items():
            if method == "parameters" or not isinstance(op, dict):
                continue
            method_upper = method.upper()
            color = METHOD_COLORS.get(method_upper, colors.black)
            title = (
                f'<font color="{color.hexval()}"><b>{esc(method_upper)}</b></font> '
                f'<font face="Courier">{esc(path)}</font>'
            )
            block = [Paragraph(title, sH2)]
            if op.get("summary"):
                block.append(Paragraph(f"<b>{esc(op['summary'])}</b>", sBody))
            if op.get("description"):
                block.append(Paragraph(esc(truncate(op["description"], 900)), sSmall))

            params = []
            for param in op.get("parameters") or []:
                if isinstance(param, dict) and "$ref" in param:
                    param = resolve(param["$ref"], components)
                if not isinstance(param, dict):
                    continue
                schema = param.get("schema") or {}
                params.append({
                    "name": param.get("name", "?"),
                    "where": param.get("in", "?"),
                    "required": param.get("required", False),
                    "type": schema_type(schema, components),
                    "desc": param.get("description", ""),
                })
            if params:
                rows = [[
                    Paragraph("Parameter", sCellH),
                    Paragraph("Posisi", sCellH),
                    Paragraph("Wajib", sCellH),
                    Paragraph("Tipe", sCellH),
                    Paragraph("Keterangan", sCellH),
                ]]
                for p in params:
                    rows.append([
                        Paragraph(esc(p["name"]), sMono),
                        Paragraph(esc(p["where"]), sCell),
                        Paragraph("Ya" if p["required"] else "Tidak", sCell),
                        Paragraph(esc(p["type"]), sMono),
                        Paragraph(esc(truncate(p["desc"], 220)), sCell),
                    ])
                block.append(Spacer(1, 3))
                block.append(styled_table(rows, [32 * mm, 18 * mm, 14 * mm, 42 * mm, 69 * mm]))

            request_body = op.get("requestBody") or {}
            content = request_body.get("content") or {}
            for content_type, media in content.items():
                schema = (media or {}).get("schema") or {}
                props = schema_properties(schema, components)
                block.append(Paragraph(f"Body permintaan ({esc(content_type)})", sSmall))
                if props:
                    rows = [[
                        Paragraph("Field", sCellH),
                        Paragraph("Wajib", sCellH),
                        Paragraph("Tipe", sCellH),
                        Paragraph("Keterangan", sCellH),
                    ]]
                    for name, spec_schema, required in props:
                        rows.append([
                            Paragraph(esc(name), sMono),
                            Paragraph("Ya" if required else "Tidak", sCell),
                            Paragraph(esc(schema_type(spec_schema, components)), sMono),
                            Paragraph(esc(truncate((spec_schema or {}).get("description", ""), 200)), sCell),
                        ])
                    block.append(styled_table(rows, [38 * mm, 14 * mm, 48 * mm, 75 * mm]))
                else:
                    block.append(Paragraph(esc(schema_type(schema, components) or "(tidak terdefinisi)"), sMono))

            responses = op.get("responses") or {}
            if responses:
                lines = []
                for code, resp in responses.items():
                    desc = ""
                    if isinstance(resp, dict):
                        if "$ref" in resp:
                            resp = resolve(resp["$ref"], components)
                        desc = resp.get("description", "")
                    lines.append(f"<b>{esc(code)}</b> — {esc(truncate(desc, 260))}")
                block.append(Paragraph("Respons: " + "<br/>".join(lines), sSmall))

            story.append(KeepTogether(block))
            story.append(Spacer(1, 8))

    doc.build(story, onFirstPage=header_footer, onLaterPages=header_footer)
    print(f"PDF dibuat: {OUT_PATH} ({OUT_PATH.stat().st_size/1024:.0f} KB)")

    # Salin juga ke folder publik frontend agar dapat diunduh dari domain CMS
    # (https://cms.hanyadi.web.id/openapi.pdf setelah frontend di-build ulang).
    import shutil

    public_copy = ROOT / "frontend-agent" / "public" / "openapi.pdf"
    shutil.copy2(OUT_PATH, public_copy)
    print(f"PDF juga disalin ke: {public_copy}")


def styled_table(rows, widths):
    table = Table(rows, colWidths=widths, repeatRows=1)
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
    return table


if __name__ == "__main__":
    build()
