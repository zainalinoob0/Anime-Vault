const $=s=>document.querySelector(s);
const KEY='animevault.library.v1';
let lib=JSON.parse(localStorage.getItem(KEY)||'{}');
const save=()=>{localStorage.setItem(KEY,JSON.stringify(lib));renderLib()};
const toast=m=>{const t=$('#toast');t.textContent=m;t.style.display='block';setTimeout(()=>t.style.display='none',1800)};
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function gql(query,variables){
  const r=await fetch('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,variables})});
  if(!r.ok)throw new Error('AniList '+r.status);return (await r.json()).data;
}
const MEDIA='id title{romaji english} coverImage{large} episodes format seasonYear averageScore';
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
  $('#lgrid').innerHTML=items.length?items.map(e=>`<div class="card"><img loading="lazy" src="${esc(e.cover)}" alt="">
    <div class="b"><div class="t">${esc(e.title)}</div><div class="m">${esc(e.format||'')} ${e.year||''}</div>
    <select data-st="${e.id}">${STATUSES.map(s=>`<option${s===e.status?' selected':''}>${s}</option>`).join('')}</select>
    <div class="prog"><button data-dec="${e.id}">-</button><span>Ep ${e.progress}${e.total?' / '+e.total:''}</span><button data-inc="${e.id}">+</button></div>
    <button data-rm="${e.id}">Remove</button></div></div>`).join(''):
    '<div class="empty">Nothing here yet. Head to Discover and add some titles.</div>';
}
$('#lq').oninput=$('#lf').onchange=renderLib;
$('#lgrid').onclick=e=>{
  const d=e.target.dataset;
  if(d.inc){const x=lib[d.inc];x.progress++;if(x.total&&x.progress>=x.total)x.status='Completed';save()}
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
  $('#dtitle').textContent=q?`Results for "${q}"`:'Trending now';
  $('#dgrid').innerHTML='<div class="empty">Loading...</div>';
  try{
    const d=await gql(`query($s:String){Page(perPage:30){media(type:ANIME,search:$s,sort:${q?'SEARCH_MATCH':'TRENDING_DESC'}){${MEDIA}}}}`,{s:q||null});
    found={};d.Page.media.forEach(m=>found[m.id]=m);
    $('#dgrid').innerHTML=d.Page.media.map(card).join('')||'<div class="empty">No results.</div>';
  }catch(e){$('#dgrid').innerHTML='<div class="empty">Could not reach AniList. Try again shortly.</div>'}
}
$('#sform').onsubmit=e=>{e.preventDefault();discover($('#sq').value.trim())};
$('#dgrid').onclick=e=>{
  const id=e.target.dataset.add;if(!id)return;const m=found[id];
  lib[id]={id,title:name(m),cover:m.coverImage.large,format:m.format,year:m.seasonYear,total:m.episodes,progress:0,status:'Planned'};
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
