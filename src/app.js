// ---------- helpers
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const pick=a=>a[Math.floor(Math.random()*a.length)];
const CAT=Object.fromEntries(CATS.map(c=>[c[0],{name:c[1],col:c[2]}]));
const PBY=Object.fromEntries(PROCS.map(p=>[p.id,p]));
let LS=null;try{LS=window.localStorage;LS.setItem('_t','1')}catch(e){LS=null}
let S={p:{},xp:0,streak:0,day:''};
try{const r=LS&&LS.getItem('b1s1');if(r)S=Object.assign(S,JSON.parse(r))}catch(e){}
// v20 memory fields (added, old fields untouched)
if(!S.sr||typeof S.sr!=='object')S.sr={};      // spaced review: id -> [box, due day, times wrong, times seen]
if(typeof S.say!=='boolean')S.say=true;          // "say it first" mode
if(!S.td||typeof S.td!=='object')S.td={};
if(!S.rq||typeof S.rq!=='object')S.rq={};        // required items marked learned        // today's plan ticks
const save=()=>{try{LS&&LS.setItem('b1s1',JSON.stringify(S))}catch(e){}};
const today=()=>new Date().toISOString().slice(0,10);
const dn=()=>{const d=new Date();return Math.floor((d.getTime()-d.getTimezoneOffset()*6e4)/864e5)};
function touchDay(){const t=today();if(S.day===t)return;const y=new Date(Date.now()-864e5).toISOString().slice(0,10);S.streak=(S.day===y)?S.streak+1:1;S.day=t;save()}
function plan(){if(S.td.d!==dn())S.td={d:dn(),r:0,w:0,m:0};return S.td}
function tick(k){plan()[k]=1;save()}
const stars=id=>(S.p[id]&&S.p[id].stars)||0;
const starStr=n=>'★'.repeat(n)+'☆'.repeat(3-n);
const reqDone=()=>REQ.filter(r=>S.rq[r.n]).length;
const mastery=()=>Math.round(PROCS.reduce((a,p)=>a+stars(p.id),0)/(PROCS.length*3)*100);
const level=()=>1+Math.floor(S.xp/200);
function addXP(n){S.xp+=n;save()}
const allForms=()=>{const m={};PROCS.forEach(p=>p.forms.forEach(f=>{m[f[0]]=f[1]}));return m};
const FORMS=allForms();
function vibrate(){try{navigator.vibrate&&navigator.vibrate(60)}catch(e){}}
const hs=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33+s.charCodeAt(i))|0;return (h>>>0).toString(36)};
const plain=s=>String(s).replace(/<[^>]*>/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
const qid=q=>q.id||('q'+hs(plain(q.q)+'|'+q.a));
// "Which paragraph" questions (M.A.xxx, 145.A.xxx, CAMO.A.xxx) are left out of drills, review and quizzes
const PARA_RE=/\b(M|145|CAMO|66|147)\.A\.\d/;
const isPara=q=>PARA_RE.test(plain(q.q)+' '+q.a);

// ---------- question generators: {q, a, opts[], why, pid, wr[]}
function mk(q,a,wr,why,pid){const all=[...new Set(wr.filter(x=>x&&x!==a))];const w=shuffle(all).slice(0,3);return{q,a,opts:shuffle([a,...w]),why:why||'',pid,wr:all}}
function qDec(p){return p.dec.map(d=>mk(d[0],d[1],d[2].split('|'),d[3]||p.trick,p.id))}
function qNext(p,i){if(p.steps.length<3)return null;if(i===undefined)i=Math.floor(Math.random()*(p.steps.length-1));
 return mk('<span class="ctx">'+esc(p.t)+'</span>After this step, what comes NEXT?<div class="stepq">'+esc(p.steps[i][0])+'</div>',p.steps[i+1][0],p.steps.filter((s,k)=>k!==i&&k!==i+1).map(s=>s[0]),'Step '+(i+2)+' of '+p.steps.length+'. '+p.trick,p.id)}
function qFirst(p){return mk('<span class="ctx">'+esc(p.t)+'</span>'+esc(p.trig)+'<br><b>What is your FIRST step?</b>',p.steps[0][0],p.steps.slice(1).map(s=>s[0]),p.trick,p.id)}
function qForm(p,f){if(!p.forms.length)return null;f=f||pick(p.forms);const codes=Object.keys(FORMS).filter(c=>c!==f[0]&&/^(QTR|QCAA)/.test(c));
 return mk('<span class="ctx">'+esc(p.t)+'</span>Which form / record is the <b>'+esc(f[1])+'</b>?',f[0],codes,'Where to find: '+p.ref,p.id)}
function qRef(p){return mk('Where do you find the procedure: <b>'+esc(p.t)+'</b>?',p.ref,PROCS.filter(x=>x.ref!==p.ref).map(x=>x.ref),p.trick,p.id)}
const whoSteps=p=>p.steps.filter(x=>x[1]&&x[1]!=='CS'&&x[1]!=='All'&&x[1]!=='Team');
function qWho(p,st){const s=whoSteps(p);if(!s.length)return null;st=st||pick(s);
 const whos=[...new Set(PROCS.flatMap(x=>x.steps.map(y=>y[1])))].filter(w=>w&&w!==st[1]&&w!=='All'&&w!=='Team');
 return mk('<span class="ctx">'+esc(p.t)+'</span>Who does this?<div class="stepq">'+esc(st[0])+'</div>',st[1],whos,p.trick,p.id)}
function qMix(p){return [qFirst(p),qNext(p),qForm(p),qRef(p),qWho(p),...qDec(p)].filter(Boolean)}
function boardQs(){return BOARD.map(b=>mk('Where do you find / what is the reference for: <b>'+esc(b[0])+'</b>?',b[1],BOARD.filter(x=>x[1]!==b[1]).map(x=>x[1]),b[2]+' Trick: '+b[3],null))}
function boardTrickQs(){return BOARD.map(b=>mk('Which memory trick belongs to <b>'+esc(b[0])+'</b>?',b[3],BOARD.filter(x=>x!==b).map(x=>x[3]),b[1],null))}

// ---------- key topics and memory hooks
const HK=Object.fromEntries(HOOKS.map(h=>[h[0],{name:h[1],col:h[2],hook:h[3],facts:h[4]}]));
const WEAK_RE={
 jss:/2-1-3|3\.2\.3|3\.2\.14|job description|certification privileges|duties and responsibilit|scope of (certification|authori)|your scope/i,
 tor:/\bMOR\b|occurrence report|\bAQD\b|QCAR[- ]?004|72 hours|12 hours|TOR (report|criteria|reporting)|\bGOR\b/i,
 bdd:/\bBDD\b|base deferred|800 FH|TPM 2\.4\.6/i,
 apr:/AMO\/03|EASA\.145|UK\.145|OT\/002|OT\/MTO|147\.0073|approval number/i,
 crs:/before (you |I )?sign|conditions?.{0,40}(CRS|release)|145\.A\.50|MOE 2\.16|TPM 2\.2\.4|certificate of release/i,
 p66:/Part[- ]?66|\bB2L\b|\bB3\b|licen[cs]e categor|\bAML\b|aircraft maintenance licen/i
};
function tagsOf(q){const t=plain(q.q)+' '+q.a;const out=Object.keys(WEAK_RE).filter(k=>WEAK_RE[k].test(t));
 if(q.pid==='crs8'&&!out.includes('crs'))out.push('crs');if(q.pid==='tor'&&!out.includes('tor'))out.push('tor');
 if(q.bi!==undefined&&BANKQ[q.bi][0]==='p66'&&!out.includes('p66'))out.push('p66');return out}

// ---------- every question in the app, in one list (for review and the drill)
const BT=Object.fromEntries(BANK_TOPICS.map(t=>[t[0],{name:t[1],col:t[2]}]));
const bid=r=>{let h=5381;const s=r[0]+':'+r[1];for(let i=0;i<s.length;i++)h=(h*33+s.charCodeAt(i))|0;return 'b'+(h>>>0).toString(36)};
const BIDS=BANKQ.map(bid);
function bankWhy(r){return (r[5]?r[5]+' ':'')+'📍 '+r[4]+(r[6]?'':' (page not checked)')}
const pastQ=x=>({k:'say',q:esc(x[1]),a:x[2],why:'📍 '+x[3]+(x[4]?'':' (check in the manual)'),grp:x[0]});
let ALLQ=null,QBY={};
function catalog(){if(ALLQ)return ALLQ;const L=[];
 const add=(q,src)=>{if(!q||!q.q||isPara(q))return;q.k=q.k||'mc';if(q.k==='mc'&&(!q.wr||q.wr.length<3))return;const id=qid(q);if(QBY[id])return;q.id=id;q.src=src;q.tags=tagsOf(q);QBY[id]=q;L.push(q)};
 PROCS.forEach(p=>{add(qFirst(p),'Procedures');for(let i=0;i<p.steps.length-1;i++)add(qNext(p,i),'Procedures');p.forms.forEach(f=>add(qForm(p,f),'Procedures'));add(qRef(p),'Procedures');whoSteps(p).forEach(st=>add(qWho(p,st),'Procedures'));qDec(p).forEach(q=>add(q,'Procedures'))});
 PASTQ.forEach(x=>add(pastQ(x),'Board Questions'));
 boardQs().concat(boardTrickQs()).forEach(q=>add(q,'Board 20'));
 legQs().forEach(q=>add(q,'Legislation (M10)'));
 regQs().forEach(q=>add(q,'Regulations'));
 whereQs().forEach(q=>add(q,'Where to Find'));
 manQs().forEach(q=>add(q,'Manuals'));
 defQs().forEach(q=>add(q,'What is...?'));
 BANKQ.forEach((r,i)=>{const q=mk(esc(r[1]),r[2],r[3],bankWhy(r),null);q.id=BIDS[i];q.bi=i;add(q,'Question Bank')});
 reqQs().forEach(q=>add(q,'Required items'));
 ALLQ=L;return L}

// ---------- memory engine: missed questions come back after 1, 2, 4, 7, 14 days
const INT=[0,1,2,4,7,14,30];
function rec(id,ok,track){if(!id)return;const d=dn();let r=S.sr[id];
 if(!r){if(ok&&!track)return;r=S.sr[id]=[0,d,0,0]}
 r[3]=(r[3]||0)+1;
 if(ok){if(r[0]===0){r[0]=2;r[1]=d+INT[2]}else if(r[1]<=d){r[0]=Math.min(r[0]+1,6);r[1]=d+INT[r[0]]}}
 else{r[0]=1;r[1]=d+1;r[2]=(r[2]||0)+1}
 save()}
function dueIds(){catalog();const d=dn();return Object.keys(S.sr).filter(id=>QBY[id]&&S.sr[id][0]>0&&S.sr[id][0]<6&&S.sr[id][1]<=d)
 .sort((a,b)=>(S.sr[a][1]-S.sr[b][1])||((S.sr[b][2]||0)-(S.sr[a][2]||0)))}
// Old Question Bank "Missed" list joins the review once (keeps S.bm as it is)
if(!S.mig20){if(S.bm&&typeof S.bm==='object'){const d=dn();Object.keys(S.bm).forEach(id=>{if(S.bm[id]&&!S.sr[id])S.sr[id]=[1,d,1,1]})}S.mig20=1;save()}
function topicStat(k){catalog();const pool=ALLQ.filter(q=>q.tags.includes(k));let strong=0,shaky=0;
 pool.forEach(q=>{const r=S.sr[q.id];if(!r)return;if(r[0]>=3)strong++;else shaky++});return {n:pool.length,strong,shaky,fresh:pool.length-strong-shaky}}
function statBar(st){const w=x=>Math.round(x/Math.max(1,st.n)*100);return `<div class="sbar"><i class="s1" style="width:${w(st.strong)}%"></i><i class="s2" style="width:${w(st.shaky)}%"></i></div>`}


// ---------- the 43 required items (QTR/DOC/201 Appendix V)
document.addEventListener('click',e=>{const li=e.target.closest&&e.target.closest('.notes.tm li');if(li)li.classList.add('rv')});
const RBY=Object.fromEntries(REQ.map(r=>[r.n,r]));
function reqQs(){const q=[];const allAns=REQ.flatMap(r=>r.rc.map(p=>p[1]));const refs=REQ.map(r=>r.w.length?r.w[0][1]:'').filter(Boolean);
 REQ.forEach(r=>{r.rc.forEach(p=>{const near=r.rc.map(x=>x[1]).filter(a=>a!==p[1]);const x=mk('<span class="ctx">Item '+r.n+': '+esc(r.t)+'</span>'+esc(p[0]),p[1],near.concat(shuffle(allAns)).slice(0,12),'📍 '+(r.w.length?r.w.map(w=>w[1]).join('; '):''),null);x.rq=r.n;q.push(x)});
  const w=r.w.find(w=>!/Not in these notes/.test(w[1]));if(w){const x=mk('<span class="ctx">Item '+r.n+'</span>Where do you find: <b>'+esc(r.t)+'</b> ('+esc(w[0])+')?',w[1],refs.filter(f=>f!==w[1]),'📍 '+w[1],null);x.rq=r.n;q.push(x)}});
 return q}
function reqRow(r){return `<button class="rrow ${S.rq[r.n]?'done':''}" data-item="${r.n}"><span class="rn">${r.n}</span><span class="rt">${esc(r.t)}<small>${r.st==='Full'?'':r.st==='Partial'?'Partly in these notes':'Look up in the manual'}</small></span><span class="rk">${S.rq[r.n]?'✓':''}</span></button>`}
function vReq(m){catalog();const nq=ALLQ.filter(q=>q.rq).length;
 m.innerHTML=`<h2>📋 The 43 required items</h2><p class="hint">Procedure assessment list, Certifying staff - Base (QTR/DOC/201 Appendix V). Open an item, read it, tap "Test me" to recall it, then quiz yourself.</p>
 <div class="hero"><div><div class="big">${reqDone()}</div><div class="sub">learned</div></div><div><div class="big">43</div><div class="sub">items</div></div><div><div class="big">${nq}</div><div class="sub">questions</div></div></div>
 <button class="bigbtn" data-drill="req"><b>📋 Quiz the 43 items</b><span>20 questions, the ones you miss first. Missed ones come back in Review.</span></button>
 <div class="cathead" style="--c:#0d9488">Documents (items 1 to 20)</div>${REQ.filter(r=>r.n<=20).map(reqRow).join('')}
 <div class="cathead" style="--c:#2563eb">Procedures (items 21 to 43)</div>${REQ.filter(r=>r.n>20).map(reqRow).join('')}
 <p class="hint">"Partly in these notes" and "Look up" items tell you what to find in the current manual.</p>`}
function vItem(m){const r=RBY[cur]||REQ[0];if(!G)G={tm:false};catalog();const nq=ALLQ.filter(q=>q.rq===r.n).length;
 const cov=r.st==='Full'?'':`<div class="cov">${r.st==='Partial'?'Partly in these notes':'Not in these notes'}: see "Check in the manual" below.</div>`;
 m.innerHTML=`<div class="phead" style="--c:${r.kind==='Document'?'#0d9488':'#2563eb'}"><div class="pcat">Item ${r.n} of 43 · ${r.kind}</div><h1>${esc(r.t)}</h1>${r.w.length?`<div class="ref">📍 Where to find: <b>${esc(r.w[0][1])}</b></div>`:''}</div>
 ${cov}${r.key?`<div class="trick"><b>In one line</b>${r.key}</div>`:''}
 <div class="rowh"><h3>Notes</h3><button class="pchip ${G.tm?'on':''}" data-tm="1">${G.tm?'Show all':'🙈 Test me'}</button></div>
 ${G.tm?'<p class="hint">Say each line out loud, then tap it to check.</p>':''}
 <div class="notes ${G.tm?'tm':''}">${r.h}</div>
 <div class="ctl">${nq?`<button class="btn" data-drill="req:${r.n}">▶ Quiz this item (${nq})</button>`:''}<button class="btn ${S.rq[r.n]?'':'ghost'}" data-lrn="${r.n}">${S.rq[r.n]?'✓ Learned':'Mark learned'}</button></div>
 <div class="ctl"><button class="btn ghost" data-item="${r.n>1?r.n-1:43}">◀ Back</button><button class="btn ghost" data-go="req">All 43</button><button class="btn ghost" data-item="${r.n<43?r.n+1:1}">Next ▶</button></div>`}

// ---------- router
let view='home',cur=null,G=null;
function go(v,arg){view=v;cur=arg||cur;G=null;render();window.scrollTo(0,0)}
const NAVOF={item:'req',proc:'home',mission:'home',lib:'home',sim:'home',board:'home',forms:'home',regs:'home',paras:'home',where:'home',man:'home',defs:'home',leg:'home',past:'home',bank:'home'};
function render(){touchDay();const m=$('#main');
 ({req:vReq,item:vItem,home:vHome,proc:vProc,mission:vMission,sim:vSim,board:vBoard,forms:vForms,exam:vExam,lib:vLib,regs:vRegs,paras:vParas,where:vWhere,man:vMan,defs:vDefs,leg:vLeg,past:vPast,bank:vBank,drill:vDrill,review:vReview,run:vRun,hooks:vHooks})[view](m);
 const nv=view==='run'?(G&&G.kind==='rev'?'review':'drill'):(NAVOF[view]||view);
 document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('on',b.dataset.go===nv));
 const n=dueIds().length,bd=$('#dueBadge');if(bd){bd.textContent=n>99?'99+':n;bd.style.display=n?'':'none'}}

