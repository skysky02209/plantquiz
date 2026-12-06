(function(){
'use strict';
const P = window.PESTS, OI = window.ORDER_INFO, ORD = window.ORDERS;
const BY = Object.fromEntries(P.map(p=>[p.id,p]));
const $app = document.getElementById('app');
const img = id => `img/${String(id).padStart(2,'0')}.jpg`;

// ---------- storage ----------
const KEY='pest_v1';
function load(){try{return JSON.parse(localStorage.getItem(KEY))||{};}catch(e){return {};}}
let S = Object.assign({fav:[],mem:[],st:{},hist:[],mode:'choice',orders:[],onlyFav:false,skipMem:false,noRep:false,onlyWrong:false,n:10,seen:[],dexBy:'order',hide:false}, load());
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}}
const fav=id=>S.fav.includes(id), mem=id=>S.mem.includes(id);
function toggle(arr,id){const i=S[arr].indexOf(id); if(i<0)S[arr].push(id); else S[arr].splice(i,1); save();}
function mark(id,ok){const s=S.st[id]||(S.st[id]={c:0,w:0}); ok?s.c++:s.w++; save();}

// ---------- utils ----------
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]];}return a;};
const norm=s=>String(s).normalize('NFKC').toLowerCase().replace(/\(.*?\)/g,'').replace(/[\s\-·.,'"()\/]/g,'');
const isRight=(p,v)=>{v=norm(v); return !!v && [p.name,...(p.alias||[])].map(norm).includes(v);};
function toast(t){const el=document.getElementById('toast');el.textContent=t;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),1500);}
function acc(){let c=0,w=0;for(const k in S.st){c+=S.st[k].c||0;w+=S.st[k].w||0;}return {c,w,t:c+w,p:c+w?Math.round(c/(c+w)*100):null};}
const wrongIds=()=>P.filter(p=>(S.st[p.id]||{}).w>(S.st[p.id]||{}).c||((S.st[p.id]||{}).last===0)).map(p=>p.id);
const photo=(id,cls='')=>`<button class="ph ${cls}" data-zoom="${id}" aria-label="사진 크게 보기"><img src="${img(id)}" alt="해충 사진 ${id}" loading="lazy"><span class="zoom">🔍</span></button>`;
const infoBox=p=>{const o=OI[p.order];return `<div class="info">
 <div class="info-h"><b>${p.id}. ${esc(p.name)}</b> <i>${esc(p.sci)}</i></div>
 <div class="info-t"><span class="tag o">${esc(p.order)}</span><span class="tag">${esc(p.fam)}</span><span class="tag ${p.feed==='흡즙형'?'s':'c'}">${esc(p.feed)}</span></div>
 <dl><dt>분류</dt><dd>${esc(o.cls)} · ${esc(o.sys)}</dd><dt>판별</dt><dd>${esc(p.feat)}</dd><dt>피해</dt><dd>${esc(p.dmg)}</dd><dt>기주</dt><dd>${esc(p.host)}</dd></dl></div>`;};

// ---------- theme ----------
const themeBtn=document.getElementById('themeBtn');
function isDark(){const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches;}
function paintTheme(){themeBtn.textContent=isDark()?'☀️':'🌙';}
themeBtn.onclick=()=>{const n=isDark()?'light':'dark';document.documentElement.dataset.theme=n;try{localStorage.setItem('pest_theme',n);}catch(e){}paintTheme();};
paintTheme();

// ---------- lightbox ----------
const lb=document.getElementById('lb');
let lbIds=[],lbI=0;
function openLb(id,list){lbIds=list&&list.length?list:[id];lbI=Math.max(0,lbIds.indexOf(id));showLb();lb.classList.add('show');}
function showLb(){const id=lbIds[lbI];lb.querySelector('img').src=img(id);lb.querySelector('.lb-c').textContent=lbIds.length>1?`${lbI+1} / ${lbIds.length}`:'탭하면 닫혀요';}
lb.onclick=e=>{if(e.target.dataset.nav){e.stopPropagation();lbI=(lbI+ +e.target.dataset.nav+lbIds.length)%lbIds.length;showLb();return;}lb.classList.remove('show');};
document.addEventListener('keydown',e=>{if(!lb.classList.contains('show'))return;if(e.key==='Escape')lb.classList.remove('show');if(e.key==='ArrowRight'){lbI=(lbI+1)%lbIds.length;showLb();}if(e.key==='ArrowLeft'){lbI=(lbI-1+lbIds.length)%lbIds.length;showLb();}});
function bindZoom(root,list){root.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=e=>{e.stopPropagation();openLb(+b.dataset.zoom,list);});}

