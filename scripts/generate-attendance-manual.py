"""Generate the public PDF from the same content used by the attendance manual page.
Requires reportlab and system DejaVu Sans fonts; run from the project root.
"""
import json
import subprocess
from pathlib import Path
from xml.sax.saxutils import escape
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, Image, KeepTogether

ROOT = Path(__file__).resolve().parent.parent
DATA = json.loads((ROOT / 'src/content/attendanceManual2027.json').read_text())
OUTPUT = ROOT / 'public/downloads/Manual-Reloj-Checador-Digital-2027-v3.pdf'
# Central print palette: brand blue, operational orange, legible ink and quiet rules.
PALETTE = dict(brand=colors.HexColor('#2563EB'), accent=colors.HexColor('#F97316'), ink=colors.HexColor('#172033'), muted=colors.HexColor('#475569'), rule=colors.HexColor('#CBD5E1'))
for name, query in [('Manual','DejaVu Sans'),('ManualBold','DejaVu Sans:bold')]:
    font = subprocess.check_output(['fc-match','-f','%{file}',query],text=True).strip()
    pdfmetrics.registerFont(TTFont(name,font))
styles = {
    'title': ParagraphStyle('title',fontName='ManualBold',fontSize=29,leading=36,textColor=PALETTE['ink'],spaceAfter=22),
    'chapter': ParagraphStyle('chapter',fontName='ManualBold',fontSize=21,leading=27,textColor=PALETTE['ink'],spaceAfter=15),
    'heading': ParagraphStyle('heading',fontName='ManualBold',fontSize=12,leading=17,textColor=PALETTE['brand'],spaceBefore=14,spaceAfter=7),
    'intro': ParagraphStyle('intro',fontName='Manual',fontSize=11,leading=17,textColor=PALETTE['muted'],spaceAfter=10),
    'body': ParagraphStyle('body',fontName='Manual',fontSize=9.5,leading=14.5,textColor=PALETTE['ink'],spaceAfter=6,leftIndent=11,firstLineIndent=-11),
    'small': ParagraphStyle('small',fontName='Manual',fontSize=9,leading=14,textColor=PALETTE['muted'],spaceAfter=8),
    'label': ParagraphStyle('label',fontName='ManualBold',fontSize=11,leading=16,textColor=PALETTE['accent'],spaceAfter=12),
    'toc': ParagraphStyle('toc',fontName='Manual',fontSize=10,leading=15,textColor=PALETTE['ink'],spaceAfter=7),
}

def furniture(canvas, doc):
    width, height = A4
    canvas.saveState()
    canvas.setStrokeColor(PALETTE['rule']); canvas.line(48, height-40, width-48,height-40)
    canvas.setFont('ManualBold',8); canvas.setFillColor(PALETTE['brand'])
    canvas.drawString(48,height-29,'TODOCERCA · RELOJ CHECADOR DIGITAL')
    canvas.setFont('Manual',7.5); canvas.setFillColor(PALETTE['muted'])
    canvas.drawRightString(width-48,height-29,'MANUAL 2027 · v'+DATA['edition'])
    canvas.line(48,43,width-48,43)
    canvas.drawString(48,29,'Actualizado el '+DATA['updated'])
    canvas.drawRightString(width-48,29,f'{doc.page}')
    canvas.restoreState()

flow = [Spacer(1,45), Image(str(ROOT/'public/icon-boot.png'),width=100,height=100,hAlign='LEFT'), Spacer(1,28), Paragraph('TODOCERCA · EDICIÓN 2027',styles['label']), Paragraph(escape(DATA['title']),styles['title']), Paragraph('Manual operativo de usuario · Versión '+DATA['edition'],styles['intro']), Spacer(1,20), Paragraph('Empresa · Turnos · Empleados · Terminales<br/>Tempocerca · Gafetes PDF · Reportes',styles['intro']), Spacer(1,36), Paragraph('Para dueños, Recursos Humanos, supervisores y terminales operativas.',styles['intro']), Paragraph('Actualizado el '+DATA['updated']+'.',styles['small']), Paragraph('Esta edición sustituye las instrucciones de la versión 2.0. Los ejemplos son didácticos; no contiene gafetes ni datos de empleados reales.',styles['small']), Spacer(1,24), Paragraph('Consulta pública, sin registro:',styles['heading']), Paragraph(f'<link href="{DATA["url"]}" color="#2563EB">{DATA["url"]}</link>',styles['small']), PageBreak(), Paragraph('Contenido',styles['chapter']), Paragraph('Puedes leer el manual completo o buscar el capítulo que corresponde a tu tarea.',styles['intro'])]
for i,c in enumerate(DATA['chapters'],1): flow.append(Paragraph(f'{i:02d} · {escape(c["title"])}',styles['toc']))
flow += [Spacer(1,14),Paragraph('Leer el manual no da acceso a una empresa. El reloj requiere una cuenta y los permisos correspondientes. Los gafetes son exclusivamente de asistencia, sin dinero.',styles['small']),Paragraph('Los cálculos son una herramienta operativa; no sustituyen asesoría laboral, fiscal ni de nómina.',styles['small'])]
for i,c in enumerate(DATA['chapters'],1):
    flow += [PageBreak(),Paragraph(f'CAPÍTULO {i:02d}',styles['label']),Paragraph(escape(c['title']),styles['chapter']),Paragraph(escape(c['intro']),styles['intro'])]
    for block in c['blocks']:
        paragraphs=[Paragraph(escape(block['title']),styles['heading'])]
        paragraphs += [Paragraph('• '+escape(item),styles['body']) for item in block['items']]
        # Keep the subheading with the first item, not necessarily the entire block.
        flow.append(KeepTogether(paragraphs[:2])); flow.extend(paragraphs[2:])
OUTPUT.parent.mkdir(parents=True,exist_ok=True)
SimpleDocTemplate(str(OUTPUT),pagesize=A4,rightMargin=48,leftMargin=48,topMargin=62,bottomMargin=60,title=DATA['title']+' 2027 · v'+DATA['edition'],author='TodoCerca',subject='Manual público de usuario del Reloj checador digital').build(flow,onFirstPage=furniture,onLaterPages=furniture)
print(OUTPUT)