// ---------- home
function recommend(){return PROCS.slice().sort((a,b)=>{const sa=stars(a.id),sb=stars(b.id);if(sa!==sb)return sa-sb;const la=(S.p[a.id]||{}).last||'',lb=(S.p[b.id]||{}).last||'';return la<lb?-1:1})}
function vHome(m){const ri=REQ.find(r=>!S.rq[r.n]),pl=plan(),due=dueIds().length,rp=recommend()[0],done=(pl.r?1:0)+(pl.w?1:0)+(pl.m?1:0);
 const step=(ok,ico,title,sub,btn)=>`<div class="pstep ${ok?'done':''}"><div class="pico">${ok?'✓':ico}</div><div class="ptx"><b>${title}</b><span>${sub}</span></div>${btn}</div>`;
 m.innerHTML=`<div class="hero"><div><div class="big">${reqDone()}/43</div><div class="sub">items learned</div></div>
 <div><div class="big">${S.streak||0}🔥</div><div class="sub">day streak</div></div>
 <div><div class="big">${level()}</div><div class="sub">level · ${S.xp} XP</div></div></div>
 <div class="plan"><div class="planh"><b>Today's plan</b><span>${done} of 3 done</span></div>
 ${step(pl.r,'🔁','Review',due?`${due} question${due===1?'':'s'} due today`:'Nothing due. Missed questions come back here.',`<button class="sbtn" data-go="review">${due?'Start':'Open'}</button>`)}
 ${step(pl.w,'🎯','Key topics drill','20 questions on the 6 key topics',`<button class="sbtn" data-drill="all">Start</button>`)}
 ${step(pl.m,'📋','Learn one required item',ri?('Item '+ri.n+': '+esc(ri.t)):'All 43 learned. Pick any to revise.',`<button class="sbtn" data-item="${ri?ri.n:1}">Open</button>`)}
 </div>
 <button class="bigbtn" data-go="req"><b>📋 The 43 required items</b><span>QTR/DOC/201 Appendix V: 20 documents and 23 procedures. Learn, test yourself, quiz.</span></button>
 <h2>Key topics</h2><p class="hint">The board asks these on every topic. Green = strong, amber = still shaky, grey = not drilled yet. Tap one to drill it.</p>
 ${HOOKS.map(h=>{const st=topicStat(h[0]);return `<button class="wrow" data-drill="${h[0]}" style="--c:${h[2]}"><span class="wn">${esc(h[1])}</span><span class="wc">${st.strong} / ${st.n} strong</span>${statBar(st)}</button>`}).join('')}
 <div class="ctl"><button class="btn ghost" data-go="hooks">🧠 Read the memory hooks</button></div>
 <div class="toggle"><div><b>Say it first</b><span>In Review and Drill, say the answer out loud before you see the choices. This trains recall, like the board.</span></div><button class="sw ${S.say?'on':''}" data-say="1" aria-label="Say it first"><i></i></button></div>
 <h2>Practice</h2>
 <div class="games">
  <button class="game" data-go="exam" style="--c:#2563eb"><b>🎓 Mock Board</b><span>24 questions, 50/50. Pass 75%.</span></button>
  <button class="game" data-go="past" style="--c:#be123c"><b>🎯 Board Questions</b><span>${PASTQ.length} real past questions. Say it, then check.</span></button>
  <button class="game" data-go="sim" style="--c:#dc2626"><b>🛫 Shift Simulator</b><span>Real situations, 3 lives.</span></button>
  <button class="game" data-go="bank" style="--c:#475569"><b>🗂️ Question Bank</b><span>${BANKQ.length} questions by topic.</span></button>
  <button class="game" data-go="board" style="--c:#0d9488"><b>📚 Board 20</b><span>The 20 documents.</span></button>
  <button class="game" data-go="leg" style="--c:#b45309"><b>📜 Legislation (M10)</b><span>Laws, QCARs, Part-66, 145.</span></button>
  <button class="game" data-go="regs" style="--c:#7c3aed"><b>⚖️ Regulations</b><span>Every Part and its title.</span></button>
  <button class="game" data-go="where" style="--c:#dc2626"><b>📍 Where to Find</b><span>Answer like the board.</span></button>
  <button class="game" data-go="man" style="--c:#0f766e"><b>📚 Manuals</b><span>Parts, sections, supplements.</span></button>
  <button class="game" data-go="defs" style="--c:#ea580c"><b>❓ What is...?</b><span>Meanings in one line.</span></button>
  <button class="game" data-go="forms" style="--c:#d97706"><b>🧾 Form Match</b><span>Form numbers and uses.</span></button>
 </div>
 <h2>All procedures</h2><p class="hint">${mastery()}% mastered. Open one, then tap "Test me" to recall the steps.</p>${CATS.map(c=>`<div class="cathead" style="--c:${c[2]}">${c[1]}</div>`+PROCS.filter(p=>p.cat===c[0]).map(p=>card(p)).join('')).join('')}
 <p class="foot">Progress is saved on this phone only. A study aid: the current company manuals always win. B1 Board Study v1</p>`}
