// Renders the text parts of the page from profile.js.
import { G, PROJECTS, SKILLS, SERVICES, PROCESS, ABOUT } from './profile.js';
export const $=s=>document.querySelector(s);
// Universes are numbered: home, about, experience, one per project, then the sections marked data-after
export const COUNT=['no','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty'][PROJECTS.length]||String(PROJECTS.length);
for(const s of document.querySelectorAll('[data-after]'))s.dataset.st=3+PROJECTS.length+ +s.dataset.after;
$('#pcount').textContent=COUNT[0].toUpperCase()+COUNT.slice(1)+' projects, '+COUNT+' universes';
$('#pstations').innerHTML=PROJECTS.map((p,i)=>`<section class="st proj" id="${p.id}" data-st="${3+i}" style="--a:${p.a}"><div class="panel"><h2>${p.t}</h2><p class="big">${p.n}<small>${p.u}</small></p><p>${p.d}</p><p class="dim">${p.k}</p><p><a class="btn" href="${G+p.r}" target="_blank" rel="noopener">View code on GitHub</a></p></div></section>`).join('');

const list=f=>$('#plist').innerHTML=PROJECTS.filter(p=>f=='All'||p.tags.includes(f)).map(p=>`<li><a href="#${p.id}"><i style="background:${p.a}"></i>${p.t}<span>${p.tags.join(', ')}</span></a></li>`).join('');list('All');
$('#filters').innerHTML=['All','AI / ML','Full stack','Web','Security','Algorithms'].map((f,i)=>`<button aria-pressed="${!i}">${f}</button>`).join('');
$('#filters').onclick=e=>{const b=e.target.closest('button');if(!b)return;for(const x of $('#filters').children)x.setAttribute('aria-pressed',x==b);list(b.textContent);dispatchEvent(new Event('resize'))};
$('#groups').innerHTML=SKILLS.map(([g,s])=>`<button aria-pressed="false"><b>${g}</b><span>${s}</span></button>`).join('');
$('#copy').onclick=async e=>{const b=e.currentTarget;try{await navigator.clipboard.writeText('sourav688tiwari@gmail.com');b.textContent='Email copied'}catch{b.textContent='Select the address above'}setTimeout(()=>b.textContent='Copy email',2200)};

/* ---------- Services and the project brief ---------- */
$('#svc').innerHTML=SERVICES.map((s,i)=>`<button id="svc-${s.id}" aria-pressed="${!i}">${s.t}</button>`).join('');
export function pickService(i){const s=SERVICES[i];[...$('#svc').children].forEach((b,k)=>b.setAttribute('aria-pressed',k==i));
 $('#svc-text').textContent=s.d;$('#svc-inc').textContent='Includes: '+s.inc+'.';const a=$('#svc-proof');a.href='#'+s.proof[0];a.textContent='See the proof: '+s.proof[1];$('#b-service').value=s.t;dispatchEvent(new CustomEvent('service',{detail:i}))}
$('#b-service').innerHTML=[...SERVICES.map(s=>s.t),'Something else'].map(t=>`<option>${t}</option>`).join('');
$('#svc').onclick=e=>{const b=e.target.closest('button');if(b)pickService([...$('#svc').children].indexOf(b))};pickService(0);
$('#process').innerHTML=PROCESS.map(([t,d])=>`<li><h3>${t}</h3><p>${d}</p></li>`).join('');
const val=id=>$('#'+id).value.trim();
export const briefText=()=>[['Name','b-name'],['Email','b-email'],['Service','b-service'],['Project','b-goal'],['Timeline','b-time'],['Budget','b-budget']].filter(([,id])=>val(id)).map(([l,id])=>l+': '+val(id)).join('\n');
const say=t=>$('#b-msg').textContent=t;
const ready=()=>{const f=$('#brief');if(f.reportValidity())return true;say('Add your name, a valid email and a line about the project first.');return false};
$('#brief').onsubmit=e=>{e.preventDefault();if(!ready())return;const a=document.createElement('a');a.href=`mailto:${ABOUT.email}?subject=${encodeURIComponent('Project enquiry: '+val('b-service'))}&body=${encodeURIComponent(briefText())}`;a.click();say('Your email app should open with the brief. Nothing is sent until you press Send there. If it did not open, use Copy brief.')};
$('#b-copy').onclick=async()=>{if(!ready())return;try{await navigator.clipboard.writeText(briefText());say('Brief copied. Paste it into an email to '+ABOUT.email+'.')}catch{say('Copying was blocked. Please email '+ABOUT.email+' directly.')}};
