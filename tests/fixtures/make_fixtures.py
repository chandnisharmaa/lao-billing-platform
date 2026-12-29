"""Builds the test documents from truth.json with tools unrelated to this project.

Run from this folder: python3 make_fixtures.py
Needs python-docx, openpyxl, reportlab, pillow and LibreOffice. The outputs are committed, so
this only has to run again when truth.json changes.
"""
import csv, json, subprocess, datetime as dt
from pathlib import Path
import docx, openpyxl
from docx.shared import Cm
from openpyxl.styles import Alignment, Font
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.pdfgen import canvas
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
T = json.loads((HERE / "truth.json").read_text(encoding="utf-8"))
E = T["entries"]
HEAD = ["Date", "Lawyer", "From", "To", "Hours", "Description of Services"]

def ampm(t):
    if not t: return ""
    h, m = map(int, t.split(":"))
    return f"{h % 12 or 12}:{m:02d} {'a.m.' if h < 12 else 'p.m.'}"

def long_date(d): 
    x = dt.date.fromisoformat(d); return f"{x:%B} {x.day}, {x.year}"

def rows(date=lambda d: d, time=ampm):
    return [[date(e["date"]), e["timekeeper"], time(e["start"]), time(e["end"]), f'{e["hours"]:.1f}', e["description"]] for e in E]

