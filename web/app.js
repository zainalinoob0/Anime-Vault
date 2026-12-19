const $=s=>document.querySelector(s);
const KEY='animevault.library.v1';
let listView=localStorage.getItem('animevault.list')==='1';
let lib=JSON.parse(localStorage.getItem(KEY)||'{}');
const save=()=>{localStorage.setItem(KEY,JSON.stringify(lib));renderLib()};
const toast=m=>{const t=$('#toast');t.textContent=m;t.style.display='block';setTimeout(()=>t.style.display='none',1800)};
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function gql(query,variables){
  const r=await fetch('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,variables})});
  if(!r.ok)throw new Error('AniList '+r.status);return (await r.json()).data;
}
const MEDIA='id description(asHtml:false) genres title{romaji english} coverImage{large} episodes format seasonYear averageScore';
const name=m=>m.title.english||m.title.romaji;
const STATUSES=['Watching','Planned','Completed','Paused','Dropped'];

document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('on',x===b));
  ['library','discover','schedule'].forEach(t=>$('#'+t).hidden=t!==b.dataset.tab);
  if(b.dataset.tab==='schedule')loadSched();
  if(b.dataset.tab==='discover'&&!$('#dgrid').children.length)discover();
});

function renderLib(){
  const q=$('#lq').value.toLowerCase(),f=$('#lf').value;
  const items=Object.values(lib).filter(e=>(!f||e.status===f)&&e.title.toLowerCase().includes(q));
  const so=$('#ls').value;
  if(so==='title')items.sort((a,b)=>a.title.localeCompare(b.title));
  else if(so==='rating')items.sort((a,b)=>(b.rating||0)-(a.rating||0));
  else if(so==='progress')items.sort((a,b)=>b.progress-a.progress);
  else items.sort((a,b)=>(b.added||0)-(a.added||0));
  $('#lgrid').classList.toggle('list',listView);$('#lv').textContent=listView?'Grid':'List';
  const all=Object.values(lib),eps=all.reduce((n,e)=>n+e.progress,0);
  $('#stats').innerHTML=all.length?`<span>${all.length} titles</span><span>${all.filter(e=>e.status==='Watching').length} watching</span><span>${all.filter(e=>e.status==='Completed').length} completed</span><span>${eps} episodes watched</span>`:'';
  const c=all.filter(e=>e.status==='Watching').sort((a,b)=>(b.touched||0)-(a.touched||0))[0];
  $('#cont').innerHTML=c?`<div class="banner"><div><small>Continue watching</small><b>${esc(c.title)}</b><span>Next: Ep ${c.progress+1}${c.total?' / '+c.total:''}</span></div><button data-inc="${c.id}">Watched Ep ${c.progress+1}</button></div>`:'';
  $('#lgrid').innerHTML=items.length?items.map(e=>`<div class="card"><img loading="lazy" src="${esc(e.cover)}" alt="">
    <div class="b"><div class="t" data-open="${e.id}">${esc(e.title)}</div><div class="m">${esc(e.format||'')} ${e.year||''} ${e.rating?'· ★'+e.rating:''}</div>
    <select data-st="${e.id}">${STATUSES.map(s=>`<option${s===e.status?' selected':''}>${s}</option>`).join('')}</select>
    <div class="prog"><button data-dec="${e.id}">-</button><span>Ep ${e.progress}${e.total?' / '+e.total:''}</span><button data-inc="${e.id}">+</button></div>
    <button data-dl="${e.id}" title="Find download files for the next episode">Download Ep ${e.progress+1}</button>
    <button data-rm="${e.id}">Remove</button></div></div>`).join(''):
    '<div class="empty">Nothing here yet. Head to Discover and add some titles.</div>';
}
$('#lq').oninput=$('#lf').onchange=$('#ls').onchange=renderLib;
$('#lv').onclick=()=>{listView=!listView;localStorage.setItem('animevault.list',listView?'1':'0');renderLib()};
$('#cont').onclick=e=>{const id=e.target.dataset.inc;if(id)bump(id)};
function bump(id){const x=lib[id];x.progress++;x.touched=Date.now();if(x.total&&x.progress>=x.total)x.status='Completed';save()}
function findDownloads(id){
  const e=lib[id];if(!e)return;
  const ep=String(e.progress+1).padStart(2,'0');
  window.open('https://nyaa.si/?f=0&c=1_2&q='+encodeURIComponent(e.title+' '+ep),'_blank','noopener');
  toast('Opening download search for Ep '+(e.progress+1));
}
function openDetail(id){
  const e=lib[id];if(!e)return;const m=$('#modal');m.hidden=false;
  m.innerHTML=`<div class="dlg"><img src="${esc(e.cover)}" alt=""><div><h3>${esc(e.title)}</h3>
  <div class="m">${esc(e.format||'')} ${e.year||''} ${e.total?'· '+e.total+' eps':''} ${esc((e.genres||[]).join(', '))}</div>
  <p>${esc(e.desc||'No description saved.')}</p>
  <label>My rating (0-10) <input id="drate" type="number" min="0" max="10" value="${e.rating||''}"></label>
  <label>Notes<textarea id="dnote" rows="4">${esc(e.notes||'')}</textarea></label>
  <div class="bar"><button id="ddl">Find downloads</button><button id="dsave">Save</button><button id="dclose" class="ghost">Close</button></div></div></div>`;
  $('#ddl').onclick=()=>findDownloads(id);
  $('#dclose').onclick=()=>m.hidden=true;
  $('#dsave').onclick=()=>{e.rating=Math.min(10,Math.max(0,+$('#drate').value||0))||undefined;e.notes=$('#dnote').value;m.hidden=true;save()};
}
$('#modal').onclick=e=>{if(e.target.id==='modal')e.target.hidden=true};
$('#lgrid').onclick=e=>{
  const d=e.target.dataset;
  if(d.inc)bump(d.inc);
  if(d.dl)findDownloads(d.dl);
  if(d.open)openDetail(d.open);
  if(d.dec){const x=lib[d.dec];x.progress=Math.max(0,x.progress-1);save()}
  if(d.rm){delete lib[d.rm];save()}
};
$('#lgrid').onchange=e=>{if(e.target.dataset.st){lib[e.target.dataset.st].status=e.target.value;save()}};