function card(p){const c=CAT[p.cat];return `<button class="pcard" data-proc="${p.id}" style="--c:${c.col}"><span class="pt">${esc(p.t)}</span><span class="pr">${esc(p.ref)}</span><span class="st">${starStr(stars(p.id))}</span></button>`}
function vLib(m){m.innerHTML=`<h2>Procedure library</h2>`+CATS.map(c=>`<div class="cathead" style="--c:${c[2]}">${c[1]}</div>`+PROCS.filter(p=>p.cat===c[0]).map(p=>card(p)).join('')).join('')}

// ---------- learn a procedure (with "Test me": hide the steps and recall them)
function vProc(m){const p=PBY[cur],c=CAT[p.cat];if(!G)G={hide:false,rv:{}};tick('m');
 const steps=p.steps.map((s,i)=>G.hide&&!G.rv[i]?`<li class="hid" data-rv="${i}"><span>Step ${i+1}: say it, then tap</span></li>`:`<li><span>${esc(s[0])}</span><span class="chips">${s[1]?`<i class="who">${esc(s[1])}</i>`:''}${s[2]?`<i class="form">${esc(s[2])}</i>`:''}</span></li>`).join('');
 m.innerHTML=`<div class="phead" style="--c:${c.col}"><div class="pcat">${c.name}</div><h1>${esc(p.t)}</h1><div class="ref">📍 Where to find: <b>${esc(p.ref)}</b></div><div class="st">${starStr(stars(p.id))}</div></div>
 <div class="trig"><b>Situation</b>${esc(p.trig)}</div>
 <div class="trick"><b>Memory trick</b>${esc(p.trick)}</div>
 <div class="rowh"><h3>Steps</h3><button class="pchip ${G.hide?'on':''}" data-hide="1">${G.hide?'Show all steps':'🙈 Test me'}</button></div>
 <ol class="steps">${steps}</ol>
 ${p.forms.length?`<h3>Forms</h3><table class="ft">${p.forms.map(f=>`<tr><td><b>${esc(f[0])}</b></td><td>${esc(f[1])}</td></tr>`).join('')}</table>`:''}
 <h3>Traps</h3><ul class="traps">${p.traps.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>
 <div class="ans"><b>Board answer</b>${esc(p.board)}</div>
 <div class="ctl"><button class="btn" data-mission="${p.id}">▶ Start mission</button><button class="btn ghost" data-go="home">Home</button></div>`}

// ---------- memory hooks
function vHooks(m){if(!G)G={hid:{}};
 m.innerHTML=`<h2>🧠 Memory hooks</h2><p class="hint">One hook for each key topic. Read the hook out loud. Then tap "Test me", say each fact, and tap to check.</p>`+
 HOOKS.map(h=>{const st=topicStat(h[0]),hid=G.hid[h[0]];return `<div class="hook" style="--c:${h[2]}"><div class="hh"><b>${esc(h[1])}</b><span>${st.strong} / ${st.n} strong</span></div>${statBar(st)}
 <div class="hk">${esc(h[3])}</div>
 <ul class="hf">${h[4].map((f,i)=>hid&&!hid[i]?`<li class="hid" data-hr="${h[0]}:${i}">Fact ${i+1}: say it, then tap</li>`:`<li>${esc(f[0])} <small>📍 ${esc(f[1])}</small></li>`).join('')}</ul>
 <div class="ctl"><button class="btn ghost" data-ht="${h[0]}">${hid?'Show all':'🙈 Test me'}</button><button class="btn" data-drill="${h[0]}">🎯 Drill this</button></div></div>`}).join('')}

// ---------- drill picker
function vDrill(m){
 m.innerHTML=`<h2>🎯 Key topics drill</h2><p class="hint">Questions from every part of the app on the 6 key topics the board always asks. Missed ones come back at the end, and again tomorrow in Review.</p>
 <button class="bigbtn" data-drill="all"><b>All 6 topics, mixed</b><span>20 questions</span></button>`+
 HOOKS.map(h=>{const st=topicStat(h[0]);return `<button class="wrow" data-drill="${h[0]}" style="--c:${h[2]}"><span class="wn">${esc(h[1])}</span><span class="wc">${st.n} questions · ${st.strong} strong</span>${statBar(st)}</button>`}).join('')}
function startDrill(t){catalog();const d=dn();
 if(String(t).startsWith('req')){const n=t.split(':')[1];const pool=ALLQ.filter(q=>q.rq&&(!n||q.rq===+n));
  const sc=q=>{const r=S.sr[q.id];if(!r)return 1;if(r[1]<=d&&r[0]<6)return 0;return 2+r[0]};const g={};shuffle(pool).forEach(q=>{const s=sc(q);(g[s]=g[s]||[]).push(q)});
  const ids=Object.keys(g).sort((a,b)=>a-b).flatMap(k=>g[k]).slice(0,20).map(q=>q.id);view='run';G={kind:'drill',t,ids,i:0,ok:0,first:new Set(),again:new Set(),missed:[]};render();window.scrollTo(0,0);return}
 const score=q=>{const r=S.sr[q.id];if(!r)return 1;if(r[1]<=d&&r[0]<6)return 0;return 2+r[0]};
 const order=pool=>{const g={};shuffle(pool).forEach(q=>{const s=score(q);(g[s]=g[s]||[]).push(q)});return Object.keys(g).sort((a,b)=>a-b).flatMap(k=>g[k])};
 let ids;
 if(t==='all'){const per=HOOKS.map(h=>order(ALLQ.filter(q=>q.tags.includes(h[0]))));const seen=new Set();ids=[];let i=0;
  while(ids.length<20&&per.some(l=>l.length)){const l=per[i%per.length];i++;while(l.length){const q=l.shift();if(!seen.has(q.id)){seen.add(q.id);ids.push(q.id);break}}}}
 else ids=order(ALLQ.filter(q=>q.tags.includes(t))).slice(0,20).map(q=>q.id);
 view='run';G={kind:'drill',t,ids,i:0,ok:0,first:new Set(),again:new Set(),missed:[]};render();window.scrollTo(0,0)}

// ---------- review (spaced)
function vReview(m){const ids=dueIds();
 if(!ids.length){m.innerHTML=`<h2>🔁 Review</h2><div class="result"><div class="big">✅</div><h2>Nothing due today</h2><p>Every question you miss in any game comes back here after 1 day, then 2, 4, 7 and 14 days, until you know it.</p></div><div class="ctl"><button class="btn" data-drill="all">🎯 Key topics drill</button><button class="btn ghost" data-go="home">Home</button></div>`;tick('r');return}
 view='run';G={kind:'rev',t:'',ids:ids.slice(0,20),i:0,ok:0,first:new Set(),again:new Set(),missed:[]};vRun(m)}