// ---------- pool ----------
function pool(){
  let p=P;
  if(S.orders.length) p=p.filter(x=>S.orders.includes(x.order));
  if(S.onlyFav) p=p.filter(x=>fav(x.id));
  if(S.onlyWrong) p=p.filter(x=>wrongIds().includes(x.id));
  if(S.skipMem) p=p.filter(x=>!mem(x.id));
  if(S.noRep){const q=p.filter(x=>!S.seen.includes(x.id)); if(q.length) p=q;}
  return p;
}

// ---------- HOME ----------
const MODES=[
 ['choice','🔢','사진 → 이름 고르기','같은 목에서 헷갈리는 보기 4개'],
 ['write','✍️','사진 → 이름 쓰기','이름을 직접 입력 (시험과 똑같이)'],
 ['classify','🗂️','사진 → 분류(목) 고르기','이 해충은 어느 무리?'],
 ['real','🎯','실전 (이름 + 목 + 가해 방식)','세 가지를 모두 맞혀야 정답'],
 ['rev','🔁','이름 → 사진 고르기','이름을 보고 맞는 사진 찾기']
];
function home(){
  const a=acc(), p=pool(), n=S.n==='all'?p.length:Math.min(S.n,p.length), wn=wrongIds().length;
  $app.innerHTML=`
  <section class="hero">
    <small>작물병충해관리기초 시험 대비</small>
    <h1>해충 사진 퀴즈</h1>
    <p>수업 슬라이드 50종 · 사진 보고 이름·분류 맞히기</p>
    <div class="kpis"><div class="kpi"><b>${S.mem.length}/50</b><span>외움</span></div><div class="kpi"><b>${a.p==null?'-':a.p+'%'}</b><span>정답률</span></div><div class="kpi"><b>${wn}</b><span>약한 종</span></div></div>
  </section>
  <h2 class="sec">문제 유형</h2>
  ${MODES.map(m=>`<button class="opt ${S.mode===m[0]?'on':''}" data-mode="${m[0]}"><span class="ic">${m[1]}</span><span><b>${m[2]}</b><small>${m[3]}</small></span><span class="rad">${S.mode===m[0]?'✓':''}</span></button>`).join('')}
  <h2 class="sec">범위 (목)</h2>
  <div class="chips" id="od">
    <button class="chip ${!S.orders.length?'on':''}" data-o="">전체</button>
    ${ORD.map(o=>`<button class="chip ${S.orders.includes(o)?'on':''}" data-o="${o}">${o} <small>${P.filter(x=>x.order===o).length}</small></button>`).join('')}
  </div>
  <div class="toggles">
    <button class="tg ${S.onlyWrong?'on':''}" data-t="onlyWrong"><span class="bx">${S.onlyWrong?'✓':''}</span><span><b>🔁 약한 종만</b><small>${wn}종</small></span></button>
    <button class="tg ${S.onlyFav?'on':''}" data-t="onlyFav"><span class="bx">${S.onlyFav?'✓':''}</span><span><b>⭐ 즐겨찾기만</b><small>${S.fav.length}종</small></span></button>
    <button class="tg ${S.skipMem?'on':''}" data-t="skipMem"><span class="bx">${S.skipMem?'✓':''}</span><span><b>외운 것 빼기</b><small>${S.mem.length}종 제외</small></span></button>
    <button class="tg ${S.noRep?'on':''}" data-t="noRep"><span class="bx">${S.noRep?'✓':''}</span><span><b>한 바퀴</b><small>중복 없이</small></span></button>
  </div>
  <h2 class="sec">문제 수</h2>
  <div class="chips" id="nq">${[10,20,30,'all'].map(v=>`<button class="chip ${S.n===v?'on':''}" data-n="${v}">${v==='all'?'전체 50':v+'문제'}</button>`).join('')}</div>
  <p class="count">출제 가능 <b>${p.length}종</b> · 이번에 <b>${n}문제</b></p>
  <button class="big" id="go" ${p.length<1?'disabled':''}>퀴즈 시작</button>
  <button class="big ghost" style="margin-top:10px" id="exam">📝 실전 모의고사 (번호순 50문제 · 이름 쓰기)</button>`;
  $app.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{S.mode=b.dataset.mode;save();home();});
  $app.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>{const o=b.dataset.o; if(!o) S.orders=[]; else {const i=S.orders.indexOf(o); i<0?S.orders.push(o):S.orders.splice(i,1);} save();home();});
  $app.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{S[b.dataset.t]=!S[b.dataset.t];save();home();});
  $app.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{const v=b.dataset.n;S.n=v==='all'?'all':+v;save();home();});
  document.getElementById('go').onclick=()=>{
    let q=shuf(pool()); q=q.slice(0,S.n==='all'?q.length:S.n);
    if(S.noRep){q.forEach(x=>{if(!S.seen.includes(x.id))S.seen.push(x.id);}); if(P.every(x=>S.seen.includes(x.id))) S.seen=[]; save();}
    startQuiz(q.map(c=>({c,mode:S.mode})),MODES.find(m=>m[0]===S.mode)[2]);
  };
  document.getElementById('exam').onclick=()=>startQuiz(P.map(c=>({c,mode:'write',num:true})),'실전 모의고사');
}