function card(m){
  const has=lib[m.id];
  return `<div class="card"><img loading="lazy" src="${esc(m.coverImage.large)}" alt="">
  <div class="b"><div class="t">${esc(name(m))}</div>
  <div class="m">${esc(m.format||'')} ${m.seasonYear||''} ${m.averageScore?'· '+m.averageScore+'%':''}</div>
  <button data-add="${m.id}" ${has?'disabled':''}>${has?'In library':'Add to library'}</button></div></div>`;
}
let found={};
async function discover(q){
  $('#dtitle').textContent=q?`Results for "${q}"`:($('#fs').selectedOptions[0].text+' anime');
  $('#dgrid').innerHTML='<div class="empty">Loading...</div>';
  try{
    const d=await gql(`query($s:String,$g:String,$f:MediaFormat){Page(perPage:30){media(type:ANIME,isAdult:false,search:$s,genre:$g,format:$f,sort:${q?'SEARCH_MATCH':($('#fs').value||'TRENDING_DESC')}){${MEDIA}}}}`,{s:q||null,g:$('#gf').value||null,f:$('#ff').value||null});
    found={};d.Page.media.forEach(m=>found[m.id]=m);
    $('#dgrid').innerHTML=d.Page.media.map(card).join('')||'<div class="empty">No results.</div>';
  }catch(e){$('#dgrid').innerHTML='<div class="empty">Could not reach AniList. Try again shortly.</div>'}
}
['#gf','#ff','#fs'].forEach(s=>$(s).onchange=()=>discover($('#sq').value.trim()));
$('#sform').onsubmit=e=>{e.preventDefault();discover($('#sq').value.trim())};
$('#dgrid').onclick=e=>{
  const id=e.target.dataset.add;if(!id)return;const m=found[id];
  lib[id]={id,title:name(m),cover:m.coverImage.large,format:m.format,year:m.seasonYear,total:m.episodes,progress:0,status:'Planned',genres:m.genres,desc:(m.description||'').slice(0,600),added:Date.now()};
  save();e.target.textContent='In library';e.target.disabled=true;toast('Added '+name(m));
};

async function loadSched(){
  $('#sched').innerHTML='<div class="empty">Loading...</div>';
  const now=Math.floor(Date.now()/1000);
  try{
    const d=await gql(`query($a:Int,$b:Int){Page(perPage:50){airingSchedules(airingAt_greater:$a,airingAt_lesser:$b,sort:TIME){episode airingAt media{id countryOfOrigin isAdult title{romaji english} coverImage{medium}}}}}`,{a:now,b:now+7*86400});
    window._sch=d.Page.airingSchedules.filter(s=>!s.media.isAdult);renderSched();
  }catch(e){$('#sched').innerHTML='<div class="empty">Could not reach AniList.</div>'}
}
function renderSched(){
  const only=$('#mine').checked;let last='',h='';
  for(const s of window._sch||[]){
    if(only&&!lib[s.media.id])continue;
    const dt=new Date(s.airingAt*1000),day=dt.toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'});
    if(day!==last){h+=`<div class="day">${day}</div>`;last=day}
    h+=`<div class="slot"><span class="tm">${dt.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</span><img src="${esc(s.media.coverImage.medium)}" alt=""><span class="x">${esc(name(s.media))}</span><span>Ep ${s.episode}</span></div>`;
  }
  $('#sched').innerHTML=h||'<div class="empty">Nothing airing.</div>';
}
$('#mine').onchange=renderSched;

$('#export').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(lib)],{type:'application/json'}));a.download='anime-vault-backup.json';a.click()};
$('#import').onchange=async e=>{try{lib=JSON.parse(await e.target.files[0].text());save();toast('Restored')}catch{toast('Invalid backup file')}};
renderLib();