// ---------- one runner for Review and Drill
function vRun(m){const total=G.ids.length,title=G.kind==='rev'?'🔁 Review':String(G.t).startsWith('req')?'📋 '+(G.t==='req'?'Required items quiz':'Item '+G.t.split(':')[1]+' quiz'):'🎯 '+(G.t==='all'?'Key topics drill':HK[G.t].name);
 const hdr=`<div class="mhead"><button class="x" data-go="${G.kind==='rev'?'home':String(G.t).startsWith('req')?'req':'drill'}">✕</button><div><b>${esc(title)}</b><div class="stg">${Math.min(G.i+1,total)} of ${total}${G.again.size?' · '+G.again.size+' to repeat':''}</div></div><div class="err">✅ ${G.ok}</div></div><div class="pbar"><i style="width:${Math.round(G.i/Math.max(1,total)*100)}%"></i></div>`;
 if(!total){m.innerHTML=hdr+`<p class="hint">No questions found.</p>`;return}
 if(G.i>=total){if(!G.saved){addXP(G.ok*4);tick(G.kind==='rev'?'r':'w');G.saved=1}const fr=G.first.size||1,pc=Math.round(G.ok/fr*100),more=G.kind==='rev'?dueIds().length:0;
  m.innerHTML=hdr+`<div class="result"><div class="big">${pc}%</div><h2>${pc>=75?'Above the pass mark ✅':'Keep going, it sticks with repeats'}</h2><p>${G.ok} of ${G.first.size} right first time. +${G.ok*4} XP</p></div>
  ${G.missed.length?`<h3>Remember these</h3>${G.missed.map(id=>{const q=QBY[id];return `<div class="rcard" style="border-left-color:#b91c1c"><p class="rf">${esc(plain(q.q))}</p><p><b>${esc(q.a)}</b></p><p class="rf">${esc(plain(q.why))}</p></div>`}).join('')}<p class="hint">These come back tomorrow in Review.</p>`:'<p class="hint">No mistakes. These come back in a few days to keep them fresh.</p>'}
  <div class="ctl">${more?`<button class="btn" data-go="review">🔁 ${more} more due</button>`:''}<button class="btn ${more?'ghost':''}" data-drill="${G.kind==='rev'?'all':G.t}">🎯 New drill</button><button class="btn ghost" data-go="home">Home</button></div>`;return}
 const id=G.ids[G.i],q=QBY[id];
 if(!G.cur||G.cur.id!==id||G.cur.n!==G.i)G.cur={id,n:G.i,ph:(q.k==='say'||S.say)?'say':'pick',opts:q.k==='mc'?shuffle([q.a,...shuffle(q.wr).slice(0,3)]):null,ans:null};
 const C=G.cur,src=`<div class="src">${esc(q.src)}${q.tags.length?' · '+q.tags.map(k=>esc(HK[k].name)).join(', '):''}${G.i>=G.first.size&&G.first.has(id)?' · repeat':''}</div>`;
 let body=src+`<div class="q">${q.q}</div>`;
 if(C.ph==='say'){body+=`<p class="sayit">🗣️ Say your answer out loud first.</p><div class="ctl"><button class="btn" data-rs="1">${q.k==='say'?'Show answer':'Show choices'}</button></div>`}
 else if(q.k==='say'){body+=`<div class="why g"><p>${esc(q.a)}</p><p class="rf">${esc(q.why)}</p></div><div class="ctl"><button class="btn ghost" data-rk="0">🔁 Not yet</button><button class="btn" data-rk="1">✅ I knew it</button></div>`}
 else{body+=`<div class="opts">${C.opts.map((o,k)=>`<button class="opt ${C.ans!==null?(o===q.a?'good':(k===C.ans?'bad':'')):''}" data-ro="${k}" ${C.ans!==null?'disabled':''}>${esc(o)}</button>`).join('')}</div>`;
  if(C.ans!==null){const ok=C.opts[C.ans]===q.a;body+=`<div class="why ${ok?'g':'b'}"><b>${ok?'Correct!':'Not quite.'}</b> ${esc(plain(q.why))}${ok||G.i>=G.first.size?'':'<br><small>It comes back at the end of this round.</small>'}</div>`+(ok?'':hookBox(q))+`<div class="ctl"><button class="btn" data-rn="1">Next ▶</button></div>`}}
 m.innerHTML=hdr+body}
function hookBox(q){if(!q.tags.length)return '';const h=HK[q.tags[0]];return `<div class="hookmini" style="--c:${h.col}"><b>🧠 ${esc(h.name)}</b>${esc(h.hook)}</div>`}
function runAnswer(ok){const id=G.ids[G.i],firstTime=!G.first.has(id);
 if(firstTime){G.first.add(id);if(ok)G.ok++;rec(id,ok,G.kind==='drill')}
 if(!ok){vibrate();if(!G.missed.includes(id))G.missed.push(id);if(!G.again.has(id)){G.again.add(id);G.ids.push(id)}}}

// ---------- mission: stage 1 order, stage 2 missing step, stage 3 questions
function vMission(m){const p=PBY[cur];
 if(!G){G={p,stage:1,err:0,ok:0,ord:[],pool:shuffle(p.steps.map((s,i)=>i)),miss:null,qs:shuffle(qMix(p)).slice(0,8),qi:0,ans:null}}
 const hdr=`<div class="mhead"><button class="x" data-proc="${p.id}">✕</button><div><b>${esc(p.t)}</b><div class="stg">${['','1/3 Put the steps in order','2/3 Find the missing step','3/3 Board questions'][G.stage]||'Result'}</div></div><div class="err">❌ ${G.err}</div></div>`;
 if(G.stage===1){const done=G.ord.length;
  m.innerHTML=hdr+`<div class="trig"><b>Situation</b>${esc(p.trig)}</div><p class="hint">Tap the steps in the right order.</p>
  <ol class="built">${G.ord.map(i=>`<li>${esc(p.steps[i][0])}</li>`).join('')}${done<p.steps.length?`<li class="ph">Step ${done+1}?</li>`:''}</ol>
  <div class="pool">${G.pool.filter(i=>!G.ord.includes(i)).map(i=>`<button class="chip" data-ord="${i}">${esc(p.steps[i][0])}</button>`).join('')}</div>`;
  if(done===p.steps.length){const g=G;setTimeout(()=>{if(view==='mission'&&G===g&&G.stage===1){G.stage=2;render()}},500)}return}
 if(G.stage===2){if(!G.miss){const i=Math.floor(Math.random()*p.steps.length);const others=PROCS.filter(x=>x.id!==p.id).flatMap(x=>x.steps.map(s=>s[0]));G.miss={i,q:mk('',p.steps[i][0],shuffle(others).slice(0,6),'',p.id),pick:null}}
  const M=G.miss;
  m.innerHTML=hdr+`<p class="hint">One step is missing. Which one?</p><ol class="built">${p.steps.map((s,k)=>k===M.i?`<li class="ph">?</li>`:`<li>${esc(s[0])}</li>`).join('')}</ol>
  <div class="opts">${M.q.opts.map((o,k)=>`<button class="opt ${M.pick!==null?(o===M.q.a?'good':(k===M.pick?'bad':'')):''}" data-miss="${k}" ${M.pick!==null?'disabled':''}>${esc(o)}</button>`).join('')}</div>
  ${M.pick!==null?`<div class="ctl"><button class="btn" id="toQ">Next ▶</button></div>`:''}`;return}
 if(G.stage===3){if(G.qi>=G.qs.length){G.stage=4;return vMission(m)}const q=G.qs[G.qi];
  m.innerHTML=hdr+`<div class="qn">Question ${G.qi+1} of ${G.qs.length}</div><div class="q">${q.q}</div>
  <div class="opts">${q.opts.map((o,k)=>`<button class="opt ${G.ans!==null?(o===q.a?'good':(k===G.ans?'bad':'')):''}" data-qa="${k}" ${G.ans!==null?'disabled':''}>${esc(o)}</button>`).join('')}</div>
  ${G.ans!==null?`<div class="why ${q.opts[G.ans]===q.a?'g':'b'}"><b>${q.opts[G.ans]===q.a?'Correct!':'Not quite.'}</b> ${esc(q.why)}</div><div class="ctl"><button class="btn" id="nextQ">Next ▶</button></div>`:''}`;return}
 // result
 const e=G.err,st=e===0?3:e<=2?2:1;
 if(!G.saved){const prev=S.p[p.id]||{stars:0,plays:0};S.p[p.id]={stars:Math.max(prev.stars||0,st),plays:(prev.plays||0)+1,last:today()};addXP(20+st*10);tick('m');G.saved=1}
 m.innerHTML=hdr+`<div class="result"><div class="stars">${starStr(st)}</div><h2>${st===3?'Perfect mission!':st===2?'Good job!':'Keep training'}</h2><p>${e} mistake${e===1?'':'s'}. +${20+st*10} XP</p></div>
 <div class="ans"><b>Say this at the board</b>${esc(p.board)}</div><div class="trick"><b>Memory trick</b>${esc(p.trick)}</div>
 <div class="ctl"><button class="btn" data-mission="${p.id}">↻ Again</button><button class="btn ghost" data-nextp="1">Next mission ▶</button><button class="btn ghost" data-go="home">Home</button></div>`}

// ---------- shift simulator
function vSim(m){
 if(!G){const qs=shuffle(PROCS).flatMap(p=>shuffle(qMix(p)).slice(0,1));G={qs:shuffle(qs).slice(0,15),qi:0,lives:3,pts:0,combo:0,ans:null,missed:new Set()}}
 const hud=`<div class="mhead"><button class="x" data-go="home">✕</button><div><b>Shift Simulator</b><div class="stg">Card ${Math.min(G.qi+1,G.qs.length)} of ${G.qs.length}</div></div><div class="err">${'❤️'.repeat(Math.max(0,G.lives))}${'🖤'.repeat(3-Math.max(0,G.lives))}</div></div><div class="score">⭐ ${G.pts}${G.combo>1?` · combo x${G.combo}`:''}</div>`;
 if((G.lives<=0&&G.ans===null)||G.qi>=G.qs.length){if(!G.saved){addXP(G.pts);G.saved=1;S.best=Math.max(S.best||0,G.pts);save()}
  m.innerHTML=hud+`<div class="result"><h2>${G.lives>0?'Shift complete! ✈️':'Out of lives'}</h2><p>Score ${G.pts} · Best ${S.best||0}</p></div>
  ${G.missed.size?`<h3>Review these procedures</h3>${[...G.missed].map(id=>card(PBY[id])).join('')}`:'<p class="hint">No mistakes. Excellent shift.</p>'}
  <div class="ctl"><button class="btn" data-go="sim">↻ New shift</button><button class="btn ghost" data-go="home">Home</button></div>`;return}
 const q=G.qs[G.qi];
 m.innerHTML=hud+`<div class="q">${q.q}</div><div class="opts">${q.opts.map((o,k)=>`<button class="opt ${G.ans!==null?(o===q.a?'good':(k===G.ans?'bad':'')):''}" data-sa="${k}" ${G.ans!==null?'disabled':''}>${esc(o)}</button>`).join('')}</div>
 ${G.ans!==null?`<div class="why ${q.opts[G.ans]===q.a?'g':'b'}"><b>${q.opts[G.ans]===q.a?'Correct!':'Not quite.'}</b> ${esc(q.why)}<br><small>📍 ${esc(PBY[q.pid].ref)} · ${esc(PBY[q.pid].t)}</small></div><div class="ctl"><button class="btn" id="simNext">Next ▶</button></div>`:''}`}