// ---------- QUIZ ----------
let Q=null;
function distract(c,k){
  const same=shuf(P.filter(x=>x.id!==c.id&&x.order===c.order)), other=shuf(P.filter(x=>x.id!==c.id&&x.order!==c.order));
  // 헷갈리는 쌍 우선
  const pr=window.PAIRS.filter(p=>p.ids.includes(c.id)).flatMap(p=>p.ids).filter(id=>id!==c.id).map(id=>BY[id]);
  const out=[]; for(const x of [...shuf(pr),...same,...other]){ if(out.length>=k)break; if(!out.includes(x)) out.push(x);} return out;
}
function startQuiz(items,label){
  Q={items:items.map(it=>{
    if(it.mode==='choice'||it.mode==='rev') return Object.assign({},it,{opts:shuf([it.c,...distract(it.c,3)])});
    if(it.mode==='classify') return Object.assign({},it,{opts:shuf([it.c.order,...shuf(ORD.filter(o=>o!==it.c.order)).slice(0,3)])});
    return it;
  }),i:0,ok:0,wrong:[],label,done:false};
  location.hash='quiz'; renderQ();
}
function renderQ(){
  if(!Q){location.hash='home';return;}
  const it=Q.items[Q.i], c=it.c, tot=Q.items.length; Q.done=false;
  const top=`<div class="qtop"><button class="x" id="qx">✕</button><div class="prog"><i style="width:${Q.i/tot*100}%"></i></div><span class="qn">${Q.i+1}/${tot}</span></div>`;
  let body='';
  if(it.mode==='rev'){
    body=`<div class="qcard"><div class="ask">이 해충의 사진은?</div><div class="stem term">${esc(c.name)}</div></div>
    <div class="revs">${it.opts.map(o=>`<button class="rv" data-id="${o.id}"><img src="${img(o.id)}" alt="보기"></button>`).join('')}</div>`;
  } else {
    const ask={choice:'이 해충의 이름은?',write:it.num?`${c.id}번 해충의 이름을 쓰세요`:'이 해충의 이름을 쓰세요',classify:'이 해충은 어느 무리?',real:'이름 · 목 · 가해 방식을 모두 맞히세요'}[it.mode];
    body=`<div class="qcard"><div class="ask">${ask}</div>${photo(c.id,'big-ph')}</div>`;
    if(it.mode==='choice') body+=`<div class="choices">${it.opts.map(o=>`<button class="ch" data-id="${o.id}">${esc(o.name)}</button>`).join('')}</div>`;
    if(it.mode==='classify') body+=`<div class="choices">${it.opts.map(o=>`<button class="ch" data-o="${o}">${esc(o)}</button>`).join('')}</div>`;
    if(it.mode==='write'||it.mode==='real') body+=`<input class="ans-in" id="ans" placeholder="해충 이름 입력" autocomplete="off" autocapitalize="off" spellcheck="false">`;
    if(it.mode==='real') body+=`<div class="sub-q">목</div><div class="chips" id="ro">${ORD.map(o=>`<button class="chip" data-ro="${o}">${o}</button>`).join('')}</div>
      <div class="sub-q">가해 방식</div><div class="chips" id="rf">${['흡즙형','저작형'].map(o=>`<button class="chip" data-rf="${o}">${o}</button>`).join('')}</div>`;
    if(it.mode==='write'||it.mode==='real') body+=`<div class="qbtns"><button class="big" id="sub">확인</button><button class="skip" id="skip">모르겠어요</button></div>`;
  }
  $app.innerHTML=top+body+`<div id="fb"></div>`;
  document.getElementById('qx').onclick=()=>{if(confirm('퀴즈를 그만둘까요?')){Q=null;location.hash='home';}};
  bindZoom($app);
  const fin=(ok,given)=>{ if(Q.done)return; Q.done=true; if(ok)Q.ok++; else Q.wrong.push({c,given}); mark(c.id,ok);
    const s=S.st[c.id]; s.last=ok?1:0; save();
    $app.querySelectorAll('.ch,.rv,.chip,#sub,#skip,#ans').forEach(b=>b.disabled=true);
    const last=Q.i===Q.items.length-1;
    document.getElementById('fb').innerHTML=`<div class="fb ${ok?'ok':'no'}"><b class="h">${ok?'⭕ 정답!':'❌ 오답'}</b>${!ok&&given?`<div class="given">내 답: ${esc(given)}</div>`:''}
      ${infoBox(c)}
      <div class="fb-act"><button class="star ${fav(c.id)?'on':''}" id="fv">⭐ 즐겨찾기</button><button class="star ${mem(c.id)?'on':''}" id="mm">✅ 외웠어요</button></div></div>
      <button class="big" id="next">${last?'결과 보기':'다음 문제'}</button>`;
    document.getElementById('fv').onclick=e=>{toggle('fav',c.id);e.target.classList.toggle('on');};
    document.getElementById('mm').onclick=e=>{toggle('mem',c.id);e.target.classList.toggle('on');};
    const nx=document.getElementById('next'); nx.onclick=()=>{Q.i++; Q.i>=Q.items.length?(location.hash='result'):renderQ();}; nx.focus({preventScroll:true});
    document.getElementById('fb').scrollIntoView({behavior:'smooth',block:'nearest'});
  };
  if(it.mode==='choice') $app.querySelectorAll('.ch').forEach(b=>b.onclick=()=>{const ok=+b.dataset.id===c.id; b.classList.add(ok?'ok':'no'); if(!ok)$app.querySelector(`.ch[data-id="${c.id}"]`).classList.add('ok'); fin(ok,ok?'':BY[b.dataset.id].name);});
  if(it.mode==='classify') $app.querySelectorAll('.ch').forEach(b=>b.onclick=()=>{const ok=b.dataset.o===c.order; b.classList.add(ok?'ok':'no'); if(!ok)$app.querySelector(`.ch[data-o="${c.order}"]`).classList.add('ok'); fin(ok,ok?'':b.dataset.o);});
  if(it.mode==='rev') $app.querySelectorAll('.rv').forEach(b=>b.onclick=()=>{const ok=+b.dataset.id===c.id; b.classList.add(ok?'ok':'no'); if(!ok)$app.querySelector(`.rv[data-id="${c.id}"]`).classList.add('ok'); fin(ok,ok?'':BY[b.dataset.id].name+'의 사진');});
  if(it.mode==='write'||it.mode==='real'){
    const inp=document.getElementById('ans'); let ro='',rf='';
    if(it.mode==='real'){
      $app.querySelectorAll('[data-ro]').forEach(b=>b.onclick=()=>{ro=b.dataset.ro;$app.querySelectorAll('[data-ro]').forEach(x=>x.classList.toggle('on',x===b));});
      $app.querySelectorAll('[data-rf]').forEach(b=>b.onclick=()=>{rf=b.dataset.rf;$app.querySelectorAll('[data-rf]').forEach(x=>x.classList.toggle('on',x===b));});
    }
    const go=()=>{ const v=inp.value.trim(); if(!v){toast('이름을 입력하세요');return;}
      if(it.mode==='real'&&(!ro||!rf)){toast('목과 가해 방식도 골라 주세요');return;}
      const nOk=isRight(c,v); let ok=nOk, g=v;
      if(it.mode==='real'){ ok=nOk&&ro===c.order&&rf===c.feed; g=`${v} · ${ro} · ${rf}`+(ok?'':` → ${nOk?'이름 ⭕':'이름 ❌'} / ${ro===c.order?'목 ⭕':'목 ❌'} / ${rf===c.feed?'가해 ⭕':'가해 ❌'}`);
        $app.querySelector(`[data-ro="${c.order}"]`).classList.add('cok'); $app.querySelector(`[data-rf="${c.feed}"]`).classList.add('cok'); }
      fin(ok,ok?'':g); };
    document.getElementById('sub').onclick=go;
    inp.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();go();}};
    document.getElementById('skip').onclick=()=>fin(false,'(모름)');
    if(matchMedia('(pointer:fine)').matches) inp.focus();
  }
}
function result(){
  if(!Q){location.hash='home';return;}
  const tot=Q.items.length, sc=Math.round(Q.ok/tot*100), wr=Q.wrong;
  if(!Q.saved){S.hist.unshift({t:Date.now(),label:Q.label,ok:Q.ok,tot});S.hist=S.hist.slice(0,30);save();Q.saved=true;}
  $app.innerHTML=`<div class="card result"><div style="color:var(--sub);font-weight:700">${esc(Q.label)} 결과</div><div class="sc">${sc}점</div><div>${tot}문제 중 <b>${Q.ok}개</b> 정답</div></div>
  ${wr.length?`<div class="card"><b>틀린 해충 ${wr.length}종</b><ul class="wl wl-ph">${wr.map(w=>`<li><button class="mini" data-zoom="${w.c.id}"><img src="${img(w.c.id)}" alt=""></button><div><b>${w.c.id}. ${esc(w.c.name)}</b> <span class="tag o">${esc(w.c.order)}</span>${w.given?`<small class="given">내 답: ${esc(w.given)}</small>`:''}<small>${esc(w.c.feat)}</small></div></li>`).join('')}</ul></div>`:'<div class="card" style="text-align:center">🎉 모두 맞혔어요!</div>'}
  <div class="row">${wr.length?'<button class="big" id="retry">틀린 것만 다시</button>':''}<button class="big ghost" id="home">처음으로</button></div>`;
  bindZoom($app,wr.map(w=>w.c.id));
  const items=Q.items;
  if(wr.length) document.getElementById('retry').onclick=()=>startQuiz(shuf(items.filter(it=>wr.some(w=>w.c.id===it.c.id))).map(it=>({c:it.c,mode:it.mode})),'틀린 문제 다시');
  document.getElementById('home').onclick=()=>{Q=null;location.hash='home';};
}

