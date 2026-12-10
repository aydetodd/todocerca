import asyncio, json, re
from pathlib import Path
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page()
        await page.goto('http://localhost:8080/asistencia', wait_until='domcontentloaded')
        await page.get_by_role('heading', name='Reloj checador digital').wait_for()
        main_source = await (await page.request.get('http://localhost:8080/src/main.tsx')).text()
        react = re.search(r'from "([^"]+react__oj_named[^\"]+)"', main_source).group(1)
        dom = re.search(r'from "([^"]+react-dom_client__oj_named[^\"]+)"', main_source).group(1)
        attendance = re.search(r'import\("([^"]+pages/Attendance.tsx[^\"]*)"\)', main_source).group(1)
        commands = []
        page.on('request', lambda request: commands.append(request) if 'attendance_command' in request.url else None)
        await page.route('**/rest/v1/**', lambda route: route.fulfill(status=400, content_type='application/json', body=json.dumps({'code':'P0001','message':'Fila 2: No quedan espacios; genera otra Cuenta Eje'})) if 'attendance_command' in route.request.url else route.fulfill(status=200, content_type='application/json', body='[]'))
        await page.evaluate('''async ({react, dom, attendance}) => {
          const R = await import(react); const D = await import(dom); const A = await import(attendance);
          const host = document.createElement('main'); host.className = 'attendance-page'; document.body.replaceChildren(host);
          window.testRoot = D.createRoot(host);
          window.testState = {company:'00000000-0000-0000-0000-000000000001', snapshot:{role:'owner',name:'Empresa de prueba',now:'2026-12-10T23:54:00Z',available_slots:0,capacity:1,employees:[],events:[],shifts:[],members:[],axes:[]},setError:()=>{},refresh:async()=>{},directory:async()=>{}};
          window.renderManagement = () => window.testRoot.render(R.createElement(A.AttendanceManagement,{state:window.testState})); window.renderManagement();
        }''', {'react':react,'dom':dom,'attendance':attendance})
        await page.get_by_role('tab', name='Empleados', exact=True).click()
        for field,value in [('Nombre completo','Ana López'),('RFC','LOAA850101AB1'),('Departamento','Producción'),('Puesto','Operadora')]:
            await page.get_by_label(field, exact=True).fill(value)
        await page.get_by_role('button', name='Activar QaRd de empleado', exact=True).click()
        await page.get_by_role('alert').filter(has_text='No quedan espacios disponibles').wait_for()
        assert len(commands) == 0, 'Sin espacios no debe intentar crear un empleado'
        assert await page.get_by_label('Nombre completo',exact=True).input_value() == 'Ana López'
        await page.get_by_role('button', name='Importar Excel / CSV').click()
        await page.get_by_label('Archivo Excel .xlsx o CSV').set_input_files({'name':'empleados.csv','mimeType':'text/csv','buffer':b'Nombre completo,RFC,Puesto,Departamento\nAna Lopez,LOAA850101AB1,Operadora,Produccion\n'})
        await page.get_by_role('button',name='Importar 1 empleados',exact=True).click()
        dialog=page.get_by_role('dialog')
        await dialog.get_by_role('alert').filter(has_text='Fila 2: No quedan espacios').wait_for()
        assert len(commands) == 1, 'Una pulsación debe enviar solo una importación'
        assert await dialog.get_by_role('button',name='Importar 1 empleados',exact=True).is_enabled()
        await dialog.screenshot(path='/tmp/browser/attendance-registration/import-error.png')
        print('PASS: 0 espacios → aviso al activar; datos conservados. Importación → error del servidor visible dentro de la ventana, archivo conservado.')
        await page.set_viewport_size({'width':375,'height':684})
        await dialog.get_by_role('alert').scroll_into_view_if_needed()
        await page.screenshot(path='/tmp/browser/attendance-registration/mobile-error.png')
        print('PASS: aviso de importación visible también a 375 px. Prueba aislada, sin cuenta real ni escrituras.')
        await browser.close()

asyncio.run(main())