// ---------- board 20
function vBoard(m){
 if(!G){G={mode:'cards',i:0,flip:false,qs:null,qi:0,ans:null,ok:0}}
 const tabs=`<div class="tabs"><button class="${G.mode==='cards'?'on':''}" data-bm="cards">Flashcards</button><button class="${G.mode==='quiz'?'on':''}" data-bm="quiz">Quiz</button><button class="${G.mode==='list'?'on':''}" data-bm="list">One page</button></div>`;
 if(G.mode==='list'){m.innerHTML=`<h2>Board 20: procedure assessment</h2>${tabs}<table class="ft">${BOARD.map((b,i)=>`<tr><td>${i+1}. <b>${esc(b[0])}</b><br><small>${esc(b[3])}</small></td><td>${esc(b[1])}</td></tr>`).join('')}</table>`;return}
 if(G.mode==='cards'){const b=BOARD[G.i];
  m.innerHTML=`<h2>Board 20</h2>${tabs}<div class="flash" id="flip"><div class="fn">${G.i+1} / ${BOARD.length}</div>${G.flip?`<div class="fb"><b>${esc(b[1])}</b><p>${esc(b[2])}</p><div class="trick"><b>Trick</b>${esc(b[3])}</div></div>`:`<div class="ff">${esc(b[0])}<small>Say it: where is it, what to say? Then tap.</small></div>`}</div>
  <div class="ctl"><button class="btn ghost" data-bc="-1">◀</button><button class="btn ghost" data-bc="1">▶</button></div>`;return}
 if(!G.qs){G.qs=shuffle(boardQs()).concat(shuffle(boardTrickQs()).slice(0,10));G.qi=0}
 if(G.qi>=G.qs.length){m.innerHTML=`<h2>Board 20</h2>${tabs}<div class="result"><h2>${Math.round(G.ok/G.qs.length*100)}%</h2><p>${G.ok} of ${G.qs.length} correct</p></div><div class="ctl"><button class="btn" data-bm="quiz">↻ Again</button></div>`;return}
 const q=G.qs[G.qi];
 m.innerHTML=`<h2>Board 20</h2>${tabs}<div class="qn">${G.qi+1} / ${G.qs.length}</div><div class="q">${q.q}</div><div class="opts">${q.opts.map((o,k)=>`<button class="opt ${G.ans!==null?(o===q.a?'good':(k===G.ans?'bad':'')):''}" data-ba="${k}" ${G.ans!==null?'disabled':''}>${esc(o)}</button>`).join('')}</div>
 ${G.ans!==null?`<div class="why ${q.opts[G.ans]===q.a?'g':'b'}">${esc(q.why)}</div><div class="ctl"><button class="btn" id="bNext">Next ▶</button></div>`:''}`}

// ---------- form match
function vForms(m){
 if(!G){const all=shuffle(Object.entries(FORMS));G={set:all.slice(0,6),sel:null,done:[],err:0,right:shuffle(all.slice(0,6).map(x=>x[1]))}}
 if(G.done.length===G.set.length){if(!G.saved){addXP(30);G.saved=1}m.innerHTML=`<h2>Form Match</h2><div class="result"><h2>Matched! 🧾</h2><p>${G.err} mistakes. +30 XP</p></div><table class="ft">${G.set.map(f=>`<tr><td><b>${esc(f[0])}</b></td><td>${esc(f[1])}</td></tr>`).join('')}</table><div class="ctl"><button class="btn" data-go="forms">↻ New set</button><button class="btn ghost" data-go="home">Home</button></div>`;return}
 m.innerHTML=`<h2>Form Match</h2><p class="hint">Tap a form, then its use. Mistakes: ${G.err}</p><div class="match"><div>${G.set.map((f,i)=>`<button class="mb ${G.done.includes(f[0])?'ok':''} ${G.sel===i?'sel':''}" data-ml="${i}" ${G.done.includes(f[0])?'disabled':''}>${esc(f[0])}</button>`).join('')}</div><div>${G.right.map((u,i)=>`<button class="mb ${G.set.some(f=>f[1]===u&&G.done.includes(f[0]))?'ok':''}" data-mr="${i}">${esc(u)}</button>`).join('')}</div></div>`}

// ---------- mock board
function vExam(m){
 if(!G){const reg=shuffle(regQs()).slice(0,4).concat(shuffle(legQs().filter(q=>!isPara(q))).slice(0,8));const pro=shuffle(PROCS.flatMap(p=>qMix(p))).slice(0,7).concat(shuffle(whereQs()).slice(0,2),shuffle(manQs()).slice(0,1),shuffle(BOARD).slice(0,2).map(b=>mk('Where do you find: <b>'+esc(b[0])+'</b>?',b[1],BOARD.filter(x=>x[1]!==b[1]).map(x=>x[1]),b[2],null)));const qs=reg.concat(pro);G={qs:shuffle(qs),qi:0,ok:0,ans:null,missed:new Set()}}
 if(G.qi>=G.qs.length){const pc=Math.round(G.ok/G.qs.length*100);if(!G.saved){addXP(G.ok*5);G.saved=1}
  m.innerHTML=`<h2>Mock Board</h2><div class="result"><div class="big">${pc}%</div><h2>${pc>=75?'PASS ✅':'Below 75% ❌'}</h2><p>${G.ok} / ${G.qs.length}. Pass mark 75% (QTR/DOC/201).</p>${G.ok<G.qs.length?'<p class="hint">The questions you missed are now in Review for tomorrow.</p>':''}</div>${G.missed.size?`<h3>Review</h3>${[...G.missed].map(id=>card(PBY[id])).join('')}`:''}<div class="ctl"><button class="btn" data-go="exam">↻ New exam</button><button class="btn ghost" data-go="home">Home</button></div>`;return}
 const q=G.qs[G.qi];
 m.innerHTML=`<div class="mhead"><button class="x" data-go="home">✕</button><div><b>Mock Board</b><div class="stg">${G.qi+1} / ${G.qs.length}</div></div><div class="err">✅ ${G.ok}</div></div><div class="q">${q.q}</div><div class="opts">${q.opts.map((o,k)=>`<button class="opt ${G.ans!==null?(o===q.a?'good':(k===G.ans?'bad':'')):''}" data-ea="${k}" ${G.ans!==null?'disabled':''}>${esc(o)}</button>`).join('')}</div>
 ${G.ans!==null?`<div class="why ${q.opts[G.ans]===q.a?'g':'b'}">${esc(q.why)}</div><div class="ctl"><button class="btn" id="eNext">Next ▶</button></div>`:''}`}


// ---------- regulations
function regQs(){const q=[];REGS.forEach(r=>{
 q.push(mk('What does <b>'+esc(r[0])+'</b> do?',r[3],REGS.filter(x=>x!==r).map(x=>x[3]),'Where: '+r[2]+'. Trick: '+r[5],null));
 q.push(mk('Where do you find <b>'+esc(r[0])+'</b>?',r[2],[...new Set(REGS.filter(x=>x[2]!==r[2]).map(x=>x[2]))],r[5],null));
 q.push(mk('Which Part is this?<div class="stepq">'+esc(r[3])+'</div>',r[0],REGS.filter(x=>x!==r).map(x=>x[0]),r[5],null));
 q.push(mk('<b>'+esc(r[0])+'</b> is mainly for:',r[4],[...new Set(REGS.filter(x=>x[4]!==r[4]).map(x=>x[4]))],r[5],null));
 if(r[6]){q.push(mk('Official title of <b>'+esc(r[0])+'</b>?',r[6],REGS.filter(x=>x!==r&&x[6]).map(x=>x[6]),'📍 '+r[7]+' ('+r[2]+')',null));
  q.push(mk('Which Part has the official title:<div class="stepq">'+esc(r[6])+'</div>',r[0],REGS.filter(x=>x!==r).map(x=>x[0]),'📍 '+r[7],null));}});
 q.push(mk('In each QCAR 1003 annex, <b>Section A</b> is for:','The organisation (company requirements)',['The authority (QCAA procedures)','The pilots','The passengers'],'Section A = organisation, Section B = authority.',null));
 q.push(mk('In each QCAR 1003 annex, <b>Section B</b> is for:','The authority (QCAA procedures)',['The organisation (company requirements)','The certifying staff','The manufacturer'],'Section A = organisation, Section B = authority.',null));
 return q}
function paraQs(){const q=[];PARAS.forEach(p=>{
 q.push(mk('What is <b>'+esc(p[0])+'</b>?',p[1]+': '+p[2],PARAS.filter(x=>x!==p).map(x=>x[1]+': '+x[2]),'',null));
 q.push(mk('Which paragraph covers: <b>'+esc(p[1])+'</b>?',p[0],PARAS.filter(x=>x!==p).map(x=>x[0]),p[2],null));});return q}
function vStudy(m,title,tabsKey,items,cardHtml,listHtml,qfn){
 if(!G){G={mode:'list',i:0,flip:false,qs:null,qi:0,ans:null,ok:0}}
 const tabs=`<div class="tabs"><button class="${G.mode==='list'?'on':''}" data-sm="list">Learn</button><button class="${G.mode==='cards'?'on':''}" data-sm="cards">Flashcards</button><button class="${G.mode==='quiz'?'on':''}" data-sm="quiz">Quiz</button></div>`;
 if(G.mode==='list'){m.innerHTML=`<h2>${title}</h2>${tabs}${listHtml}`;return}
 if(G.mode==='cards'){const it=items[G.i];m.innerHTML=`<h2>${title}</h2>${tabs}<div class="flash" id="flip"><div class="fn">${G.i+1} / ${items.length}</div>${G.flip?`<div class="fb">${cardHtml(it)}</div>`:`<div class="ff">${esc(it[0])}<small>${view==='where'?'Say where you find it, then tap.':view==='leg'?'Say the answer, then tap.':view==='man'||view==='defs'?'Say what it is, then tap.':'Say what it does, then tap.'}</small></div>`}</div><div class="ctl"><button class="btn ghost" data-sc="-1">◀</button><button class="btn ghost" data-sc="1">▶</button></div>`;return}
 if(!G.qs){G.qs=shuffle(qfn()).slice(0,20);G.qi=0;G.ok=0}
 if(G.qi>=G.qs.length){if(!G.saved){addXP(G.ok*3);G.saved=1}m.innerHTML=`<h2>${title}</h2>${tabs}<div class="result"><div class="big">${Math.round(G.ok/G.qs.length*100)}%</div><p>${G.ok} of ${G.qs.length} correct</p></div><div class="ctl"><button class="btn" data-sm="quiz">↻ New quiz</button></div>`;return}
 const q=G.qs[G.qi];
 m.innerHTML=`<h2>${title}</h2>${tabs}<div class="qn">${G.qi+1} / ${G.qs.length} · ✅ ${G.ok}</div><div class="q">${q.q}</div><div class="opts">${q.opts.map((o,k)=>`<button class="opt ${G.ans!==null?(o===q.a?'good':(k===G.ans?'bad':'')):''}" data-ra="${k}" ${G.ans!==null?'disabled':''}>${esc(o)}</button>`).join('')}</div>
 ${G.ans!==null?`<div class="why ${q.opts[G.ans]===q.a?'g':'b'}"><b>${q.opts[G.ans]===q.a?'Correct!':'Not quite.'}</b> ${esc(q.why)}</div><div class="ctl"><button class="btn" id="rNext">Next ▶</button></div>`:''}`}