// ---------- DEX (도감) ----------
let dexQ='';
function dex(){
  const by=S.dexBy, q=norm(dexQ);
  const list=P.filter(p=>!q||[p.name,p.sci,p.host,p.order,p.fam,p.feat,String(p.id)].some(s=>norm(s).includes(q)));
  let groups;
  if(by==='order') groups=ORD.map(o=>[o,list.filter(p=>p.order===o)]);
  else if(by==='feed') groups=[['흡즙형',list.filter(p=>p.feed==='흡즙형')],['저작형',list.filter(p=>p.feed==='저작형')]];
  else groups=[['슬라이드 번호순',list]];
  $app.innerHTML=`<h2 class="sec">🗂️ 해충 도감 <span class="h-sub">50종 · 사진 탭하면 크게</span></h2>
  <input class="search" id="dq" placeholder="이름·작물·특징 검색 (예: 고추, 밀랍)" value="${esc(dexQ)}">
  <div class="seg">${[['order','목별'],['num','번호순'],['feed','가해 방식']].map(([k,t])=>`<button class="${by===k?'on':''}" data-by="${k}">${t}</button>`).join('')}</div>
  ${groups.filter(g=>g[1].length).map(([g,arr])=>`<div class="grp"><div class="grp-h"><b>${esc(g)}</b><small>${arr.length}종${OI[g]?' · '+esc(OI[g].cls):''}</small></div>
    ${OI[g]?`<div class="otip">${esc(OI[g].sys)} · 입틀: ${esc(OI[g].mouth)}<br>${esc(OI[g].tip)}</div>`:''}
    <div class="grp-b">${arr.map(p=>`<div class="dc"><button class="dc-ph" data-zoom="${p.id}"><img src="${img(p.id)}" alt="" loading="lazy"><span class="no">${p.id}</span></button>
      <div class="dc-b"><h3>${esc(p.name)} <button class="st ${fav(p.id)?'on':''}" data-f="${p.id}">⭐</button></h3><i>${esc(p.sci)}</i>
      <div class="tags"><span class="tag o">${esc(p.order)}</span><span class="tag">${esc(p.fam)}</span><span class="tag ${p.feed==='흡즙형'?'s':'c'}">${esc(p.feed)}</span></div>
      <p><b>판별</b> ${esc(p.feat)}</p><p><b>피해</b> ${esc(p.dmg)}</p><p class="host">🌱 ${esc(p.host)}</p></div></div>`).join('')}</div></div>`).join('')||'<p class="empty">검색 결과가 없어요</p>'}`;
  const dq=document.getElementById('dq'); dq.oninput=()=>{dexQ=dq.value;const pos=dq.selectionStart;dex();const n=document.getElementById('dq');n.focus();n.setSelectionRange(pos,pos);};
  $app.querySelectorAll('[data-by]').forEach(b=>b.onclick=()=>{S.dexBy=b.dataset.by;save();dex();});
  $app.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{toggle('fav',+b.dataset.f);b.classList.toggle('on');});
  bindZoom($app,list.map(p=>p.id));
}

