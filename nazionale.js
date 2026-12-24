(()=>{
'use strict';
const legacy = new Map([['#metodo','/metodo'],['#nido','/asili-nido'],['#conti','/asili-nido#conti'],['#mondo','/asili-nido#mondo'],['#risorse','/asili-nido#risorse'],['#esito','/asili-nido#esito'],['#partecipa','/asili-nido#partecipa'],['#film-in-pagina','/video']]);
if(location.pathname==='/'||location.pathname==='/index.html'){
  if(location.hash==='#manifesto'||location.hash==='#proposta-form'||new URLSearchParams(location.search).has('tema')){
    const topic=new URLSearchParams(location.search).get('tema');
    location.replace('/partecipa'+(topic&&/^[a-z0-9-]{1,80}$/.test(topic)?'?tema='+topic:'')+'#manifesto');
    return;
  }
  if(legacy.has(location.hash)){location.replace(legacy.get(location.hash));return}
}
const el=id=>document.getElementById(id), modal=el('scheda'), panel=el('panel'), menu=el('menu'), nav=el('nav');
let draft='', price='4000';
const defaults={age:'older',pickup:'1080',endtime:'17:20',trip:'25'};
const values={...defaults};
const write=(id,text)=>{el(id).textContent=text};
const clock=m=>[Math.floor(m/60)%24,m%60].map(n=>String(n).padStart(2,'0')).join(':');
const minutes=m=>Math.abs(m)+(Math.abs(m)===1?' minuto':' minuti');
function showCalculation(){
  const fields=Object.keys(values);
  // Anche i browser che rendono il controllo dell'ora come testo accettano HH:MM.
  const end=el('endtime');
  if(end.type==='text'){
    end.pattern='(?:[01][0-9]|2[0-3]):[0-5][0-9]';
    end.placeholder='HH:MM';
  }
  function calculate(){
    const baby=el('age').value==='baby';
    const limit=el('pickup');
    if(baby)limit.value='990';
    limit.disabled=baby;
    for(const key of fields)values[key]=el(key).value;
    write('rule',baby?'A Bologna puoi chiedere il prolungamento solo quando il bambino compie un anno. Per il tempo pieno standard il calcolo usa le 16:30.':'Usa l’orario che il nido ti ha confermato. A Bologna puoi chiedere il prolungamento dai 12 mesi. Se cambi orario durante l’anno, la modifica parte dal mese successivo alla richiesta.');
    const valid=el('trip').validity.valid&&end.validity.valid;
    const [hours,minutesOfHour]=end.value.split(':').map(Number);
    const arrival=hours*60+minutesOfHour+Number(values.trip);
    const delta=+limit.value-arrival;
    el('margin').classList.toggle('late',valid&&delta<0);
    if(!valid){
      write('when','Inserisci un orario e un tragitto da 0 a 300 minuti interi.');
      write('margin','');write('compare','');write('effect','');return;
    }
    const when='Arrivi alle '+clock(arrival)+(arrival>=1440?' del giorno dopo':'')+'.';
    const margin=delta===0?'Arrivi alla chiusura.':delta>0?'Hai '+minutes(delta)+' di anticipo.':(delta===-1?'Ti manca ':'Ti mancano ')+minutes(delta)+'.';
    write('when',when);write('margin',margin);
    write('effect',baby?'Per i bambini sotto l’anno il calcolo di Bologna usa l’uscita ordinaria.':arrival>1080?'Anche le 18 sarebbero troppo presto. A che ora ti servirebbe uscire?':arrival>1050?'Nel tuo caso la mezz’ora tra le 17:30 e le 18 cambia il risultato.':'Nel tuo esempio il prolungamento fino alle 17:30 sarebbe sufficiente.');
    const relative=gap=>gap===0?'in orario':minutes(gap)+(gap<0?' di ritardo':' di anticipo');
    write('compare',baby?'L’uscita standard è alle 16:30.':'Sezione Grandi con prolungamento massimo già concesso.\nCavazzoni (18:00) · '+relative(1080-arrival)+'\nPezzoli (17:30) · '+relative(1050-arrival));
  }
  function restore(){for(const key of fields)el(key).value=values[key];calculate()}
  for(const key of fields)el(key).oninput=calculate;
  el('age').onchange=el('pickup').onchange=calculate;
  el('reset').onclick=()=>{Object.assign(values,defaults);restore()};
  restore();
}
function showLicence(){
  const amount=el('price');
  const euro=cents=>(cents/100).toLocaleString('it-IT',{useGrouping:'always',minimumFractionDigits:cents%100?2:0,maximumFractionDigits:2})+'\u00a0€';
  amount.value=price;
  amount.oninput=()=>{
    price=amount.value;
    if(!amount.validity.valid){
      write('refund','Inserisci una cifra intera tra 0 e 999.999 euro.');
      write('cost','');write('threshold','');return;
    }
    const quote=amount.valueAsNumber;
    const refund=Math.min(quote*80,250000);
    write('refund','Rimborso previsto di '+euro(refund)+'.');
    write('cost','A tuo carico '+euro(quote*100-refund));
    write('threshold',quote>3125?'L’80% sarebbe '+euro(quote*80)+'. Si applica il limite di 2.500\u00a0€.':quote===3125?'Con questo importo raggiungi esattamente il massimale.':'Il rimborso rientra nel limite di 2.500\u00a0€.');
  };
  amount.oninput();
}
function toggleNav(active){nav.classList.toggle('open',active);menu.setAttribute('aria-expanded',String(active))}
menu.addEventListener('click',()=>toggleNav(!nav.classList.contains('open')));
document.addEventListener('focusin',e=>{
  if(nav.classList.contains('open')&&!nav.contains(e.target)&&!menu.contains(e.target))toggleNav(false);
});
matchMedia('(max-width:750px)').addEventListener('change',()=>toggleNav(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){toggleNav(false);menu.focus()}});
document.addEventListener('click',e=>{
  const action=e.target.closest('[data-show]');
  if(nav.classList.contains('open')&&!menu.contains(e.target)){toggleNav(false);if(nav.contains(e.target))menu.focus()}
  if(action)show(action.dataset.show);
});
el('close').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal&&e.clientX<modal.getBoundingClientRect().left)modal.close()};
function show(id){
 if(id==='contatti'){location.assign('/contatti');return}
 if(['nido','partecipa','conti','mondo','esito','risorse'].includes(id)){
   modal.close();
   const section=el(id);
   if(!el('nido')){location.assign('/asili-nido'+(id==='nido'?'':'#'+id));return}
   if(id==='nido')window.scrollTo(0,0);
   else section.scrollIntoView({block:'start'});
   const target=id==='nido'?el('nome-proposta'):section;
   target.tabIndex=-1;
   target.focus({preventScroll:true});
   return;
 }
 const t=el(id);
 panel.replaceChildren(t.content.cloneNode(true));
 el('topic').textContent=t.dataset.topic;
 const title=panel.querySelector('h2');title.id='heading';title.tabIndex=-1;

 if(id==='calcolo')showCalculation();



 if(id==='idea'){
   const input=el('comment');input.value=draft;
   const useDraft=el('useDraft');
   useDraft.hidden=Boolean(draft);
   useDraft.onclick=()=>{
     if(input.value)return;
     input.value=el('testoBozza').innerText || el('testoBozza').textContent;
     input.dispatchEvent(new Event('input'));
     input.focus();input.setSelectionRange(0,input.value.length);
   };
   input.oninput=()=>{draft=input.value;useDraft.hidden=Boolean(draft);input.setCustomValidity('');el('message').textContent=''};
   el('copyText').onclick=async()=>{
     if(!input.value.trim()){input.focus();write('message','Scrivi una proposta prima di copiarla.');return}
     const message=el('message');
     try {
       await navigator.clipboard.writeText(input.value);
       message.textContent='Testo copiato. Scegli il canale qui sotto e incollalo prima di inviare.';
     } catch {
       input.focus();input.select();
       message.textContent='Testo selezionato. Copialo e incollalo nel modulo che preferisci.';
     }
   };
   el('form').onsubmit=e=>{e.preventDefault();if(!draft.trim()){input.setCustomValidity('Inserisci una proposta.');input.reportValidity();return}
    const url=URL.createObjectURL(new Blob(['Politico Digitale · La mia proposta\n\n',draft],{type:'text/plain;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='La-mia-proposta.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),15000);
    el('message').textContent='Download avviato. Nessun messaggio inviato.';
   };
 }
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;title.focus({preventScroll:true});
}

if(el('price')){
 showLicence();
 el('resetPrice').addEventListener('click',()=>{price='4000';showLicence()});
}
if(!el('nido'))return;
if(location.hash==='#risorse')el('risorse').open=true;
// National spending scenarios. Each alternative uses 40 five-day weeks.
// The full evaluation budget is included even for a smaller trial.
const quantities = new Intl.NumberFormat('it-IT',{useGrouping:'always'});
const displayMoney = n=>quantities.format(n)+'\u00a0€';
const costs = {
  team:Math.round((2700*2+2236)*200*1.25)/100+1000,
  single:161*40,
  double:322*40
};
function modelCost(){
  const n=el('sites').valueAsNumber;
  const perSite=costs[el('model').value];
  write('siteCount',quantities.format(n));
  write('perCenter',displayMoney(perSite)+' per nido × '+quantities.format(n)+(n===1?' sede':' sedi'));
  write('totalCost',displayMoney(perSite*n+1000000));
  write('formula','Totale per un anno, incluso 1 milione di euro per la raccolta dati, l’assistenza e la valutazione.'+(el('model').value==='team'?'':' La stima usa il contributo piemontese. Il costo effettivo va verificato.'));
}
el('sites').addEventListener('input',modelCost);
el('model').addEventListener('change',modelCost);
el('resetCost').addEventListener('click',()=>{el('sites').value=1000;el('model').value='team';modelCost()});
modelCost();

const prompts={
  posti:'Per quali età o in quali zone servono più posti?',
  tardi:'Fino a che ora ti serve il nido e in quali giorni?',
  presto:'Da che ora ti serve il nido e in quali giorni?',
  retta:'Come cambieresti la retta e chi coprirebbe la differenza?',
  altro:'Quale soluzione proporresti?'
};
const needs=el('needs'), change=el('change');
needs.addEventListener('change',event=>{
  write('promptIdea',prompts[event.target.value]);
  change.placeholder=prompts[event.target.value];
  write('feedback','');
});
change.addEventListener('input',()=>write('feedback',''));
el('review').addEventListener('click',()=>{
  const selected=needs.querySelector('input:checked');
  const note=change.value.trim();
  if(!selected&&!note){
    write('feedback','Scegli una risposta o scrivi cosa cambieresti.');
    needs.querySelector('input').focus();
    return;
  }
  const text=['Asili nido · Orari',selected?.parentElement.textContent.trim(),note].filter(Boolean).join('\n\n');
  if(text!==previous||!draft) draft=text;
  previous=text;
  show('idea');
});
let previous='';
})();