function vRegs(m){const groups=[...new Set(REGS.map(r=>r[1]))];
 vStudy(m,'⚖️ Regulations','regs',REGS,r=>`<b>${esc(r[0])}</b>${r[6]?`<p><i>${esc(r[6])}</i> <small>(${esc(r[7])})</small></p>`:''}<p>${esc(r[3])}</p><p><b>For:</b> ${esc(r[4])}<br><b>Where:</b> ${esc(r[2])}</p><div class="trick"><b>Trick</b>${esc(r[5])}</div>`,
 `<div class="trick"><b>Big picture</b>Law 15 of 2002 is the law. The QCARs are the rules under it. QCAR 1003 has the maintenance Parts (M, 145, 66, 147, CAMO). In each annex, Section A = organisation, Section B = authority (QCAA).</div>`+
 groups.map(g=>`<div class="cathead" style="--c:#7c3aed">${esc(g)}</div>`+REGS.filter(r=>r[1]===g).map(r=>`<div class="rcard"><div class="rh"><b>${esc(r[0])}</b><span>${esc(r[2])}</span></div>${r[6]?`<p class="rf"><b>Official title:</b> ${esc(r[6])} <small>(${esc(r[7])})</small></p>`:''}<p>${esc(r[3])}</p><p class="rf"><b>For:</b> ${esc(r[4])}</p><p class="rt">💡 ${esc(r[5])}</p></div>`).join('')).join(''),regQs)}
function vParas(m){
 vStudy(m,'🔢 Key Paragraphs','paras',PARAS,p=>`<b>${esc(p[0])}</b><p><b>${esc(p[1])}</b></p><p>${esc(p[2])}</p>`,
 `<div class="trick"><b>How to read them</b>M.A.xxx = Part M, Section A (organisation). 145.A.xxx = Part 145, Section A. The B paragraphs are for the authority.</div><table class="ft">${PARAS.map(p=>`<tr><td><b>${esc(p[0])}</b></td><td><b>${esc(p[1])}</b><br><small>${esc(p[2])}</small></td></tr>`).join('')}</table>`,paraQs)}


function whereQs(){const q=[];WHERE.forEach(w=>{
 q.push(mk('Where can you find: <b>'+esc(w[0])+'</b>?',w[1],WHERE.filter(x=>x[1]!==w[1]).map(x=>x[1]),'Say it: "'+w[0]+' is in '+w[1]+'."',null));
 q.push(mk('What do you find in <b>'+esc(w[1])+'</b>?',w[0],WHERE.filter(x=>x[1]!==w[1]).map(x=>x[0]),'',null));});return q}
function vWhere(m){const groups=[...new Set(WHERE.map(w=>w[2]))];
 vStudy(m,'📍 Where to Find','where',WHERE,w=>`<b>${esc(w[1])}</b><p>${esc(w[0])}</p>`,
 `<div class="trick"><b>How to answer the board</b>Say the manual, then the section. Example: "MDD is raised in the tech log as per CAP 1.1.1.4.5. MOCC must confirm first. Repair intervals are in CAP 1.1.2."</div>`+
 groups.map(g=>`<div class="cathead" style="--c:#dc2626">${esc(g)}</div><table class="ft">`+WHERE.filter(w=>w[2]===g).map(w=>`<tr><td>${esc(w[0])}</td><td><b>${esc(w[1])}</b></td></tr>`).join('')+`</table>`).join(''),whereQs)}


function manFacts(){const f=[];MANUALS.forEach(M=>{
 f.push([M.id+': what is it?',M.name+'. '+M.ref+'. '+M.who]);
 M.parts.forEach(p=>f.push([M.id+' Part '+p[0],p[1]]));
 M.keys.forEach(k=>f.push([k[0],k[1]]));
 if(M.supps.length)f.push([M.id+' supplements ('+M.supps.length+')',M.supps.join(', ')]);});return f}
function supOwner(x){const a=MANUALS[0].supps.some(s=>s===x),b=MANUALS[1].supps.some(s=>s===x);
 if(SUP_COMMON.includes(x))return 'Both MOE and CAME';return a?'MOE':b?'CAME':null}
const TK=[/release to service/i,/occurrence report/i,/critical maintenance/i,/handover/i,/technical log/i,/quality notice/i,/technical notice/i,/documents (on board|carried)/i,/etops/i,/cabin (discrepancy|deferred)? ?log|cabin discrepancy/i,/mor criteria|reportable occurrences/i,/deferred defect/i];
function tk(t){const i=TK.findIndex(r=>r.test(t));return i<0?t:'#'+i}
function manQs(){const q=[];const owners=['MOE','CAME','Both MOE and CAME','MTOE'];
 MANUALS.forEach(M=>{
  q.push(mk('What is the <b>'+M.id+'</b>?',M.name,MANUALS.filter(x=>x!==M).map(x=>x.name),M.trick,null));
  M.parts.forEach(p=>{q.push(mk('In the <b>'+M.id+'</b>, Part '+esc(p[0])+' is:',p[1],M.parts.filter(x=>x!==p).map(x=>x[1]),M.trick,null));
   q.push(mk('Which part of the <b>'+M.id+'</b> is:<div class="stepq">'+esc(p[1])+'</div>','Part '+p[0],M.parts.filter(x=>x!==p).map(x=>'Part '+x[0]),M.trick,null));});
  M.keys.forEach(k=>{const all=MANUALS.flatMap(x=>x.keys);
   const ok=all.filter(x=>tk(x[1])!==tk(k[1]));
   q.push(mk('What is in <b>'+esc(k[0])+'</b>?',k[1],ok.map(x=>x[1]),M.trick,null));
   q.push(mk('Where do you find: <b>'+esc(k[1])+'</b>?',k[0],ok.map(x=>x[0]),M.trick,null));});
  if(M.supOf!=='Main manual (Part 145)'&&!M.supOf.startsWith('Main'))q.push(mk('The <b>'+M.id+'</b> is a supplement of:',M.supOf,owners.filter(o=>o!==M.supOf),M.trick,null));
 });
 const allS=[...new Set(MANUALS[0].supps.concat(MANUALS[1].supps))];
 allS.forEach(x=>{const o=supOwner(x);q.push(mk('<b>'+esc(x)+'</b> is a supplement of:',o,owners.filter(y=>y!==o),'MOE supplements: TPM, Shelf Life, NDT, Capability Registers, Authorised Staff List. CAME supplements: CTRL RJS. Common: RAC, Forms register, Technical SMS.',null));});
 const meOnly=MANUALS[0].supps.filter(x=>supOwner(x)==='MOE'),caOnly=MANUALS[1].supps.filter(x=>supOwner(x)==='CAME');
 caOnly.forEach(x=>q.push(mk('Which one is a <b>CAME</b> supplement (not MOE)?',x,meOnly,'CAME supplements: CTRL RJS.',null)));
 meOnly.forEach(x=>q.push(mk('Which one is an <b>MOE</b> supplement (not CAME)?',x,caOnly,'TPM is the main MOE supplement.',null)));
 q.push(mk('How many parts and supplements does the <b>CAME</b> have?','7 parts, 7 supplements',['8 parts, 9 supplements','5 parts, 7 supplements','7 parts, 4 supplements'],'CAME: 7 / 7.',null));
 q.push(mk('How many supplements does the <b>MOE</b> have?','9',['7','5','12'],'TPM, Shelf Life, NDT, Capability Registers, Authorised Staff List, RAC, Forms register, Technical SMS, SMS Procedure.',null));
 return q}
function vMan(m){const F=manFacts();
 vStudy(m,'📚 Manuals','man',F,f=>`<b>${esc(f[0])}</b><p>${esc(f[1])}</p>`,
 `<div class="trick"><b>Big picture</b>MOE = HOW we fix (Part 145). CAME = WHEN to fix (CAMO). TPM is under the MOE. CAP and LSM are under the CAME. RAC, Forms register and Technical SMS are under both.</div>`+
 MANUALS.map(M=>`<div class="rcard" style="border-left-color:#0f766e"><div class="rh"><b>${M.id}</b><span>${esc(M.ref)}</span></div><p><b>${esc(M.name)}</b></p><p>${esc(M.who)}</p><p class="rf"><b>${M.supOf.startsWith('Main')?'Level':'Supplement of'}:</b> ${esc(M.supOf)}</p><p class="rt">💡 ${esc(M.trick)}</p>`+
 (M.parts.length?`<p><b>Table of contents</b></p><table class="ft">${M.parts.map(p=>`<tr><td><b>${esc(p[0])}</b></td><td>${esc(p[1])}</td></tr>`).join('')}</table>`:'')+
 (M.keys.length?`<p><b>Key sections</b></p><table class="ft">${M.keys.map(k=>`<tr><td><b>${esc(k[0])}</b></td><td>${esc(k[1])}</td></tr>`).join('')}</table>`:'')+
 (M.supps.length?`<p><b>Supplements (${M.supps.length})</b></p><ol>${M.supps.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`:'')+`</div>`).join(''),manQs)}


function defQs(){const q=[];DEFS.forEach(d=>{
 q.push(mk('What is <b>'+esc(d[0])+'</b>?',d[1],DEFS.filter(x=>x!==d).map(x=>x[1]),'Where: '+d[2],null));
 q.push(mk('Which term is this?<div class="stepq">'+esc(d[1])+'</div>',d[0],DEFS.filter(x=>x!==d).map(x=>x[0]),'Where: '+d[2],null));});
 q.push(mk('Oil on the hangar floor is a:','Hazard',['Risk','Occurrence','Concession'],'Hazard = WHAT can cause harm. Risk = how likely and how bad.',null));
 return q}