// ---------- PAIRS (헷갈리는 쌍) ----------
function pairs(){
  $app.innerHTML=`<h2 class="sec">⚖️ 헷갈리는 해충 <span class="h-sub">${window.PAIRS.length}세트 · 사진 나란히 비교</span></h2>
  ${window.PAIRS.map((pr,k)=>`<div class="card pc"><div class="pc-h"><b>${esc(pr.t)}</b><button class="link" data-pq="${k}">이 세트로 퀴즈 ›</button></div>
    <div class="pp pp${pr.ids.length}">${pr.ids.map(id=>`<div><button class="mini" data-zoom="${id}"><img src="${img(id)}" alt=""></button><b>${id}. ${esc(BY[id].name)}</b><small>${esc(BY[id].order)}</small></div>`).join('')}</div>
    <p class="pnote">${esc(pr.n).replace(/ · /g,'<br>')}</p></div>`).join('')}`;
  bindZoom($app);
  $app.querySelectorAll('[data-pq]').forEach(b=>b.onclick=()=>{const pr=window.PAIRS[+b.dataset.pq];
    const items=shuf(pr.ids.map(id=>BY[id])).map(c=>({c,mode:'choice',opts:null}));
    Q=null; startQuiz(items,pr.t);
    Q.items.forEach(it=>{const others=pr.ids.filter(id=>id!==it.c.id).map(id=>BY[id]); it.opts=shuf([it.c,...others,...distract(it.c,3).filter(x=>!pr.ids.includes(x.id))].slice(0,4));});
    renderQ();});
}

