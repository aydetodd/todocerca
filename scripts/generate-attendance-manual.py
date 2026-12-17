"""Generate the public PDF from the same content used by the attendance manual page.
Requires reportlab and system DejaVu Sans fonts; run from the project root.
"""
import json
import subprocess
from pathlib import Path
from xml.sax.saxutils import escape
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, Image, KeepTogether, Table, TableStyle

ROOT = Path(__file__).resolve().parent.parent
DATA = json.loads((ROOT / 'src/content/attendanceManual2027.json').read_text())
OUTPUT = ROOT / 'public/downloads/Manual-Reloj-Checador-Digital-2027-v3-color.pdf'
# Central print palette: brand blue, operational orange, legible ink and quiet rules.
PALETTE = dict(brand=colors.HexColor('#203E63'), accent=colors.HexColor('#FF710B'), cyan=colors.HexColor('#00A9DE'), ink=colors.HexColor('#34465F'), muted=colors.HexColor('#657B98'), rule=colors.HexColor('#CAD7E5'), blueWash=colors.HexColor('#EFF8FC'), orangeWash=colors.HexColor('#FFF6EC'), stripe=colors.HexColor('#F0F4F8'), paper=colors.white)
for name, query in [('Manual','DejaVu Sans'),('ManualBold','DejaVu Sans:bold')]:
    font = subprocess.check_output(['fc-match','-f','%{file}',query],text=True).strip()
    pdfmetrics.registerFont(TTFont(name,font))
styles = {
    'title': ParagraphStyle('title',fontName='ManualBold',fontSize=26,leading=35,textColor=PALETTE['paper'],alignment=1,spaceAfter=18),
    'chapter': ParagraphStyle('chapter',fontName='ManualBold',fontSize=21,leading=27,textColor=PALETTE['brand'],spaceAfter=15),
    'heading': ParagraphStyle('heading',fontName='ManualBold',fontSize=12,leading=17,textColor=PALETTE['brand'],spaceBefore=14,spaceAfter=7),
    'intro': ParagraphStyle('intro',fontName='Manual',fontSize=11,leading=17,textColor=PALETTE['muted'],spaceAfter=10),
    'body': ParagraphStyle('body',fontName='Manual',fontSize=9.5,leading=14.5,textColor=PALETTE['ink'],spaceAfter=6,leftIndent=11,firstLineIndent=-11),
    'small': ParagraphStyle('small',fontName='Manual',fontSize=9,leading=14,textColor=PALETTE['muted'],spaceAfter=8),
    'label': ParagraphStyle('label',fontName='ManualBold',fontSize=11,leading=16,textColor=PALETTE['accent'],spaceAfter=12),
    'toc': ParagraphStyle('toc',fontName='Manual',fontSize=10,leading=15,textColor=PALETTE['ink'],spaceAfter=7),
    'coverLabel': ParagraphStyle('coverLabel',fontName='ManualBold',fontSize=11,leading=16,textColor=PALETTE['cyan'],alignment=1,spaceAfter=12),
    'coverBody': ParagraphStyle('coverBody',fontName='Manual',fontSize=10,leading=16,textColor=PALETTE['paper'],alignment=1),
    'tableHead': ParagraphStyle('tableHead',fontName='ManualBold',fontSize=9,leading=14,textColor=PALETTE['paper']),
}

def furniture(canvas, doc):
    width, height = letter
    canvas.saveState()
    if doc.page > 1:
        canvas.drawImage(str(ROOT/'public/icon-boot.png'),48,height-34,width=20,height=20,mask='auto')
    canvas.setStrokeColor(PALETTE['cyan']); canvas.line(48, height-40, width-48,height-40)
    canvas.setFont('ManualBold',8); canvas.setFillColor(PALETTE['brand'])
    canvas.drawString(76,height-29,'TODOCERCA · RELOJ CHECADOR DIGITAL')
    canvas.setFont('Manual',7.5); canvas.setFillColor(PALETTE['muted'])
    canvas.drawRightString(width-48,height-29,'MANUAL 2027 · v'+DATA['edition'])
    canvas.setStrokeColor(PALETTE['rule']); canvas.line(48,43,width-48,43)
    canvas.drawString(48,29,'Actualizado el '+DATA['updated'])
    canvas.drawRightString(width-48,29,f'{doc.page}')
    canvas.restoreState()

def panel(content, background):
    table = Table([[content]], colWidths=[516])
    table.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),background),('BOX',(0,0),(-1,-1),0.6,PALETTE['rule']),('LEFTPADDING',(0,0),(-1,-1),12),('RIGHTPADDING',(0,0),(-1,-1),12),('TOPPADDING',(0,0),(-1,-1),10),('BOTTOMPADDING',(0,0),(-1,-1),10)]))
    return table