function vDefs(m){
 vStudy(m,'❓ What is...?','defs',DEFS,d=>`<b>${esc(d[0])}</b><p>${esc(d[1])}</p><p class="rf">📍 ${esc(d[2])}</p>`,
 `<div class="trick"><b>How to answer</b>Say what it is in one line, give one example, then say where to find it. Example: "A hazard is what can cause harm, like oil on the floor. Risk is how likely and how bad. It is in the Safety Procedures Manual 8.3."</div><table class="ft">${DEFS.map(d=>`<tr><td><b>${esc(d[0])}</b></td><td>${esc(d[1])}<br><small>📍 ${esc(d[2])}</small></td></tr>`).join('')}</table>`,defQs)}


function legQs(){return LEG.map(l=>mk(esc(l[0]),l[1],l[2],'📍 '+l[3],null))}
function vLeg(m){
 vStudy(m,'📜 Legislation (M10)','leg',LEG,l=>`<p><small>${esc(l[0])}</small></p><p><b>${esc(l[1])}</b></p><p class="rf">📍 ${esc(l[3])}</p>`,
 `<div class="trick"><b>Ladder</b>Law 15 of 2002 (the law) &gt; QCARs (hard law: WHAT) &gt; AMC and GM (soft law: HOW) &gt; company manuals (MOE, CAME) &gt; procedures (TPM, CAP).</div><table class="ft">${LEG.map(l=>`<tr><td><b>${esc(l[0])}</b></td><td>${esc(l[1])}<br><small>📍 ${esc(l[3])}</small></td></tr>`).join('')}</table>`,legQs)}


// ---------- question bank (moved from Board Quiz)
const BPARA=BANKQ.map(r=>PARA_RE.test(r[1]+' '+r[2]));
function bankPool(t,quiz){return BANKQ.map((r,i)=>i).filter(i=>!(quiz&&BPARA[i])&&(t==='all'||(t==='missed'?S.bm[BIDS[i]]:BANKQ[i][0]===t)))}
function vBank(m){vBank2(m);const r=document.getElementById('kChips'),c=r&&r.querySelector('.pchip.on');if(r&&c)r.scrollLeft=Math.max(0,c.offsetLeft-r.offsetLeft-20)}
function vBank2(m){
 if(!S.bm||typeof S.bm!=='object')S.bm={};if(!S.bs||typeof S.bs!=='object')S.bs={};
 if(!G)G={mode:'quiz',t:'all',qs:null,qi:0,ans:null,ok:0};
 const nMiss=BIDS.filter(id=>S.bm[id]).length;
 const tabs=`<div class="tabs"><button class="${G.mode==='quiz'?'on':''}" data-km="quiz">Quiz</button><button class="${G.mode==='learn'?'on':''}" data-km="learn">Learn</button></div>`;
 const chips=`<div class="pchips row" id="kChips">${[['all','All ('+BANKQ.length+')'],['missed','Missed ('+nMiss+')'],...BANK_TOPICS.map(t=>[t[0],t[1]+' ('+BANKQ.filter(r=>r[0]===t[0]).length+')'])].map(([k,n])=>`<button class="pchip ${G.t===k?'on':''}" data-kt="${k}">${esc(n)}</button>`).join('')}</div>`;
 const head=`<h2>🗂️ Question Bank</h2>${tabs}${chips}`;
 const pool=bankPool(G.t,G.mode==='quiz');
 if(G.mode==='learn'){m.innerHTML=head+(pool.length?pool.map(i=>{const r=BANKQ[i];return `<div class="rcard" style="border-left-color:${BT[r[0]].col}"><p><b>${esc(r[1])}</b></p><p>${esc(r[2])}</p>${r[5]?`<p class="rt">💡 ${esc(r[5])}</p>`:''}<p class="rf">📍 ${esc(r[4])}${r[6]?'':' <span class="warn">⚠ page not checked</span>'}</p></div>`}).join(''):'<p class="rf">No missed questions. Well done.</p>');return}
 if(!pool.length&&!G.qs){m.innerHTML=head+'<p class="rf">No missed questions. Well done.</p>';return}
 if(!G.qs){const fresh=shuffle(pool.filter(i=>!S.bs[BIDS[i]])),seen=shuffle(pool.filter(i=>S.bs[BIDS[i]]));G.qs=[...fresh,...seen].slice(0,20).map(i=>{const r=BANKQ[i];const q=mk(esc(r[1]),r[2],r[3],bankWhy(r),null);q.bi=i;return q});G.qi=0;G.ok=0;G.ans=null;G.saved=0}
 if(G.qi>=G.qs.length){if(!G.saved){addXP(G.ok*3);G.saved=1}m.innerHTML=head+`<div class="result"><div class="big">${Math.round(G.ok/G.qs.length*100)}%</div><p>${G.ok} of ${G.qs.length} correct</p></div><div class="ctl"><button class="btn" data-kr="1">↻ New quiz</button></div>`;return}
 const q=G.qs[G.qi];
 m.innerHTML=head+`<div class="qn">${G.qi+1} / ${G.qs.length} · ✅ ${G.ok} · ${esc(BT[BANKQ[q.bi][0]].name)}</div><div class="q">${q.q}</div><div class="opts">${q.opts.map((o,k)=>`<button class="opt ${G.ans!==null?(o===q.a?'good':(k===G.ans?'bad':'')):''}" data-ka="${k}" ${G.ans!==null?'disabled':''}>${esc(o)}</button>`).join('')}</div>
 ${G.ans!==null?`<div class="why ${q.opts[G.ans]===q.a?'g':'b'}"><b>${q.opts[G.ans]===q.a?'Correct!':'Not quite.'}</b> ${esc(q.why)}</div><div class="ctl"><button class="btn" id="kNext">Next ▶</button></div>`:''}`}

// ---------- past board questions (self-check drill)
function vPast(m){
 const groups=[...new Set(PASTQ.map(x=>x[0]))];
 if(!G)G={mode:'drill',grp:'All',q:null,i:0,show:false,ok:0,again:0};
 const tabs=`<div class="tabs"><button class="${G.mode==='drill'?'on':''}" data-pm="drill">Drill</button><button class="${G.mode==='learn'?'on':''}" data-pm="learn">Learn</button></div>`;
 const chips=`<div class="pchips">${['All',...groups].map(g=>`<button class="pchip ${G.grp===g?'on':''}" data-pg="${esc(g)}">${esc(g)}</button>`).join('')}</div>`;
 const pool=PASTQ.filter(x=>G.grp==='All'||x[0]===G.grp);
 const ans=x=>`<p>${esc(x[2])}</p><p class="rf">📍 ${esc(x[3])}${x[4]?'':' <span class="warn">⚠ check in the manual</span>'}</p>`;
 if(G.mode==='learn'){m.innerHTML=`<h2>🎯 Board Questions</h2>${tabs}${chips}`+pool.map((x,k)=>`<div class="rcard" style="border-left-color:#be123c"><p><b>${k+1}. ${esc(x[1])}</b></p>${ans(x)}</div>`).join('');return}
 if(!G.q){G.q=shuffle(pool.map(x=>PASTQ.indexOf(x)));G.i=0;G.ok=0;G.again=0;G.show=false}
 if(G.i>=G.q.length){if(!G.saved){addXP(G.ok*2);G.saved=1}m.innerHTML=`<h2>🎯 Board Questions</h2>${tabs}${chips}<div class="result"><div class="big">✅ ${G.ok}</div><p>Knew it first time: ${G.ok}. Repeated: ${G.again}.</p></div><div class="ctl"><button class="btn" data-pr="1">↻ Again</button></div>`;return}
 const x=PASTQ[G.q[G.i]];
 m.innerHTML=`<h2>🎯 Board Questions</h2>${tabs}${chips}<div class="qn">${G.i+1} / ${G.q.length} · ${esc(x[0])}</div><div class="q">${esc(x[1])}</div>
 ${G.show?`<div class="why g">${ans(x)}</div><div class="ctl"><button class="btn ghost" data-pk="0">🔁 Again</button><button class="btn" data-pk="1">✅ I knew it</button></div>`:`<p class="rf">Say your answer out loud like at the board, then tap.</p><div class="ctl"><button class="btn" data-ps="1">Show answer</button></div>`}`}

// ---------- backup and restore (v22): save progress to a file, load it back on a new web address
const BK_APP='b1-board-study',BK_KEYS=['b1s1'],BK_BAD='This backup file is damaged, so nothing was changed.';
function bkMsg(t){const e=$('#bkMsg');if(e)e.textContent=t}
const localDay=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
async function doBackup(){
 if(!LS){bkMsg('This browser does not allow saving, so there is nothing to back up.');return}
 save();
 const data={};BK_KEYS.forEach(k=>{const v=LS.getItem(k);if(v!==null)data[k]=v});
 if(!Object.keys(data).length){bkMsg('No progress is saved yet, so there is nothing to back up.');return}
 const name='board-trainer-backup-'+localDay()+'.json';
 const text=JSON.stringify({app:BK_APP,ver:1,made:new Date().toISOString(),data});
 let file=null;try{file=new File([text],name,{type:'application/json'})}catch(e){}
 if(file&&navigator.canShare&&navigator.share){let ok=false;try{ok=navigator.canShare({files:[file]})}catch(e){}
  if(ok){try{await navigator.share({files:[file]});bkMsg('Backup ready. If you picked Save to Files, the file is in the Files app.');return}
   catch(e){if(e&&e.name==='AbortError'){bkMsg('Backup cancelled. No file was saved.');return}}}}
 const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
 bkMsg('Backup saved as '+name+'. On iPhone, look in the Files app, in Downloads.')}