// ---------- CHECK (암기 체크) ----------
function check(){
  const done=S.mem.length;
  $app.innerHTML=`<h2 class="sec">✅ 암기 체크 <span class="h-sub">사진 보고 이름 떠올리기</span></h2>
  <div class="mem-top"><b>${done}/50 외움</b><div class="mbar"><i style="width:${done/50*100}%"></i></div></div>
  <div class="sw"><span>이름 가리기 <small>탭하면 공개</small></span><button class="switch ${S.hide?'on':''}" id="hd"></button></div>
  <div class="ckg">${P.map(p=>`<div class="ckc ${mem(p.id)?'done':''}"><button class="dc-ph" data-zoom="${p.id}"><img src="${img(p.id)}" alt="" loading="lazy"><span class="no">${p.id}</span></button>
    <button class="nm ${S.hide?'hide':''}" data-r="${p.id}">${esc(p.name)}<small>${esc(p.order)}</small></button>
    <button class="ck" data-m="${p.id}">${mem(p.id)?'✅ 외움':'⬜ 외웠어요'}</button></div>`).join('')}</div>
  ${done?'<button class="big ghost danger" id="rs" style="margin-top:14px">외움 표시 모두 지우기</button>':''}`;
  document.getElementById('hd').onclick=()=>{S.hide=!S.hide;save();check();};
  $app.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>b.classList.toggle('hide'));
  $app.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{toggle('mem',+b.dataset.m);check();});
  const rs=document.getElementById('rs'); if(rs) rs.onclick=()=>{if(confirm('외움 표시를 모두 지울까요?')){S.mem=[];save();check();}};
  bindZoom($app,P.map(p=>p.id));
}

