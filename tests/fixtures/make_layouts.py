"""Makes the PDFs in tests/fixtures/layouts that hold more than a plain docket. All content is invented.

Run from this folder with reportlab installed: python3 make_layouts.py
"""
import json
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

OUT = 'layouts/'
truth = {}


def entry(date, hours, who, description):
    return dict(date=date, hours=hours, timekeeper=who, description=description)


def package():
    """A covering letter, a claim form, two dockets with their own headings, and a fee summary."""
    c = canvas.Canvas(OUT + 'package.pdf', pagesize=letter)

    def text(x, top, s, size=10):
        c.setFont('Helvetica', size)
        c.drawString(x, 792 - top, s)

    text(72, 80, 'January 9, 2026')
    text(72, 110, 'Legal Aid Ontario')
    text(72, 140, 'This account does not include any costs for work done, or time spent, by a person on a date')
    text(72, 153, 'before the certificate was issued. Hours are described in the dockets attached.')
    text(72, 190, 'M. Singh')
    c.showPage()
    for x, s in ((60, 'Description'), (300, 'Hours'), (360, 'Hourly Rate'), (450, 'Amount')):
        text(x, 90, s)
    for i, (a, b) in enumerate((('Review disclosure', '5.60'), ('Attend conference', '2.00'), ('Draft affidavit', '3.10'))):
        top = 110 + i * 16
        text(60, top, a), text(300, top, b), text(360, top, '126.35'), text(450, top, '100.00')
    c.showPage()
    dockets = [
        ('MS', [('Jan 20, 2026', 0.3, ['Various correspondence re next steps on', 'parenting motion']), ('Jan 21, 2026', 0.4, ['Draft letter to opposing counsel']), ('Jan 26, 2026', 1.5, ['Review answer; correspondence re', 'disclosure, 2025 tax return'])]),
        ('AB', [('Feb 2, 2026', 0.5, ['Prepare for conference']), ('Feb 9, 2026', 2.0, ['Attend case conference before', 'Justice Example; report to client'])]),
    ]
    rows = []
    months = {'Jan': '01', 'Feb': '02'}
    for who, entries in dockets:
        text(54, 60, 'Singh Law Office')
        for x, s in ((54, 'DATE'), (150, 'DESCRIPTION'), (452, 'HOURS'), (538, 'LAWYER')):
            text(x, 110, s, 9)
        top = 140
        for date, hours, lines in entries:
            text(54, top, date), text(452, top, f'{hours:.2f}'), text(538, top, who)
            for i, line in enumerate(lines):
                text(150, top + i * 13, line)
            top += 31 if len(lines) == 1 else 38
            m, d, y = date.replace(',', '').split()
            rows.append(entry(f'{y}-{months[m]}-{int(d):02d}', hours, who, ' '.join(lines)))
        text(150, top + 20, 'Totals'), text(452, top + 20, f'{sum(e[1] for e in entries):.2f}')
        text(54, top + 70, 'FEE SUMMARY')
        text(54, top + 90, 'Lawyer'), text(200, top + 90, 'Hours'), text(300, top + 90, 'Hourly Rate'), text(420, top + 90, 'Amount')
        text(54, top + 106, who), text(200, top + 106, f'{sum(e[1] for e in entries):.2f}'), text(300, top + 106, '$126.35'), text(420, top + 106, '$277.97')
        c.showPage()
    c.save()
    truth['package.pdf'] = rows


def name_first():
    """The lawyer's name comes before the date, and both pages have alike entries at the same height."""
    c = canvas.Canvas(OUT + 'name-first.pdf', pagesize=letter)
    rows = []
    for page in range(2):
        c.setFont('Helvetica', 10)
        for x, s in ((60, 'Lawyer'), (140, 'Date'), (230, 'Description'), (500, 'Hours')):
            c.drawString(x, 700, s)
        for i in range(6):
            date = f'2026-0{page + 3}-{10 + i}'
            y = 676 - i * 20
            c.drawString(60, y, 'AB'), c.drawString(140, y, date), c.drawString(230, y, 'Email to client'), c.drawString(500, y, '1')
            rows.append(entry(date, 1, 'AB', 'Email to client'))
        c.drawString(60, 40, f'Page {page + 1} of 2')
        c.showPage()
    c.save()
    truth['name-first.pdf'] = rows


def hours_by_lawyer():
    """Dates as 20260520, run together with the work, and an hours column for each lawyer."""
    c = canvas.Canvas(OUT + 'hours-by-lawyer.pdf', pagesize=letter)
    c.setFont('Helvetica', 9)
    for x, s in ((56, 'Date'), (100, 'Explanation'), (355, 'Lwyr'), (393, 'MS Hours'), (455, 'AB Hours')):
        c.drawString(x, 700, s)
    data = [('20260520', 'Initial review of application', 'MS', 1.2), ('20260525', 'Review emails re disclosure', 'AB', 0.2), ('20260527', 'Call with client; edit answer', 'MS', 4), ('20260528', 'Review notice of motion', 'AB', 0.6)]
    rows = []
    for i, (date, words, who, hours) in enumerate(data):
        y = 678 - i * 12
        c.drawString(56, y, f'{date} {words}'), c.drawString(355, y, who), c.drawRightString(436 if who == 'MS' else 490, y, f'{hours:g}')
        rows.append(entry(f'{date[:4]}-{date[4:6]}-{date[6:]}', hours, who, words))
    c.save()
    truth['hours-by-lawyer.pdf'] = rows


package(), name_first(), hours_by_lawyer()
json.dump(truth, open(OUT + 'packages.json', 'w'), indent=1)