cover = Table([[[Image(str(ROOT/'public/icon-boot.png'),width=64,height=64), Spacer(1,10),Paragraph('TODOCERCA',styles['coverLabel']),Paragraph('RELOJ CHECADOR<br/>DIGITAL',styles['title']),Paragraph('MANUAL COMPLETO DE USUARIO · 2027',styles['coverBody']),Spacer(1,12),Paragraph('Configuración · Operación · Gafetes · Reportes',styles['coverBody'])]]],colWidths=[516])
cover.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),PALETTE['brand']),('ALIGN',(0,0),(-1,-1),'CENTER'),('TOPPADDING',(0,0),(-1,-1),14),('BOTTOMPADDING',(0,0),(-1,-1),20)]))
flow = [Image(str(ROOT/'src/assets/hero-gradient-background.jpg'),width=516,height=120),Spacer(1,10),cover,Spacer(1,16),Paragraph('Una guía práctica para dueños, Recursos Humanos, supervisores y terminales operativas.',styles['heading']),Paragraph('Actualizado el '+DATA['updated']+' · Versión '+DATA['edition'],styles['small']),panel([Paragraph('IMPORTANTE',styles['label']),Paragraph('Esta edición sustituye las instrucciones de la versión 2.0. Los ejemplos son didácticos; no contiene gafetes ni datos de empleados reales.',styles['small'])],PALETTE['orangeWash']),Spacer(1,12),Paragraph('Consulta pública, sin registro:',styles['heading']),Paragraph(f'<link href="{DATA["url"]}" color="{PALETTE["brand"].hexval()}">{DATA["url"]}</link>',styles['small']),PageBreak(),Paragraph('Contenido',styles['chapter']),Paragraph('Puedes leer el manual completo o buscar el capítulo que corresponde a tu tarea.',styles['intro'])]
rows = [[Paragraph('Capítulo',styles['tableHead']),Paragraph('Contenido',styles['tableHead'])]]
for i,c in enumerate(DATA['chapters'],1): rows.append([Paragraph(f'{i:02d}',styles['toc']),Paragraph(escape(c['title']),styles['toc'])])
toc = Table(rows,colWidths=[65,451],repeatRows=1)
toc.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),PALETTE['brand']),('ROWBACKGROUNDS',(0,1),(-1,-1),[PALETTE['stripe'],PALETTE['paper']]),('GRID',(0,0),(-1,-1),.5,PALETTE['rule']),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),8),('TOPPADDING',(0,0),(-1,-1),4),('BOTTOMPADDING',(0,0),(-1,-1),4)]))
flow.append(toc)
flow += [Spacer(1,14),Paragraph('Leer el manual no da acceso a una empresa. El reloj requiere una cuenta y los permisos correspondientes. Los gafetes son exclusivamente de asistencia, sin dinero.',styles['small']),Paragraph('Los cálculos son una herramienta operativa; no sustituyen asesoría laboral, fiscal ni de nómina.',styles['small'])]
for i,c in enumerate(DATA['chapters'],1):
    title = Table([[Paragraph(f'{i:02d} · '+escape(c['title']),styles['chapter'])]],colWidths=[516])
    title.setStyle(TableStyle([('LINEBELOW',(0,0),(-1,-1),1.5,PALETTE['accent']),('LEFTPADDING',(0,0),(-1,-1),0),('BOTTOMPADDING',(0,0),(-1,-1),4)]))
    flow += [PageBreak(),title,Spacer(1,14),panel(Paragraph(escape(c['intro']),styles['intro']),PALETTE['blueWash']),Spacer(1,10)]
    for j,block in enumerate(c['blocks']):
        paragraphs=[Paragraph(escape(block['title']),styles['heading'])]
        paragraphs += [Paragraph('• '+escape(item),styles['body']) for item in block['items']]
        # Keep the subheading with the first item, not necessarily the entire block.
        if j == len(c['blocks'])-1:
            flow += [Spacer(1,12),panel(paragraphs,PALETTE['orangeWash'])]
        else:
            flow.append(KeepTogether(paragraphs[:2])); flow.extend(paragraphs[2:])
OUTPUT.parent.mkdir(parents=True,exist_ok=True)
SimpleDocTemplate(str(OUTPUT),pagesize=letter,rightMargin=48,leftMargin=48,topMargin=54,bottomMargin=54,title=DATA['title']+' 2027 · v'+DATA['edition'],author='TodoCerca',subject='Manual público de usuario del Reloj checador digital').build(flow,onFirstPage=furniture,onLaterPages=furniture)
print(OUTPUT)
