/* LEGO Experience Audit — mobile app logic (dependency-free) */
'use strict';

/* ---------------- config ---------------- */
var CFG = {
  owner: 'Buzzretailler',         // GitHub account holding the private data repo
  dataRepo: 'lego-audit-data',    // PRIVATE repo holding data.json
  dataPath: 'data.json',
  branch: 'main'
};
var KEY_LS = 'lea_key';
function isDev(){ return location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname); }

/* ---------------- state ---------------- */
var DATA = null, SETS = [], SOCIAL = {};
var cmpSel = {};

/* ---------------- tiny helpers ---------------- */
function $(id){ return document.getElementById(id); }
function el(tag, cls, html){ var e=document.createElement(tag); if(cls)e.className=cls; if(html!=null)e.innerHTML=html; return e; }
function esc(s){ return (s==null?'':String(s)).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
function half(n){ if(n==null) return '—'; var r=Math.round(n*2)/2; return (''+r).replace('.5','½').replace(/\.0$/,''); }
function scoreColor(s){ return s<=1?'#d8453a':s<=2?'#e0922a':s<=3?'#8a8f98':s<=4?'#1d9e75':'#2f6fed'; }
function oxprColor(v){ if(v==null) return '#8a8f98'; return v>=16?'#2f6fed':v>=14?'#1d9e75':v>=12?'#e0922a':'#d8453a'; }
function toast(msg){ var t=$('toast'); t.textContent=msg; t.classList.add('on'); clearTimeout(t._h); t._h=setTimeout(function(){t.classList.remove('on');},1900); }

/* ---------------- storage ---------------- */
function getKey(){ try{ return localStorage.getItem(KEY_LS); }catch(e){ return null; } }
function setKey(k){ try{ localStorage.setItem(KEY_LS, k); }catch(e){} }
function clearKey(){ try{ localStorage.removeItem(KEY_LS); }catch(e){} }

/* ---------------- data fetch ---------------- */
function dataUrl(){
  if (isDev()) return CFG.dataPath + '?t=' + Date.now();
  return 'https://api.github.com/repos/' + CFG.owner + '/' + CFG.dataRepo +
         '/contents/' + CFG.dataPath + '?ref=' + CFG.branch + '&t=' + Date.now();
}
function fetchData(){
  var headers = { 'Cache-Control': 'no-cache' };
  if (!isDev()){
    var k = getKey();
    if (!k) return Promise.reject({ auth:true });
    headers['Authorization'] = 'Bearer ' + k;
    headers['Accept'] = 'application/vnd.github.raw';
    headers['X-GitHub-Api-Version'] = '2022-11-28';
  }
  return fetch(dataUrl(), { method:'GET', headers:headers, cache:'no-store' }).then(function(res){
    if (res.status === 401 || res.status === 403 || res.status === 404) throw { auth:true, status:res.status };
    if (!res.ok) throw { msg:'Server error ' + res.status };
    return res.json();
  });
}
function loadData(){
  return fetchData().then(function(j){
    DATA = j;
    SETS = (j.sets||[]).slice().sort(function(a,b){ return (b.oxpr||0)-(a.oxpr||0); });
    return j;
  });
}

/* ---------------- navigation ---------------- */
function showScreen(id){
  document.querySelectorAll('.screen').forEach(function(s){ s.classList.toggle('on', s.id===id); });
  var tabbar = $('tabbar');
  tabbar.style.display = (id==='sc-detail'||id==='sc-settings'||id==='sc-login') ? 'none' : 'flex';
}
function showTab(t){
  document.querySelectorAll('.tab').forEach(function(b){ b.classList.toggle('on', b.dataset.tab===t); });
  showScreen('sc-'+t);
  if (t==='compare') renderCompare();
  if (t==='settings') renderSettings();
}

/* ---------------- SETS list ---------------- */
function thumbFor(s){
  if (s.imgs){ var k=Object.keys(s.imgs); if(k.length) return s.imgs[k[0]]; }
  return null;
}
function renderSets(){
  $('setsSub').textContent = SETS.length + ' sets · OXPR /20 · updated ' +
    (DATA && DATA.meta ? (DATA.meta.generated||'').slice(0,10) : '');
  var list = $('setsList'); list.innerHTML='';
  var audited = SETS.filter(function(s){ return s.audited; });
  var other = SETS.filter(function(s){ return !s.audited; });

  var c1 = el('div','card'); audited.forEach(function(s){ c1.appendChild(setRow(s)); });
  list.appendChild(el('div','section-h','Audited sets'));
  list.appendChild(c1);
  if (other.length){
    list.appendChild(el('div','section-h','Comparators (indicative)'));
    var c2 = el('div','card'); other.forEach(function(s){ c2.appendChild(setRow(s)); });
    list.appendChild(c2);
  }
}
function setRow(s){
  var row = el('div','setrow');
  var th = thumbFor(s);
  row.innerHTML =
    (th ? '<img class="thumb" src="'+th+'" alt="">' : '<div class="thumb"></div>') +
    '<div class="meta"><div class="nm">'+esc(s.name)+'</div>'+
      '<div class="sub">'+esc(s.theme)+' · #'+esc(s.set_number)+(s.price?' · '+esc(s.price):'')+'</div></div>'+
    '<div class="right"><div class="oxpr" style="color:'+oxprColor(s.oxpr)+'">'+(s.oxpr!=null?s.oxpr:'—')+'<small>/20</small></div>'+
      (s.red_flag?'<span class="chip red" style="padding:2px 7px;font-size:9.5px">RED FLAG</span>':'')+'</div>'+
    '<div class="chev">&#8250;</div>';
  row.addEventListener('click', function(){ openDetail(s.set_number); });
  return row;
}

/* ---------------- DETAIL ---------------- */
function setById(id){ for(var i=0;i<SETS.length;i++) if(SETS[i].set_number===id) return SETS[i]; return null; }
var SOCIAL_LABEL = {1:'Solo build',2:'Shareable',3:'Some parallel potential',4:'Parallel sub-builds',5:'Built to build together'};

function openDetail(id){
  var s = setById(id); if(!s) return;
  $('detTitle').textContent = s.name;
  var b = $('detailBody'); b.scrollTop=0; b.innerHTML='';

  /* header card */
  var hd = el('div','card'); var p = el('div','pad dhead');
  var meta = '<span>#'+esc(s.set_number)+'</span><span>'+esc(s.theme)+'</span>'+
    (s.pieces?'<span>'+s.pieces+' pcs</span>':'')+(s.price?'<span>'+esc(s.price)+'</span>':'')+(s.year?'<span>'+s.year+'</span>':'');
  var confName = {H:'High',M:'Medium',L:'Low'}[s.confidence]||s.confidence;
  p.innerHTML =
    '<div class="nm">'+esc(s.name)+'</div><div class="mt">'+meta+'</div>'+
    '<div class="scorebar"><div><div class="lbl">OXPR</div><div class="bignum" style="color:'+oxprColor(s.oxpr)+'">'+
      (s.oxpr!=null?s.oxpr:'—')+'<small>/20</small></div></div>'+
      '<div class="chips" style="margin-bottom:4px">'+
        (s.confidence?'<span class="chip">'+esc(confName)+' confidence</span>':'')+
        (s.red_flag?'<span class="chip red">Red flag</span>':'')+
        (s.brickset?'<span class="chip amber">Brickset '+s.brickset+(s.brickset_reviews?' ('+s.brickset_reviews+')':'')+'</span>':'')+
        (s.ip&&s.ip!=='—'?'<span class="chip">'+esc(s.ip)+'</span>':'')+
      '</div></div>';
  hd.appendChild(p); b.appendChild(hd);

  /* journey curve */
  if (s.curve){
    var cc = el('div','card chartcard');
    cc.appendChild(el('div','charttitle','The experience'));
    cc.appendChild(buildCurve(s));
    var leg = el('div','curvelegend','solid = how it was <b>lived</b> · dotted = how it\'s <b>remembered</b>');
    cc.appendChild(leg);
    b.appendChild(cc);
  }

  /* social + play chips */
  var chipsCard = el('div','card'); var cp = el('div','pad');
  var ch = '<div class="chips">';
  if (s.social){ var hi=s.social>=4; ch += '<span class="chip '+(hi?'blue':'')+'">Social build '+s.social+'/5 · '+SOCIAL_LABEL[s.social]+'</span>'; }
  if (s.play){ ch += '<span class="chip '+(s.play>=4?'good':'')+'">Playability '+s.play+'/5'+(s.play>=4?' · memory grows':'')+'</span>'; }
  if (s.rewarding!=null) ch += '<span class="chip">Rewarding '+half(s.rewarding)+'</span>';
  if (s.memorable!=null) ch += '<span class="chip">Memorable '+half(s.memorable)+'</span>';
  if (s.identity_pct!=null) ch += '<span class="chip">Identity at '+s.identity_pct+'%</span>';
  ch += '</div>';
  cp.innerHTML = ch; chipsCard.appendChild(cp); b.appendChild(chipsCard);

  /* dimensions + components */
  if (s.dimensions){
    b.appendChild(el('div','section-h','The three dimensions'));
    var dc = el('div','card');
    ['world','journey','lifeafter'].forEach(function(dk){
      var d = s.dimensions[dk]; if(!d) return;
      var node = el('div','dim');
      var html = '<div class="top"><span class="dn">'+esc(d.label)+'</span>'+
        '<span class="dv" style="color:'+scoreColor(d.avg)+'">'+d.avg.toFixed(2)+'<span style="color:var(--dim);font-size:12px"> /5</span></span></div>'+
        '<div class="wb"><div class="wf" style="width:'+(d.avg/5*100)+'%;background:'+scoreColor(d.avg)+'"></div></div>';
      if (d.components){
        html += '<div class="comps">';
        Object.keys(d.components).forEach(function(ck){
          var v=d.components[ck];
          html += '<div class="comp"><div class="cn">'+esc(ck.replace('journey_arc','arc').replace('memorability','memor.'))+
            '</div><div class="cs" style="color:'+scoreColor(v)+'">'+v+'</div></div>';
        });
        html += '</div>';
      }
      if (d.note) html += '<div class="note">'+esc(d.note)+'</div>';
      node.innerHTML = html; dc.appendChild(node);
    });
    b.appendChild(dc);

    /* radar of the 9 components */
    var comps9 = collectComponents(s);
    if (comps9.length===9){
      var rc = el('div','card chartcard');
      rc.appendChild(el('div','charttitle','Component radar'));
      rc.appendChild(buildRadar(comps9));
      b.appendChild(rc);
    }
  }

  /* memories */
  if (s.memories && s.memories.length){
    b.appendChild(el('div','section-h','Moments worth remembering'));
    var ms = el('div','memscroll');
    s.memories.forEach(function(m){
      var uri = (m.img && s.imgs) ? s.imgs[m.img] : null;
      var card = el('div','memcard'+(m.bad?' bad':''));
      card.innerHTML = (uri?'<img src="'+uri+'" alt="">':'')+
        (m.bad?'<div class="btag">memorable — for the wrong reason</div>':'')+
        '<div class="mc"><div class="mt">'+esc(m.t)+'</div>'+(m.d?'<div class="md">'+esc(m.d)+'</div>':'')+'</div>';
      ms.appendChild(card);
    });
    b.appendChild(ms);
  }

  /* findings */
  if (s.evidence_flags && s.evidence_flags.length){
    b.appendChild(el('div','section-h','Key findings'));
    var fc = el('div','card');
    s.evidence_flags.slice(0,8).forEach(function(f){
      var t = (f.type||'').replace(/_/g,' ');
      var isFlag = /slog|generic|no_|cap|gap|weak/i.test(f.type||'');
      var row = el('div','finding','<span class="ftag '+(isFlag?'flag':'note')+'">'+esc(t)+'</span><span>'+esc(f.description||'')+'</span>');
      fc.appendChild(row);
    });
    b.appendChild(fc);
  }

  /* narrative / framing / note */
  if (s.framing){ b.appendChild(el('div','section-h','How the book frames it'));
    b.appendChild(el('div','card prose muted', esc(s.framing))); }
  if (s.score_note){ b.appendChild(el('div','section-h','The read'));
    b.appendChild(el('div','card prose', esc(s.score_note))); }
  if (s.foot){ b.appendChild(el('div','prose muted', '<em>'+esc(s.foot)+'</em>')); }

  showScreen('sc-detail');
}

function collectComponents(s){
  var out=[]; var map={world:['details','actions','framing'],journey:['texture','memorability','journey_arc'],lifeafter:['play','pride','learning']};
  var short={details:'Detail',actions:'Action',framing:'Framing',texture:'Texture',memorability:'Memory',journey_arc:'Arc',play:'Play',pride:'Pride',learning:'Learn'};
  ['world','journey','lifeafter'].forEach(function(dk){
    var d=s.dimensions&&s.dimensions[dk]; if(!d||!d.components) return;
    map[dk].forEach(function(ck){ if(d.components[ck]!=null) out.push({label:short[ck],value:d.components[ck]}); });
  });
  return out;
}

/* ---------------- CURVE chart (SVG) ---------------- */
function smooth(pts){
  if(pts.length<2) return '';
  var d='M'+pts[0][0]+','+pts[0][1];
  for(var i=0;i<pts.length-1;i++){
    var a=pts[i>0?i-1:i],b=pts[i],c=pts[i+1],e=pts[i+2<pts.length?i+2:i+1];
    d+='C'+(b[0]+(c[0]-a[0])/6)+','+(b[1]+(c[1]-a[1])/6)+' '+(c[0]-(e[0]-b[0])/6)+','+(c[1]-(e[1]-b[1])/6)+' '+c[0]+','+c[1];
  }
  return d;
}
function buildCurve(s){
  var W=360, H=188, padL=14, padR=12, top=22, base=150;
  var bx=function(p){ return padL + (p/100)*(W*0.66 - padL); };           // build occupies left ~66%
  var memX0=W*0.66, memXe=W-padR-6;
  var vy=function(v){ return base - (v/10)*(base-top); };
  var pts = s.curve.map(function(p){ return [bx(p[0]), vy(p[1])]; });
  var line = smooth(pts);
  var area = line + ' L'+pts[pts.length-1][0]+','+base+' L'+pts[0][0]+','+base+' Z';
  var lastV = s.curve[s.curve.length-1][1];
  var mem = s.memorable!=null ? s.memorable : lastV;
  var play = s.play||0, playUp = play>=4;
  var baseV = mem, endV = playUp ? Math.min(mem+0.9,9.8) : mem;
  // remembered line
  var ye=vy(lastV), ym=vy(baseV), px1=memX0+26;
  var rd='M'+memX0+','+ye+' C'+(memX0+14)+','+ye+' '+(px1-14)+','+ym+' '+px1+','+ym;
  for(var i=1;i<=40;i++){ var t=i/40; var xx=px1+(memXe-px1)*t; var v=baseV+(endV-baseV)*t; if(playUp)v+=Math.sin(t*Math.PI*5)*0.16; rd+=' L'+xx+','+vy(v); }
  var yend=vy(endV);

  var svg='<svg viewBox="0 0 '+W+' '+H+'" xmlns="http://www.w3.org/2000/svg">';
  svg+='<defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1">'+
    '<stop offset="0" stop-color="#c0452a" stop-opacity="0.16"/><stop offset="1" stop-color="#c0452a" stop-opacity="0"/></linearGradient></defs>';
  // memory zone bg
  svg+='<rect x="'+memX0+'" y="'+(top-8)+'" width="'+(W-padR-memX0)+'" height="'+(base-top+18)+'" rx="9" fill="#eef4fb"/>';
  svg+='<text x="'+((memX0+memXe)/2)+'" y="'+(top+2)+'" text-anchor="middle" font-size="8.5" font-weight="700" letter-spacing="1.5" fill="#3f5c80">MEMORY</text>';
  // last-brick divider
  svg+='<line x1="'+memX0+'" y1="'+(top-4)+'" x2="'+memX0+'" y2="'+base+'" stroke="#c9b8a6" stroke-width="1" stroke-dasharray="2 3"/>';
  // baseline
  svg+='<line x1="'+padL+'" y1="'+base+'" x2="'+memXe+'" y2="'+base+'" stroke="#ececec"/>';
  // lived
  svg+='<path d="'+area+'" fill="url(#ga)"/>';
  svg+='<path d="'+line+'" fill="none" stroke="#c0452a" stroke-width="2.6" stroke-linecap="round"/>';
  // nodes
  s.curve.forEach(function(p,idx){ var nx=bx(p[0]),ny=vy(p[1]);
    svg+='<circle cx="'+nx+'" cy="'+ny+'" r="3" fill="#fff" stroke="#c0452a" stroke-width="2"/>'; });
  // remembered
  svg+='<path d="'+rd+'" fill="none" stroke="#c0452a" stroke-width="2.4" stroke-dasharray="1 5.5" stroke-linecap="round" opacity="0.92"/>';
  svg+='<circle cx="'+memXe+'" cy="'+yend+'" r="5" fill="#c0452a"/>';
  svg+='<text x="'+memXe+'" y="'+(yend-9)+'" text-anchor="middle" font-size="14" font-weight="800" fill="#c0452a">'+half(endV)+'</text>';
  svg+='<text x="'+(W/2*0.5)+'" y="'+(base+16)+'" text-anchor="middle" font-size="8.5" fill="#b0b0b0">build →</text>';
  svg+='</svg>';
  var wrap=el('div'); wrap.innerHTML=svg; return wrap.firstChild;
}

/* ---------------- RADAR chart (SVG) ---------------- */
function buildRadar(items){
  var W=300, cx=150, cy=148, R=104, n=items.length, max=5;
  function pt(i,r){ var ang=-Math.PI/2 + i*2*Math.PI/n; return [cx+r*Math.cos(ang), cy+r*Math.sin(ang)]; }
  var svg='<svg viewBox="0 0 300 300" xmlns="http://www.w3.org/2000/svg">';
  for(var ring=1;ring<=5;ring++){ var rr=R*ring/5; var poly='';
    for(var i=0;i<n;i++){ var p=pt(i,rr); poly+=(i?' ':'')+p[0].toFixed(1)+','+p[1].toFixed(1); }
    svg+='<polygon points="'+poly+'" fill="none" stroke="#e9eaed" stroke-width="1"/>'; }
  for(var i=0;i<n;i++){ var p=pt(i,R); svg+='<line x1="'+cx+'" y1="'+cy+'" x2="'+p[0].toFixed(1)+'" y2="'+p[1].toFixed(1)+'" stroke="#eef0f3"/>'; }
  var dpoly='';
  for(var i=0;i<n;i++){ var pp=pt(i, R*items[i].value/max); dpoly+=(i?' ':'')+pp[0].toFixed(1)+','+pp[1].toFixed(1); }
  svg+='<polygon points="'+dpoly+'" fill="rgba(192,69,42,.12)" stroke="#c0452a" stroke-width="1.6"/>';
  for(var i=0;i<n;i++){ var pv=pt(i, R*items[i].value/max); svg+='<circle cx="'+pv[0].toFixed(1)+'" cy="'+pv[1].toFixed(1)+'" r="3" fill="'+scoreColor(items[i].value)+'"/>'; }
  for(var i=0;i<n;i++){ var pl=pt(i,R+16);
    svg+='<text x="'+pl[0].toFixed(1)+'" y="'+pl[1].toFixed(1)+'" text-anchor="middle" dominant-baseline="middle" font-size="9.5" font-weight="600" fill="#6b7280">'+esc(items[i].label)+'</text>'; }
  svg+='</svg>';
  var wrap=el('div'); wrap.innerHTML=svg; return wrap.firstChild;
}

/* ---------------- COMPARE ---------------- */
var CMP_COLORS=['#c0452a','#2f6fed','#1d9e75','#e0922a','#7e57c2'];
function renderCompare(){
  var b=$('compareBody'); b.innerHTML='';
  var audited = SETS.filter(function(s){ return s.dimensions; });
  b.appendChild(el('div','section-h','Pick up to 5 sets'));
  var sel=el('div','cmpsel');
  audited.forEach(function(s){
    var t=el('div','cmptog'+(cmpSel[s.set_number]?' on':''), esc(s.name));
    t.addEventListener('click', function(){
      var on=!cmpSel[s.set_number]; var cnt=Object.keys(cmpSel).filter(function(k){return cmpSel[k];}).length;
      if(on && cnt>=5){ toast('Up to 5 at once'); return; }
      cmpSel[s.set_number]=on; renderCompare();
    });
    sel.appendChild(t);
  });
  b.appendChild(sel);
  var chosen = audited.filter(function(s){ return cmpSel[s.set_number]; });
  if(!chosen.length){ b.appendChild(el('div','empty','Select sets to overlay their component radar and scores.')); return; }

  // overlay radar
  var rc=el('div','card chartcard'); rc.appendChild(el('div','charttitle','Component radar'));
  rc.appendChild(buildRadarMulti(chosen)); b.appendChild(rc);
  // score rows
  var sc=el('div','card');
  chosen.forEach(function(s,i){
    var row=el('div','cmprow','<span class="dot" style="background:'+CMP_COLORS[i%5]+'"></span>'+
      '<span class="nm">'+esc(s.name)+'</span>'+
      '<span class="sc" style="color:'+oxprColor(s.oxpr)+'">'+(s.oxpr!=null?s.oxpr:'—')+'<span style="color:var(--dim);font-weight:600;font-size:11px">/20</span></span>');
    row.addEventListener('click',function(){ openDetail(s.set_number); });
    sc.appendChild(row);
  });
  b.appendChild(sc);
}
function buildRadarMulti(sets){
  var W=300,cx=150,cy=150,R=104,max=5;
  var labels=['Detail','Action','Framing','Texture','Memory','Arc','Play','Pride','Learn'];
  var keys=[['world','details'],['world','actions'],['world','framing'],['journey','texture'],['journey','memorability'],['journey','journey_arc'],['lifeafter','play'],['lifeafter','pride'],['lifeafter','learning']];
  var n=9;
  function pt(i,r){ var a=-Math.PI/2+i*2*Math.PI/n; return [cx+r*Math.cos(a),cy+r*Math.sin(a)]; }
  var svg='<svg viewBox="0 0 300 300" xmlns="http://www.w3.org/2000/svg">';
  for(var ring=1;ring<=5;ring++){ var rr=R*ring/5,poly='';
    for(var i=0;i<n;i++){ var p=pt(i,rr); poly+=(i?' ':'')+p[0].toFixed(1)+','+p[1].toFixed(1);} svg+='<polygon points="'+poly+'" fill="none" stroke="#edeef1" stroke-width="1"/>'; }
  for(var i=0;i<n;i++){ var pe=pt(i,R); svg+='<line x1="'+cx+'" y1="'+cy+'" x2="'+pe[0].toFixed(1)+'" y2="'+pe[1].toFixed(1)+'" stroke="#f0f1f4"/>'; }
  sets.forEach(function(s,si){ var col=CMP_COLORS[si%5]; var poly='';
    for(var i=0;i<n;i++){ var d=s.dimensions[keys[i][0]]; var v=(d&&d.components)?d.components[keys[i][1]]:0; var p=pt(i,R*(v||0)/max); poly+=(i?' ':'')+p[0].toFixed(1)+','+p[1].toFixed(1); }
    svg+='<polygon points="'+poly+'" fill="'+col+'14" stroke="'+col+'" stroke-width="1.5"/>'; });
  for(var i=0;i<n;i++){ var pl=pt(i,R+15); svg+='<text x="'+pl[0].toFixed(1)+'" y="'+pl[1].toFixed(1)+'" text-anchor="middle" dominant-baseline="middle" font-size="9" font-weight="600" fill="#6b7280">'+labels[i]+'</text>'; }
  svg+='</svg>'; var wrap=el('div'); wrap.innerHTML=svg; return wrap.firstChild;
}

/* ---------------- SETTINGS ---------------- */
function renderSettings(){
  var b=$('settingsBody'); b.innerHTML='';
  b.appendChild(el('div','section-h','Data'));
  var c=el('div','card slist');
  c.appendChild(el('div','srow','<span>Sets loaded</span><span class="v">'+SETS.length+'</span>'));
  c.appendChild(el('div','srow','<span>Last updated</span><span class="v">'+(DATA&&DATA.meta?(DATA.meta.generated||'—'):'—')+'</span>'));
  c.appendChild(el('div','srow','<span>Source</span><span class="v">'+(isDev()?'local (dev)':'private repo')+'</span>'));
  b.appendChild(c);

  var refresh=el('button','btn sec','Refresh data'); refresh.style.maxWidth='none'; refresh.style.marginTop='14px';
  refresh.addEventListener('click', function(){ doRefresh(); });
  b.appendChild(refresh);

  b.appendChild(el('div','section-h','Access key'));
  var kc=el('div','card slist');
  var k=getKey();
  kc.appendChild(el('div','srow','<span>Key stored</span><span class="v">'+(k?'•••• '+k.slice(-4):'none')+'</span>'));
  b.appendChild(kc);
  var upd=el('button','btn sec','Update key'); upd.style.maxWidth='none'; upd.style.marginTop='14px';
  upd.addEventListener('click', function(){ clearKey(); showLogin(''); });
  b.appendChild(upd);
  var clr=el('button','btn danger','Clear key & sign out'); clr.style.maxWidth='none'; clr.style.marginTop='10px';
  clr.addEventListener('click', function(){ clearKey(); showLogin(''); });
  b.appendChild(clr);

  b.appendChild(el('div','prose muted','<em>LEGO Experience Audit · '+(DATA&&DATA.meta?esc(DATA.meta.framework):'')+
    '. The access key lives only on this phone. Pull down on the Sets screen to refresh.</em>'));
}

/* ---------------- refresh / login ---------------- */
function showLogin(msg){ $('loginErr').textContent=msg||''; $('keyInput').value=''; showScreen('sc-login'); }
function doRefresh(){
  return loadData().then(function(){ renderSets(); toast('Updated'); }).catch(function(e){
    if(e&&e.auth){ showLogin('Key invalid or expired — please re-enter.'); }
    else toast('Could not refresh');
  });
}
function boot(){
  var P=new URLSearchParams(location.search);
  if(P.get('login')==='1'){ showLogin(''); return; }
  if(!isDev() && !getKey()){ showLogin(''); return; }
  loadData().then(function(){
    renderSets();
    var tab=P.get('tab'), ds=P.get('set');
    if(ds){ showTab('sets'); openDetail(ds); } else { showTab(tab||'sets'); }
  }).catch(function(e){
    if(e&&e.auth) showLogin('Key invalid or expired — please re-enter.');
    else { showTab('sets'); $('setsList').innerHTML='<div class="empty">Could not load data. Pull to refresh.</div>'; }
  });
}

/* ---------------- pull to refresh ---------------- */
function wirePTR(bodyEl, ptrEl){
  var startY=0, pulling=false, dist=0, TH=64;
  bodyEl.addEventListener('touchstart', function(e){ if(bodyEl.scrollTop<=0){ startY=e.touches[0].clientY; pulling=true; dist=0; } }, {passive:true});
  bodyEl.addEventListener('touchmove', function(e){
    if(!pulling) return;
    dist=e.touches[0].clientY-startY;
    if(dist>0){ var d=Math.min(dist*0.5, 80); ptrEl.style.transform='translateY('+(d-54)+'px)'; }
  }, {passive:true});
  bodyEl.addEventListener('touchend', function(){
    if(!pulling) return; pulling=false;
    if(dist>TH){ ptrEl.style.transform='translateY(8px)'; ptrEl.classList.add('spin');
      doRefresh().then(function(){ ptrEl.classList.remove('spin'); ptrEl.style.transform='translateY(-54px)'; });
    } else { ptrEl.style.transform='translateY(-54px)'; }
    dist=0;
  });
}

/* ---------------- wire up ---------------- */
$('unlockBtn').addEventListener('click', function(){
  var k=$('keyInput').value.trim(); if(!k){ $('loginErr').textContent='Enter your key.'; return; }
  setKey(k); $('loginErr').textContent='Checking…';
  loadData().then(function(){ renderSets(); showTab('sets'); }).catch(function(e){
    clearKey(); $('loginErr').textContent = (e&&e.auth)?'That key didn\'t work. Check it and try again.':'Could not reach the data. Try again.';
  });
});
$('keyInput').addEventListener('keydown', function(e){ if(e.key==='Enter') $('unlockBtn').click(); });
document.querySelectorAll('.tab').forEach(function(b){ b.addEventListener('click', function(){ showTab(b.dataset.tab); }); });
$('toSettings').addEventListener('click', function(){ showTab('settings'); });
$('detBack').addEventListener('click', function(){ showTab('sets'); });
$('setBack').addEventListener('click', function(){ showTab('sets'); });
wirePTR($('setsBody'), $('ptr1'));

if('serviceWorker' in navigator){
  if(isDev()){ navigator.serviceWorker.getRegistrations().then(function(rs){ rs.forEach(function(r){ r.unregister(); }); }).catch(function(){}); }
  else { window.addEventListener('load', function(){ navigator.serviceWorker.register('sw.js').catch(function(){}); }); }
}

boot();