# CSV: comma, UTF-8, title block and total row
with open(HERE / "log.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["Docket report"]); w.writerow([]); w.writerow(HEAD); w.writerows(rows())
    w.writerow(["Total", "", "", "", T["total"], ""])

# CSV as older Windows software writes it: semicolons, Windows-1252, day first, 24-hour, hours as h:mm
def hmm(h): return f"{int(h)}:{round((h % 1) * 60):02d}"
with open(HERE / "log-windows.csv", "w", newline="", encoding="cp1252") as f:
    w = csv.writer(f, delimiter=";")
    w.writerow(["DATE", "SOLICITOR #", "START", "END", "DURATION", "PARTICULARS"])
    for e in E:
        d = dt.date.fromisoformat(e["date"])
        w.writerow([f"{d:%d/%m/%Y}", e["timekeeper"], e["start"] or "", e["end"] or "", hmm(e["hours"]), e["description"]])

# XLSX: real dates, real times, a second sheet that is not a log
wb = openpyxl.Workbook(); ws = wb.active; ws.title = "Dockets"
ws.append(["Work log, file 2025-0148"]); ws.append([]); ws.append(HEAD)
for e in E:
    t = lambda v: dt.time.fromisoformat(v) if v else None
    ws.append([dt.date.fromisoformat(e["date"]), e["timekeeper"], t(e["start"]), t(e["end"]), e["hours"], e["description"]])
for r in range(4, 4 + len(E)):
    ws.cell(r, 1).number_format = "mmm d, yyyy"; ws.cell(r, 3).number_format = "h:mm AM/PM"; ws.cell(r, 4).number_format = "h:mm AM/PM"
    ws.cell(r, 5).number_format = "0.0"; ws.cell(r, 6).alignment = Alignment(wrap_text=True)
ws.append(["Total", None, None, None, f"=SUM(E4:E{3+len(E)})"])
for col, width in zip("ABCDEF", (13, 11, 11, 11, 7, 58)): ws.column_dimensions[col].width = width
for c in ws[3]: c.font = Font(bold=True)
ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0; ws.sheet_properties.pageSetUpPr = openpyxl.worksheet.properties.PageSetupProperties(fitToPage=True)
notes = wb.create_sheet("Contacts"); notes.append(["Name", "Phone"]); notes.append(["Registry", "555-0100"])
wb.save(HERE / "log.xlsx")

# DOCX with a table
d = docx.Document(); d.add_heading("Docket", 1); d.add_paragraph("File 2025-0148. Prepared for review.")
t = d.add_table(rows=1, cols=6); t.style = "Table Grid"; t.autofit = False
for c, h in zip(t.rows[0].cells, HEAD): c.text = h
for r in rows(long_date):
    cells = t.add_row().cells
    for c, v in zip(cells, r): c.text = v
for row in t.rows:
    for c, w in zip(row.cells, (2.6, 1.9, 2.0, 2.0, 1.4, 7.0)): c.width = Cm(w)
d.save(HERE / "log-table.docx")

# DOCX as running text, one paragraph for each entry
d = docx.Document(); d.add_heading("Docket", 1)
for e in E:
    span = f" ({ampm(e['start'])} to {ampm(e['end'])})" if e["start"] else ""
    d.add_paragraph(f"{long_date(e['date'])}: {e['description']}{span} {e['hours']:.1f} hrs")
d.save(HERE / "log-prose.docx")

# PDF drawn by ReportLab: wrapped cells, repeated heading, page footers, right-aligned hours
styles = getSampleStyleSheet(); cell = ParagraphStyle("c", parent=styles["Normal"], fontSize=9, leading=11)
def footer(c, doc):
    c.setFont("Helvetica", 8); c.drawString(72, 36, "Docket report, file 2025-0148"); c.drawRightString(540, 36, f"Page {doc.page} of 2")
doc = SimpleDocTemplate(str(HERE / "log.pdf"), pagesize=(letter[0], 420), topMargin=54, bottomMargin=60, title="Docket report")
data = [HEAD] + [[*r[:5], Paragraph(r[5], cell)] for r in rows()] + [["Total", "", "", "", f'{T["total"]:.1f}', ""]]
table = Table(data, colWidths=[58, 52, 58, 58, 36, 206], repeatRows=1)
table.setStyle(TableStyle([("FONTSIZE", (0, 0), (-1, -1), 9), ("VALIGN", (0, 0), (-1, -1), "TOP"), ("ALIGN", (4, 0), (4, -1), "RIGHT"), ("LINEBELOW", (0, 0), (-1, -1), 0.4, "#999999")]))
doc.build([Paragraph("Docket report", styles["Title"]), Paragraph("Lawyer: A. B., file 2025-0148", styles["Normal"]), Spacer(1, 8), table], onFirstPage=footer, onLaterPages=footer)

# PDFs made by LibreOffice from the Word and Excel files (Excel aligns cells to the bottom)
for src, out in (("log-table.docx", "log-from-word.pdf"), ("log.xlsx", "log-from-excel.pdf")):
    subprocess.run(["soffice", "--headless", "--convert-to", "pdf", "--outdir", "/tmp/fx", str(HERE / src)], check=True, capture_output=True)
    (HERE / out).write_bytes((Path("/tmp/fx") / (Path(src).stem + ".pdf")).read_bytes())

# A scan: a picture of a page with no text layer
img = Image.new("L", (850, 1100), 255); draw = ImageDraw.Draw(img)
for i, r in enumerate(rows()): draw.text((60, 80 + i * 60), " ".join(r)[:110], fill=0)
img.save(HERE / "scan.pdf", "PDF", resolution=100)

# Password-protected PDF
c = canvas.Canvas(str(HERE / "locked.pdf"), encrypt="secret"); c.drawString(72, 700, "Locked docket"); c.save()

# Awkward but common habits: blank repeated dates, minutes, a stray note, missing values
with open(HERE / "log-messy.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["Date", "Work done", "Time", "Fee"])
    w.writerows([
        ["03/04/2026", "Trial prep", "3.5", ""],
        ["", "Voicemail left for client", "10 minutes", ""],
        ["04/04/2026", "Review file", "0.25", ""],
        ["04/04/2026", "Review file", "0.25", ""],
        ["", "Remember to ask about pension", "", ""],
        ["05/04/2026", "", "1.0", ""],
        ["", "Call with client", "", ""],
        ["06/04/2026", "Parking at courthouse", "", "$18.00"],
        ["Subtotal", "", "5.2", "$18.00"],
    ])
print("built")
