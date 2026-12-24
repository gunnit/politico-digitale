"""Layout smoke test for the public site using Apple's SafariDriver."""
import base64, json, os, subprocess, sys, time
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError

mobile = sys.argv[1] == 'iphone'
out = Path('proof',sys.argv[1])
out.mkdir(exist_ok=True,parents=True)
server = 'http://localhost:4444'
sid = ''
probe = (Path(__file__).parent / 'layout.js').read_text()
def call(path, data=None, method=None):
    body = json.dumps(data).encode() if data is not None else None
    req = Request(server + sid + path, data=body, headers={'Content-Type':'application/json'}, method=method)
    try:
        with urlopen(req,timeout=150) as res:
            return json.load(res)['value']
    except HTTPError as e:
        raise RuntimeError(e.read().decode()[:600]) from None
def js(code):
    return call('/execute/sync', {'script':code,'args':[]})
def screenshot(name):
    if mobile and name not in {'index','turno','manifesto','model','partecipa','asili-nido','privacy-dialog','videoteca','metodo','notizie','temi'}:
        return
    (out/(name+'.png')).write_bytes(base64.b64decode(call('/screenshot')))
def ready():
    for _ in range(60):
        if js("return document.readyState==='complete' && document.fonts.status==='loaded'"): break
        time.sleep(.12)
    time.sleep(.24)
caps={'browserName':'Safari','platformName':'iOS' if mobile else 'macOS'}
if mobile:
    devices=json.loads(subprocess.check_output(['xcrun','simctl','list','devices','available','-j']))['devices']
    choices=[(tuple(map(int,k.split('iOS-')[-1].split('-'))),d) for k,ds in devices.items() if 'iOS-' in k for d in ds if d['name'].startswith('iPhone')]
    print('Devices',[(v,d['name']) for v,d in choices][:20])
    v,d=max(choices,key=lambda t:(t[0],t[1]['name'] in ('iPhone 17','iPhone 16','iPhone 15'),'Max' not in t[1]['name']))
    print('Using',d['name'],v)
    Path("simulator-id").write_text(d['udid'])
    subprocess.run(['xcrun','simctl','bootstatus',d['udid'],'-b'],check=True,timeout=420,stdout=subprocess.DEVNULL)
    print('Simulator ready')
    subprocess.run(['open','-a','Simulator','--args','-CurrentDeviceUDID',d['udid']],timeout=50)
    subprocess.run(['xcrun','simctl','openurl',d['udid'],'https://politicodigitale.eu/'],timeout=90)
    time.sleep(24)
    subprocess.run(['xcrun','simctl','io',d['udid'],'screenshot',str(out/'initial-safari.png')],timeout=45)
    caps.update({'safari:useSimulator':True,'safari:deviceUDID':d['udid']})
driver=subprocess.Popen(['/usr/bin/safaridriver','-p','4444'])
try:
    deadline=time.monotonic()+100
    while True:
        try:
            print('Driver status',call('/status'))
            break
        except (OSError,RuntimeError) as error:
            if driver.poll() is not None or time.monotonic()>deadline: raise
            print('Waiting for SafariDriver',str(error)[:110])
            time.sleep(3)
    try:
        session=call('/session',{'capabilities':{'alwaysMatch':caps}})
    except (RuntimeError,OSError) as error:
        if not mobile: raise
        print('Device selection',error)
        time.sleep(12)
        del caps['safari:deviceUDID']
        caps['safari:deviceType']='iPhone'
        session=call('/session',{'capabilities':{'alwaysMatch':caps}})
    sid='/session/'+session['sessionId']
    print('Safari',session['capabilities'])
    if not mobile:
        try:call('/window/rect',{'width':1440,'height':950,'x':0,'y':0})
        except RuntimeError:call('/window/maximize',{})
    results=[]
    routes=sorted([p.stem for p in Path('.').glob('*.html')],key=lambda s:(s!='index',s))
    for page in routes:
        try:
            path='/' if page=='index' else '/'+page
            call('/url',{'url':'https://politicodigitale.eu'+path})
            ready()
            if js("return !!document.querySelector('#consenso[open]')"):
                if page=='index': screenshot('privacy-dialog')
                js("document.querySelector('#consenso-no').click()")
                time.sleep(.25)
            if page=='index':print('User agent',js('return navigator.userAgent'))
            if page=='index':print('Screen',js('return [screen.width,screen.height,window.innerWidth,window.innerHeight]'))
            r=js('return '+probe)
            results.append(r)
            print('PAGE',page,r['w'],r['h'],r['sw'],r['lines'],r['flags'][:2],r['clips'][:2],r['broken'],r['fields'][:8])
            (out/'pages.json').write_text(json.dumps(results))
            screenshot(page)
            if page=='index':
                js("document.getElementById('turno').click();const e=document.getElementById('age');e.value='baby';e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));")
                time.sleep(.45)
                print('Calculator',js('return '+probe)['fields'],js("return document.querySelector('#panel').innerText.includes('75 minuti')"))
                print('Time',js("const t=document.querySelector('#endtime');return [t.type,t.value,document.querySelector('#margin').innerText]"))
                screenshot('turno')
                assert js("return document.querySelector('#margin').textContent.includes('75 minuti')")
            elif page=='partecipa':
                js("document.querySelector('#tema-regola').scrollIntoView({block:'center'})")
                time.sleep(.7)
                screenshot('manifesto')
                print('Poster',js("const e=document.querySelector('#proposta-immagine'),s=document.querySelector('#proposta-scarica');return [e.tagName,e.naturalWidth,e.width,e.height,e.clientWidth,e.clientHeight,s.href.length,s.href.slice(0,22),s.hidden,document.querySelector('#proposta-stato').innerText]"))
                print('Drafts',js("return Array.from(document.querySelector('#tema-regola').options,o=>{o.selected=true;o.parentElement.dispatchEvent(new Event('change'));const t=document.querySelector('#proposta-testo');return t.scrollHeight-t.clientHeight})"))
                print('Controls',js("return Array.from(document.querySelectorAll('select'),s=>[s.id,s.offsetWidth,s.offsetHeight])"))
                assert js("return document.querySelector('#proposta-immagine').tagName==='CANVAS' && document.querySelector('#proposta-scarica').href.startsWith('data:image/png;base64,')")
            elif page=='asili-nido':
                js("document.querySelector('#model').scrollIntoView({block:'center'})")
                time.sleep(.7)
                screenshot('model')
        except Exception as exc:
            print('ERROR',page,repr(exc)[:600])
            if not results:raise
    print('Coverage',len(results),'of',len(routes))
    assert len(results)==len(routes) and all(x['title'] and x['text'] and x['lines'] and x['sw']<=x['w'] for x in results)
finally:
    if sid:
        try:call('',method='DELETE')
        except Exception: pass
    driver.terminate()