// ---------- DRUG (고추 약제) ----------
function drug(){
  const D=window.DRUGS, mk=v=>v?'<b class="o">○</b>':'<span class="x">✕</span>';
  $app.innerHTML=`<h2 class="sec">💊 고추 등록 약제 <span class="h-sub">대상작물: 고추(단고추류 포함)</span></h2>
  <div class="card tbl"><table class="pt"><thead><tr><th>상표명</th><th>품목명</th><th>작용<br>기작</th><th>담배<br>가루이</th><th>복숭아혹<br>진딧물</th><th>목화<br>진딧물</th></tr></thead>
  <tbody>${D.map(d=>`<tr><td><b>${d.b}</b></td><td>${d.p}${d.note?`<small>* ${d.note}</small>`:''}</td><td class="m m${d.m}">${d.m}</td><td>${mk(d.w)}</td><td>${mk(d.pe)}</td><td>${mk(d.ag)}</td></tr>`).join('')}</tbody></table></div>
  <div class="card"><b>🔑 시험 포인트</b><ul class="wl">
   <li><b>4a = 네오니코티노이드계</b><small>빅카드(클로티아니딘)·팬텀(디노테퓨란)·코니도(이미다클로프리드) → 서로 바꿔 뿌려도 같은 작용기작이라 교호살포 효과 없음</small></li>
   <li><b>23 = 지질 생합성 저해</b><small>지존(스피로메시펜): 담배가루이·응애 전문, 진딧물 등록 없음</small></li>
   <li><b>3a = 합성피레스로이드계</b><small>타스타(비펜트린): 진딧물·담배나방, 담배가루이 등록 없음</small></li>
   <li><b>5 = 스피노신계</b><small>엑설트(스피네토람): 담배가루이·총채벌레·나방, 진딧물 등록 없음</small></li>
  </ul><p class="src">출처: 농촌진흥청 농약안전정보시스템 · 제조사 등록표 (2026.11 확인). 등록은 바뀔 수 있으니 psis.rda.go.kr에서 최종 확인.</p></div>
  <button class="big" id="dq">약제 퀴즈 풀기</button>`;
  document.getElementById('dq').onclick=drugQuiz;
}
function drugQuiz(){
  const D=window.DRUGS, qs=[];
  D.forEach(d=>{qs.push({q:`<b>${d.b}</b>의 작용기작은?`,a:d.m,opts:['4a','23','3a','5']});
    qs.push({q:`<b>${d.b}</b>의 품목명은?`,a:d.p,opts:shuf([d.p,...shuf(D.filter(x=>x.p!==d.p).map(x=>x.p)).slice(0,3)])});
    [['w','담배가루이'],['pe','복숭아혹진딧물'],['ag','목화진딧물']].forEach(([k,n])=>qs.push({q:`<b>${d.b}</b>는 고추 <b>${n}</b>에 등록되어 있나?`,a:d[k]?'○ 등록':'✕ 미등록',opts:['○ 등록','✕ 미등록']}));});
  const list=shuf(qs).slice(0,12); let i=0,ok=0;
  const draw=()=>{ if(i>=list.length){$app.innerHTML=`<div class="card result"><div class="sc">${Math.round(ok/list.length*100)}점</div><div>${list.length}문제 중 <b>${ok}개</b> 정답</div></div><div class="row"><button class="big" id="ag">다시</button><button class="big ghost" id="bk">표로 돌아가기</button></div>`;document.getElementById('ag').onclick=drugQuiz;document.getElementById('bk').onclick=drug;return;}
    const it=list[i];
    $app.innerHTML=`<div class="qtop"><button class="x" id="qx">✕</button><div class="prog"><i style="width:${i/list.length*100}%"></i></div><span class="qn">${i+1}/${list.length}</span></div>
    <div class="qcard"><div class="ask">💊 고추 약제</div><div class="stem">${it.q}</div></div><div class="choices">${it.opts.map(o=>`<button class="ch">${esc(o)}</button>`).join('')}</div><div id="fb"></div>`;
    document.getElementById('qx').onclick=drug;
    $app.querySelectorAll('.ch').forEach(b=>b.onclick=()=>{const r=b.textContent===it.a; if(r)ok++; b.classList.add(r?'ok':'no'); $app.querySelectorAll('.ch').forEach(x=>{x.disabled=true; if(x.textContent===it.a)x.classList.add('ok');});
      document.getElementById('fb').innerHTML=`<button class="big" id="nx">${i===list.length-1?'결과 보기':'다음'}</button>`; document.getElementById('nx').onclick=()=>{i++;draw();};});
  }; draw();
}