function startRestore(){if(!LS){bkMsg('This browser does not allow saving, so a backup cannot be loaded here.');return}const i=$('#bkFile');if(!i)return;i.value='';i.click()}
const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const isNum=v=>v===null||(typeof v==='number'&&isFinite(v));
function checkPt1(v){
 if(!isObj(v))return false;
 for(const k of ['xp','streak','best'])if(k in v&&!isNum(v[k]))return false;
 if('day' in v&&!(v.day===''||(typeof v.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v.day))))return false;
 if('say' in v&&typeof v.say!=='boolean')return false;
 for(const k of ['p','bm','bs','sr','td'])if(k in v&&!isObj(v[k]))return false;
 if(v.p)for(const id in v.p){const x=v.p[id];if(!isObj(x))return false;
  if('stars' in x&&!(Number.isInteger(x.stars)&&x.stars>=0&&x.stars<=3))return false;
  if('plays' in x&&!isNum(x.plays))return false;
  if('last' in x&&typeof x.last!=='string')return false}
 if(v.sr)for(const id in v.sr){const x=v.sr[id];if(!Array.isArray(x)||x.length>4||!x.every(isNum))return false}
 if(v.td)for(const k in v.td)if(!isNum(v.td[k]))return false;
 return true}
function checkBackup(b){
 if(!isObj(b))return 'This file is not a backup from this app, so nothing was changed.';
 if(b.app!==BK_APP)return b.app==='budget-calculator'?'This is a budget calculator backup. Open it in the budget calculator.':'This file is not a backup from this app, so nothing was changed.';
 const d=b.data;if(!isObj(d))return BK_BAD;
 const ks=Object.keys(d);if(!ks.length||ks.some(k=>!BK_KEYS.includes(k)))return BK_BAD;
 for(const k of ks){if(typeof d[k]!=='string')return BK_BAD;let v;try{v=JSON.parse(d[k])}catch(e){return BK_BAD}if(!checkPt1(v))return BK_BAD}
 return ''}
function readBackup(f){
 if(f.size>5e6){bkMsg('That file is too big to be a backup from this app, so nothing was changed.');return}
 const r=new FileReader();r.onerror=()=>bkMsg('Could not read that file. Please try again.');
 r.onload=()=>{let b;try{b=JSON.parse(String(r.result).replace(/^\uFEFF/,''))}catch(e){bkMsg('This file is not a backup from this app, so nothing was changed.');return}
  const err=checkBackup(b);if(err){bkMsg(err);return}
  let when='';try{const t=new Date(b.made);if(!isNaN(t))when=' from '+t.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})}catch(e){}
  if(!confirm('Load the backup'+when+'?\n\nIt replaces the progress saved on this phone.'))return;
  try{Object.keys(b.data).forEach(k=>LS.setItem(k,b.data[k]))}catch(e){bkMsg('Could not save the backup on this phone. Nothing was changed.');return}
  location.reload()};
 r.readAsText(f)}
document.addEventListener('change',e=>{const t=e.target;if(t&&t.id==='bkFile'){const f=t.files&&t.files[0];if(f)readBackup(f)}});
document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;if(t.dataset.bk==='save')doBackup();else if(t.dataset.bk==='load')startRestore()});

// ---------- events
const okOf=(q,k)=>q.opts[k]===q.a;
document.addEventListener('click',e=>{const t=e.target.closest('button,#flip,li[data-rv],li[data-hr]');if(!t)return;const d=t.dataset;
 if(d.drill){startDrill(d.drill);return}
 if(d.say){S.say=!S.say;save();render();return}
 if(view==='run'&&G){
  if(d.rs&&G.cur){G.cur.ph='pick';render();return}
  if(d.ro!==undefined&&G.cur&&G.cur.ans===null){G.cur.ans=+d.ro;runAnswer(G.cur.opts[G.cur.ans]===QBY[G.cur.id].a);render();return}
  if(d.rk!==undefined&&G.cur){runAnswer(d.rk==='1');G.i++;G.cur=null;render();window.scrollTo(0,0);return}
  if(d.rn){G.i++;G.cur=null;render();window.scrollTo(0,0);return}}
 if(view==='proc'&&G){
  if(d.hide){G.hide=!G.hide;G.rv={};render();return}
  if(d.rv!==undefined){G.rv[d.rv]=1;render();return}}
 if(view==='hooks'&&G){
  if(d.ht){G.hid[d.ht]=G.hid[d.ht]?null:{};render();return}
  if(d.hr){const [k,i]=d.hr.split(':');if(G.hid[k])G.hid[k][i]=1;render();return}}
 if(view==='past'&&G){
  if(d.pm){G.mode=d.pm;render();return}
  if(d.pg){G.grp=d.pg;G.q=null;G.saved=0;render();return}
  if(d.pr){G.q=null;G.saved=0;render();return}
  if(d.ps){G.show=true;render();return}
  if(d.pk!==undefined){const x=PASTQ[G.q[G.i]];const first=!G.rep||!G.rep.has(G.q[G.i]);if(first)rec(qid(pastQ(x)),d.pk==='1',false);
   if(d.pk==='1'){if(first)G.ok++}else{G.again++;G.rep=G.rep||new Set();G.rep.add(G.q[G.i]);G.q.push(G.q[G.i])}G.i++;G.show=false;render();window.scrollTo(0,0);return}}
 if(view==='bank'&&G){
  if(d.km){G={mode:d.km,t:G.t,qs:null,qi:0,ans:null,ok:0};render();return}
  if(d.kt){G={mode:G.mode,t:d.kt,qs:null,qi:0,ans:null,ok:0};render();return}
  if(d.kr){G.qs=null;render();return}
  if(d.ka!==undefined&&G.qs&&G.ans===null){G.ans=+d.ka;const q=G.qs[G.qi],id=BIDS[q.bi];S.bs[id]=1;const ok=okOf(q,G.ans);if(ok){G.ok++;delete S.bm[id]}else{S.bm[id]=1;vibrate()}rec(id,ok,false);save();render();return}
  if(t.id==='kNext'){G.qi++;G.ans=null;render();window.scrollTo(0,0);return}}
 if((view==='regs'||view==='paras'||view==='where'||view==='man'||view==='defs'||view==='leg')&&G){const n=(view==='regs'?REGS:view==='paras'?PARAS:view==='man'?manFacts():view==='defs'?DEFS:view==='leg'?LEG:WHERE).length;
  if(d.sm){G={mode:d.sm,i:0,flip:false,qs:null,qi:0,ans:null,ok:0};render();return}
  if(t.id==='flip'){G.flip=!G.flip;render();return}
  if(d.sc){G.i=(G.i+(+d.sc)+n)%n;G.flip=false;render();return}
  if(d.ra!==undefined&&G.qs&&G.ans===null){G.ans=+d.ra;const q=G.qs[G.qi],ok=okOf(q,G.ans);if(ok)G.ok++;else vibrate();rec(qid(q),ok,false);render();return}
  if(t.id==='rNext'){G.qi++;G.ans=null;render();window.scrollTo(0,0);return}}
 if(d.item){go('item',+d.item);return}
 if(d.lrn){const n=+d.lrn;if(S.rq[n])delete S.rq[n];else S.rq[n]=1;save();render();return}
 if(view==='item'&&G&&d.tm){G.tm=!G.tm;render();return}
 if(d.go){go(d.go);return}
 if(d.proc){go('proc',d.proc);return}
 if(d.mission){cur=d.mission;view='mission';G=null;render();window.scrollTo(0,0);return}
 if(d.nextp){const r=recommend().filter(p=>p.id!==cur);cur=r[0].id;view='proc';G=null;render();window.scrollTo(0,0);return}
 if(view==='mission'&&G){
  if(d.ord!==undefined){const i=+d.ord,need=G.ord.length;if(i===need){G.ord.push(i)}else{G.err++;vibrate();t.classList.add('shake');setTimeout(()=>t.classList.remove('shake'),400);const er=$('.err');if(er)er.textContent='❌ '+G.err;return}render();return}
  if(d.miss!==undefined&&G.miss&&G.miss.pick===null){const M=G.miss;M.pick=+d.miss;if(M.q.opts[M.pick]!==M.q.a){G.err++;vibrate()}render();return}
  if(t.id==='toQ'){G.stage=3;G.ans=null;render();return}
  if(d.qa!==undefined&&G.ans===null){G.ans=+d.qa;const q=G.qs[G.qi],ok=okOf(q,G.ans);if(!ok){G.err++;vibrate()}rec(qid(q),ok,false);render();return}
  if(t.id==='nextQ'){G.qi++;G.ans=null;render();window.scrollTo(0,0);return}}
 if(view==='sim'&&G){
  if(d.sa!==undefined&&G.ans===null){G.ans=+d.sa;const q=G.qs[G.qi],ok=okOf(q,G.ans);if(ok){G.combo++;G.pts+=10*Math.min(G.combo,5)}else{G.combo=0;G.lives--;G.missed.add(q.pid);vibrate()}rec(qid(q),ok,false);render();return}
  if(t.id==='simNext'){G.qi++;G.ans=null;render();window.scrollTo(0,0);return}}
 if(view==='board'&&G){
  if(d.bm){G={mode:d.bm,i:0,flip:false,qs:null,qi:0,ans:null,ok:0};render();return}
  if(t.id==='flip'){G.flip=!G.flip;render();return}
  if(d.bc){G.i=(G.i+(+d.bc)+BOARD.length)%BOARD.length;G.flip=false;render();return}
  if(d.ba!==undefined&&G.qs&&G.ans===null){G.ans=+d.ba;const q=G.qs[G.qi],ok=okOf(q,G.ans);if(ok)G.ok++;else vibrate();rec(qid(q),ok,false);render();return}
  if(t.id==='bNext'){G.qi++;G.ans=null;render();return}}
 if(view==='forms'&&G){
  if(d.ml!==undefined){G.sel=+d.ml;render();return}
  if(d.mr!==undefined){if(G.sel===null)return;const f=G.set[G.sel];if(f[1]===G.right[+d.mr]){G.done.push(f[0]);G.sel=null}else{G.err++;vibrate()}render();return}}
 if(view==='exam'&&G){
  if(d.ea!==undefined&&G.ans===null){G.ans=+d.ea;const q=G.qs[G.qi],ok=okOf(q,G.ans);if(ok)G.ok++;else{vibrate();q.pid&&G.missed.add(q.pid)}rec(qid(q),ok,false);render();return}
  if(t.id==='eNext'){G.qi++;G.ans=null;render();window.scrollTo(0,0);return}}
});
render();
if('serviceWorker' in navigator&&location.protocol==='https:'){try{navigator.serviceWorker.register('sw.js').catch(()=>{})}catch(e){}}