// ---------- STATS ----------
function stats(){
  const a=acc();
  const ranked=P.map(p=>({p,s:S.st[p.id]||{c:0,w:0}})).filter(x=>x.s.w).sort((x,y)=>y.s.w-x.s.w||x.s.c-y.s.c).slice(0,10);
  const byO=ORD.map(o=>{let c=0,w=0;P.filter(p=>p.order===o).forEach(p=>{const s=S.st[p.id];if(s){c+=s.c;w+=s.w;}});return {o,c,w,p:c+w?Math.round(c/(c+w)*100):null};});
  $app.innerHTML=`<h2 class="sec">📊 내 기록</h2>
  <div class="stat-grid"><div class="card"><b>${a.t}</b><span>푼 문제</span></div><div class="card"><b>${a.p==null?'-':a.p+'%'}</b><span>정답률</span></div><div class="card"><b>${S.mem.length}</b><span>외운 종</span></div></div>
  <h2 class="sec">목별 정답률</h2><div class="card">${byO.map(x=>`<div class="wk"><span class="lb">${x.o}</span><span class="tr"><i style="width:${x.p||0}%"></i></span><span class="vl">${x.p==null?'-':x.p+'%'}</span></div>`).join('')}</div>
  <h2 class="sec">많이 틀린 해충 TOP 10</h2>
  ${ranked.length?`<div class="card"><ul class="wl wl-ph">${ranked.map(x=>`<li><button class="mini" data-zoom="${x.p.id}"><img src="${img(x.p.id)}" alt=""></button><div><b>${x.p.id}. ${esc(x.p.name)}</b><small>틀림 ${x.s.w} · 맞음 ${x.s.c} · ${esc(x.p.order)}</small></div></li>`).join('')}</ul></div>
   <button class="big" id="wq">이 해충들로 퀴즈</button>`:'<p class="empty">아직 틀린 해충이 없어요</p>'}
  <h2 class="sec">최근 기록</h2>${S.hist.length?`<div class="card"><ul class="wl">${S.hist.slice(0,10).map(h=>`<li><b>${esc(h.label)}</b> ${h.ok}/${h.tot} <small>${new Date(h.t).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}</small></li>`).join('')}</ul></div>`:'<p class="empty">아직 기록이 없어요</p>'}
  <button class="big ghost danger" id="clr" style="margin-top:14px">기록 초기화</button>`;
  bindZoom($app,ranked.map(x=>x.p.id));
  const wq=document.getElementById('wq'); if(wq) wq.onclick=()=>startQuiz(shuf(ranked.map(x=>x.p)).map(c=>({c,mode:'choice'})),'많이 틀린 해충');
  document.getElementById('clr').onclick=()=>{if(confirm('정답 기록과 최근 기록을 지울까요? (즐겨찾기·외움은 유지)')){S.st={};S.hist=[];S.seen=[];save();stats();}};
}

// ---------- router ----------
const R={home,quiz:renderQ,result,dex,pairs,check,drug,stats};
function route(){
  const h=(location.hash||'#home').slice(1), fn=R[h]||home;
  document.body.classList.toggle('in-quiz',h==='quiz');
  document.querySelectorAll('.tabbar a').forEach(a=>a.classList.toggle('on',a.dataset.tab===(h==='result'||h==='quiz'?'home':h)));
  fn(); if(h!=='quiz') window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);
route();
})();
