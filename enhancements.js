const cacheKey='chessStudioReviewsV7',cacheVersion=7;
let openingCatalog=null,showArrows=false,studyClient=null,study=null;
const pieceNames={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
ratingStyles.Book=['#8fb9db','▣','This move appears in the opening catalog.'];
function positionKey(s){
 let parts=toFen(s).split(' ');
 if(s.ep>=0&&!all(s).some(m=>m.ep))parts[3]='-';
 return parts.slice(0,4).join(' ')
}
function fromUci(s,u){
 if(!u||!(/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u)))return null;
 let i=(8-Number(u[1]))*8+'abcdefgh'.indexOf(u[0]),j=(8-Number(u[3]))*8+'abcdefgh'.indexOf(u[2]);
 let m=legal(s,i).find(x=>x.j===j);
 return m?{...m,prom:u[4]||'q'}:null
}
function lineMoves(s,uci){
 let out=[],state=s;
 for(let u of uci||[]){
  let m=fromUci(state,u);if(!m)break;
  out.push({uci:u,move:m,san:moveSan(state,m,m.prom)});state=apply(state,m,m.prom)
 }return out
}
function reviewSignature(){
 return JSON.stringify([cacheVersion,$('engineFlavor').value,toFen(positions[0]),reviewHeaders.WhiteElo||'',reviewHeaders.BlackElo||'',notations.map((n,i)=>uciMove(positions[i],n.move))])
}
function readCache(){
 try{
  let current=JSON.parse(localStorage.getItem(cacheKey)||'[]');
  if(!Array.isArray(current))current=[];
  if(!localStorage.getItem(cacheKey)){
   let old=JSON.parse(localStorage.getItem('chessStudioReviewsV6')||'[]');
   if(Array.isArray(old))current=old.filter(x=>x.version===6).map(x=>{
    let sig=JSON.parse(x.signature);sig[0]=cacheVersion;
    return {...x,version:cacheVersion,signature:JSON.stringify(sig),legacy:true}
   });
   try{localStorage.setItem(cacheKey,JSON.stringify(current))}catch{}
  }
  return current.filter(x=>x.version===cacheVersion)
 }catch{return []}
}
function writeCache(items){
 try{localStorage.setItem(cacheKey,JSON.stringify(items));return true}catch{return false}
}
function saveReviewCache(){
 if(!positions.length||!notations.length||ratings.length!==notations.length||ratings.some(r=>!r))return;
 let signature=reviewSignature(),item={version:cacheVersion,signature,positions,notations,ratings,
  title:$('players').textContent,headers:reviewHeaders,effort:$('effort').value,flavor:$('engineFlavor').value,free:freeMode,date:Date.now()};
 let items=[item,...readCache().filter(x=>x.signature!==signature)].slice(0,10);
 while(items.length&&!writeCache(items))items.pop();
 if(!items.length)$('progress').textContent='Analysis complete. Browser storage is full, so this review was not saved.';
 renderSaved()
}
function restoreMatchingReview(){
 if(!positions.length)return false;
 let item=readCache().find(x=>!x.legacy&&x.signature===reviewSignature());
 if(!item||!Array.isArray(item.ratings)||item.ratings.length!==notations.length)return false;
 ratings=item.ratings;$('effort').value=item.effort;$('progress').textContent='Saved analysis restored.';
 updateAccuracy();return true
}
function openSaved(item){
 generation++;if(client){client.close();client=null}
 positions=item.positions;notations=item.notations;ratings=item.ratings;reviewHeaders=item.headers||{};freeMode=!!item.free;freeSelected=-1;
 ply=0;shownPly=-1;$('workspace').hidden=false;$('freeHint').hidden=!freeMode;
 $('players').textContent=item.title;$('slider').max=notations.length;$('effort').value=item.effort;$('engineFlavor').value=item.flavor||'lite';$('engineFlavor').disabled=false;
 $('analyze').disabled=false;$('stop').hidden=true;$('progress').textContent=item.legacy?'Previous ratings restored. Analyze again for updated ratings.':'Saved analysis restored.';
 updateAccuracy();renderReview()
}
function renderSaved(){
 let list=$('savedReviews');if(!list)return;list.replaceChildren();
 let items=readCache();
 if(!items.length){list.textContent='No saved reviews yet.';return}
 for(let item of items){
  let wrap=document.createElement('div');wrap.className='saved-row';
  let row=document.createElement('button');row.className='saved-item';
  row.textContent=item.title+' · '+new Date(item.date).toLocaleDateString()+(item.legacy?' · Previous ratings':'');
  row.onclick=()=>openSaved(item);
  let remove=document.createElement('button');remove.textContent='✕';remove.className='remove-saved';remove.setAttribute('aria-label','Remove saved review '+item.title);
  remove.onclick=()=>{if(confirm('Remove this saved analysis from this device?')){writeCache(readCache().filter(x=>x.signature!==item.signature));renderSaved()}};
  wrap.append(row,remove);list.append(wrap)
 }
}
function applyBookLabel(i){
 if(!openingCatalog||i>=30||!ratings[i]||ratings[i].drop>=.05||!['Best','Excellent','Good'].includes(ratings[i].label))return;
 let entry=openingCatalog[positionKey(positions[i])],move=uciMove(positions[i],notations[i].move);
 if(entry?.[2].includes(move))ratings[i].label='Book'
}
function openingAt(states,index){
 if(!openingCatalog)return null;
 for(let i=index;i>=0;i--){
  let entry=openingCatalog[positionKey(states[i])];
  if(entry?.[1])return {eco:entry[0],name:entry[1],ply:i}
 }return null
}
function openingChoices(s){
 let moves=(openingCatalog?.[positionKey(s)]?.[2]||[]).slice();
 if(toFen(s).split(' ').slice(0,4).join(' ')===toFen(initial()).split(' ').slice(0,4).join(' ')){
  let priority=['e2e4','d2d4','g1f3','c2c4'];
  moves.sort((a,b)=>(priority.includes(a)?priority.indexOf(a):99)-(priority.includes(b)?priority.indexOf(b):99))
 }
 return moves
}
function coachText(i){
 let r=ratings[i],s=positions[i],m=notations[i]?.move;if(!s||!m||!r)return 'Analyze the game to receive a move explanation.';
 let p=type(s.b[m.i]),after=apply(s,m,m.prom||'q'),captured=type(s.b[m.j])||(m.ep?'p':null);
 let facts=[];
 if(m.castle)facts.push('The king castles '+(m.castle==='K'?'kingside':'queenside')+' and the rook moves toward the center.');
 else if(captured)facts.push('The '+pieceNames[p]+' captures a '+pieceNames[captured]+'.');
 else facts.push('The '+pieceNames[p]+' moves to '+square(m.j)+'.');
 if(checked(after.b,after.turn))facts.push('It gives check.');
 let threats=pseudo({...after,turn:s.turn},m.j).filter(x=>values[type(after.b[x.j])]>=300);
 if(threats.length>=2)facts.push('The moved piece attacks multiple valuable pieces.');
 if(r.label==='Brilliant'){
  let offer=sacrificeInfo(s,m);if(offer)facts.push('The '+pieceNames[offer.piece]+' on '+offer.square+' can be captured in the exchange line.');
 }
 if(r.drop>=.05){
  let best=lineMoves(s,r.pv||[r.best]);if(best.length)facts.push('Stockfish prefers '+best.slice(0,3).map(x=>x.san).join(' ')+'.');
  let replies=lineMoves(s,r.playedPv||[]);
  if(replies[1]){
   let reply=fromUci(after,replies[1].uci),taken=reply&&(after.b[reply.j]||(reply.ep?'wp':null));
   facts.push('In the played line, the reply is '+replies[1].san+(taken?' and captures a '+pieceNames[type(taken)]:'.')+(taken?'.':''))
  }
 }else facts.push('The engine estimates little loss of expected points.');
 return facts.join(' ')
}
function arrowFor(u,s,board=$('board'),reverse=flipped){
 let m=fromUci(s,u);if(!m)return;
 let point=i=>{let n=reverse?63-i:i;return [(n%8+.5)*100,((n>>3)+.5)*100]};
 let [x,y]=point(m.i),[tx,ty]=point(m.j),dx=tx-x,dy=ty-y,len=Math.hypot(dx,dy);
 if(!len)return;dx/=len;dy/=len;
 let svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 800 800');svg.setAttribute('class','best-arrow');svg.setAttribute('aria-hidden','true');
 let ns=svg.namespaceURI,defs=document.createElementNS(ns,'defs'),gradient=document.createElementNS(ns,'linearGradient');
 let gradientId=board.id+'ArrowGradient';gradient.id=gradientId;
 for(let [offset,c] of [['0%','#49d9bc'],['100%','#a2f4a2']]){
  let stop=document.createElementNS(ns,'stop');stop.setAttribute('offset',offset);stop.setAttribute('stop-color',c);gradient.append(stop)
 }
 defs.append(gradient);svg.append(defs);
 let path=document.createElementNS(ns,'path'),angle=Math.atan2(dy,dx)*180/Math.PI;
 path.setAttribute('transform','translate('+x+' '+y+') rotate('+angle+')');
 path.setAttribute('d','M 0 -8 L '+(len-34)+' -8 L '+(len-34)+' -21 Q '+(len-34)+' -25 '+(len-29)+' -21 L '+(len+8)+' 0 L '+(len-29)+' 21 Q '+(len-34)+' 25 '+(len-34)+' 21 L '+(len-34)+' 8 L 0 8 Q -8 0 0 -8 Z');
 path.setAttribute('fill','url(#'+gradientId+')');svg.append(path);board.append(svg)
}
const toolsBar=document.createElement('div');toolsBar.className='row study-tools';
toolsBar.innerHTML='<button id="arrowToggle" aria-pressed="false">Preview best move</button><button id="lineStart">Show best line</button><button id="exportReview">Export PGN</button>';
document.querySelector('.controls').after(toolsBar);
const countBar=document.createElement('div');countBar.className='rating-counts';$('summary').after(countBar);
function renderCounts(){
 countBar.replaceChildren();
 let counts=new Map();for(let r of ratings)if(r)counts.set(r.label,(counts.get(r.label)||0)+1);
 for(let [label,n] of counts){
  let b=document.createElement('button');b.textContent=label+' '+n;
  b.style.setProperty('--rating',ratingStyle(label)[0]);
  b.onclick=()=>{
   let i=ratings.findIndex((r,j)=>j>=ply&&r?.label===label);
   if(i<0)i=ratings.findIndex(r=>r?.label===label);
   if(i>=0){ply=i+1;renderReview()}
  };countBar.append(b)
 }
}
function renderExtras(){
 if(!positions.length)return;
 let s=positions[ply],r=ratings[ply-1];
 $('arrowToggle').setAttribute('aria-pressed',String(showArrows));
 $('arrowToggle').disabled=!r;$('lineStart').disabled=!r;
 $('exportReview').disabled=!notations.length;renderCounts();
 $('coachText').textContent=ply?coachText(ply-1):'Select a move to see the coach’s notes.';
 if(showArrows&&r&&ply>0)arrowFor(r.best,positions[ply-1]);
 $('arrowToggle').textContent=showArrows?'Show played position':'Preview best move';
 let named=openingAt(positions,ply),entry=openingCatalog?.[positionKey(s)];
 $('openingInfo').textContent=!openingCatalog?'Opening catalog unavailable.':named?named.eco+' · '+named.name:'No named opening found yet.';
 let list=$('openingMoves');list.replaceChildren();
 for(let u of openingChoices(s)){
  let m=fromUci(s,u);if(!m)continue;
  let btn=document.createElement('button');btn.textContent=moveSan(s,m,m.prom);
  btn.onclick=()=>openStudy('opening',s,[u]);list.append(btn)
 }
 if(openingCatalog&&!list.children.length)list.textContent='No catalog continuations from this position.'
}
$('arrowToggle').onclick=()=>{showArrows=!showArrows;renderReview()};
$('lineStart').onclick=()=>{
 let i=ply-1,r=ratings[i];if(r)openStudy('line',positions[i],r.pv||[r.best])
};
function annotatedPgn(){
 let tags={...reviewHeaders},start=positions[0],standard=toFen(initial()).split(' ').slice(0,4).join(' ');
 if(toFen(start).split(' ').slice(0,4).join(' ')!==standard){tags.SetUp='1';tags.FEN=toFen(start)}
 else{delete tags.SetUp;delete tags.FEN}
 tags.Result=['1-0','0-1','1/2-1/2','*'].includes(tags.Result)?tags.Result:'*';
 let escape=v=>String(v).replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/[\r\n]/g,' ');
 let head=Object.entries(tags).filter(([k])=>/^[A-Za-z0-9_]+$/.test(k)).map(([k,v])=>'['+k+' "'+escape(v)+'"]').join('\n');
 let body=[],number=start.full||1;
 for(let i=0;i<notations.length;i++){
  let s=positions[i],r=ratings[i];
  if(s.turn==='w')body.push(number+'.');else if(i===0)body.push(number+'...');
  body.push(notations[i].san);
  if(r){let best=lineMoves(s,[r.best])[0];body.push('{'+r.label+'; estimated points lost '+(r.drop*100).toFixed(1)+'%'+(best?'; best '+best.san:'')+'}')}
  if(s.turn==='b')number++
 }
 return head+'\n\n'+body.join(' ')+' '+tags.Result+'\n'
}
$('exportReview').onclick=()=>{
 let blob=new Blob([annotatedPgn()],{type:'application/x-chess-pgn'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='chess-review.pgn';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
};
document.addEventListener('keydown',e=>{
 if(!positions.length||document.querySelector('dialog[open]')||/INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName)||e.altKey||e.ctrlKey||e.metaKey)return;
 let dest=e.key==='ArrowLeft'?ply-1:e.key==='ArrowRight'?ply+1:e.key==='Home'?0:e.key==='End'?notations.length:null;
 if(dest!==null){e.preventDefault();ply=Math.max(0,Math.min(notations.length,dest));renderReview()}
});
fetch('openings.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{
 openingCatalog=data;
 for(let i=0;i<ratings.length;i++)if(ratings[i])applyBookLabel(i);
 if(positions.length)renderReview()
}).catch(()=>{$('openingInfo').textContent='Opening catalog unavailable.'});
renderSaved();
if('serviceWorker' in navigator&&window.isSecureContext){
 navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{
  let badge=$('offlineStatus');badge.textContent='Offline ready';badge.hidden=false
 }).catch(()=>{})
}

function stopStudyEngine(){
 if(studyClient){studyClient.close();studyClient=null}
}
function buildStudy(){
 study.states=[study.base];study.sans=[];
 for(let u of study.steps){
  let s=study.states[study.states.length-1],m=fromUci(s,u);if(!m)break;
  study.sans.push(moveSan(s,m,m.prom));study.states.push(apply(s,m,m.prom))
 }
 study.steps=study.steps.slice(0,study.sans.length);
 study.cursor=Math.min(study.cursor,study.steps.length)
}
function openStudy(mode,base,steps){
 stopStudyEngine();study={mode,base,steps:steps.slice(),cursor:mode==='opening'?1:0,selected:-1,flipped:false,message:'',branches:[]};
 buildStudy();$('studyDialog').hidden=false;renderStudy();
 $('studyDialog').scrollIntoView({behavior:appearance.motion==='on'&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'auto',block:'start'})
}
function renderStudy(){
 if(!study)return;
 let s=study.states[study.cursor],board=$('studyBoard');board.replaceChildren();
 $('studyTitle').textContent=study.mode==='opening'?'Opening explorer':'Engine variation';
 $('studyMessage').textContent=study.message||((s.turn==='w'?'White':'Black')+' to move · Select a piece to explore.');
 let targets=study.selected>=0?legal(s,study.selected):[];
 let previous=study.cursor>0?fromUci(study.states[study.cursor-1],study.steps[study.cursor-1]):null;
 for(let n=0;n<64;n++){
  let i=study.flipped?63-n:n;
  let cell=document.createElement('button');cell.className='study-square '+(((i>>3)+i%8)%2?'dark':'light');
  cell.setAttribute('aria-label',square(i));if(s.b[i])cell.append(makePiece(color(s.b[i]),type(s.b[i])));
  if(appearance.coordinates==='on'){
   if(n%8===0){let tag=document.createElement('span');tag.className='board-coord rank-coord';tag.textContent=8-(i>>3);cell.append(tag)}
   if(n>=56){let tag=document.createElement('span');tag.className='board-coord file-coord';tag.textContent='abcdefgh'[i%8];cell.append(tag)}
  }
  if(i===study.selected)cell.classList.add('chosen');
  if(previous&&(i===previous.i||i===previous.j))cell.classList.add('study-last');
  if(targets.some(m=>m.j===i))cell.classList.add('legal');
  cell.onclick=()=>studyClick(i);board.append(cell)
 }
 let last=study.lastRendered;
 if(Number.isInteger(last)&&Math.abs(study.cursor-last)===1){
  let forward=study.cursor>last,index=forward?last:study.cursor;
  let m=fromUci(study.states[index],study.steps[index]);
  if(m)animateBoardMove(board,m,forward,study.flipped)
 }
 study.lastRendered=study.cursor;
 if($('studyArrow').checked&&study.steps[study.cursor])arrowFor(study.steps[study.cursor],s,board,study.flipped);
 $('studyBack').disabled=study.cursor===0;
 $('studyForward').disabled=study.cursor>=study.steps.length;
 $('studyReset').disabled=study.cursor===0;
 let line=$('studyLine');line.replaceChildren();
 study.sans.forEach((san,i)=>{
  let b=document.createElement('button'),state=study.states[i];
  b.textContent=(state.full||1)+(state.turn==='w'?'. ':'... ')+san;b.classList.toggle('current',study.cursor===i+1);
  b.onclick=()=>{study.cursor=i+1;study.selected=-1;study.message='';renderStudy()};line.append(b)
 });
 let branches=$('studyBranches');branches.replaceChildren();
 study.branches.forEach((branch,i)=>{
  let b=document.createElement('button');b.textContent='Branch '+(i+1);
  b.onclick=()=>{let current={cursor:study.cursor,steps:study.steps.slice()};study.steps=branch.steps.slice();study.cursor=branch.cursor;study.branches[i]=current;study.selected=-1;study.message='';buildStudy();renderStudy()};
  branches.append(b)
 });
 let opening=$('studyOpenings');opening.replaceChildren();
 if(study.mode==='opening'&&openingCatalog){
  let entry=openingCatalog[positionKey(s)],title=document.createElement('p');
  title.textContent=entry?.[1]?entry[0]+' · '+entry[1]:'Catalog continuations';opening.append(title);
  for(let u of openingChoices(s)){
   let m=fromUci(s,u);if(!m)continue;
   let b=document.createElement('button');b.textContent=moveSan(s,m,m.prom);b.onclick=()=>studyAppend(u);opening.append(b)
  }
 }
}
function studyAppend(u){
 if(!study)return;
 let s=study.states[study.cursor];if(!fromUci(s,u))return;
 if(study.cursor<study.steps.length)study.branches.push({cursor:study.cursor,steps:study.steps.slice()});
 study.steps=study.steps.slice(0,study.cursor);study.steps.push(u);study.cursor++;study.selected=-1;study.message='';
 buildStudy();renderStudy()
}
async function studyClick(i){
 if(!study)return;
 let s=study.states[study.cursor],m=study.selected>=0?legal(s,study.selected).find(x=>x.j===i):null;
 if(m){
  let prom='q';
  if(type(s.b[m.i])==='p'&&(m.j<8||m.j>=56)){
   let dlg=$('promoteDialog');dlg.returnValue='cancel';dlg.showModal();
   prom=await new Promise(resolve=>dlg.addEventListener('close',()=>resolve(dlg.returnValue),{once:true}));
   if(!['q','r','b','n'].includes(prom))return
  }
  studyAppend(uciMove(s,{...m,prom}));return
 }
 study.selected=color(s.b[i])===s.turn?i:-1;renderStudy()
}
$('studyBack').onclick=()=>{if(study){study.cursor=Math.max(0,study.cursor-1);study.selected=-1;study.message='';renderStudy()}};
$('studyForward').onclick=()=>{if(study){study.cursor=Math.min(study.steps.length,study.cursor+1);study.selected=-1;study.message='';renderStudy()}};
$('studyReset').onclick=()=>{if(study){study.cursor=0;study.selected=-1;study.message='';renderStudy()}};
$('studyClose').onclick=()=>{stopStudyEngine();study=null;$('studyDialog').hidden=true;document.querySelector('.study-tools').scrollIntoView({block:'center'})};
$('studyFlip').onclick=()=>{if(study){study.flipped=!study.flipped;study.lastRendered=study.cursor;renderStudy()}};
$('studyDialog').addEventListener('keydown',e=>{
 if(!study||!['ArrowLeft','ArrowRight'].includes(e.key))return;
 e.preventDefault();e.stopPropagation();
 study.cursor=Math.max(0,Math.min(study.steps.length,study.cursor+(e.key==='ArrowRight'?1:-1)));
 study.selected=-1;study.message='';renderStudy()
});
 $('studyEngine').onclick=async()=>{
 if(!study||studyClient)return;
 let session=study,cursor=study.cursor,s=study.states[cursor],engine=new StockfishClient($('engineFlavor').value);studyClient=engine;
 $('studyEngine').disabled=true;study.message='Analyzing position…';renderStudy();
 try{
  await engine.init();let result=await engine.analyze(toFen(s),800);
  if(study!==session||study.cursor!==cursor||positionKey(study.states[study.cursor])!==positionKey(s))return;
  if(!result.move||result.move==='(none)')throw Error('No legal continuation.');
  if(study.cursor<study.steps.length)study.branches.push({cursor:study.cursor,steps:study.steps.slice()});
  study.steps=study.steps.slice(0,study.cursor).concat(result.pv);buildStudy();
  study.message='Engine continuation added · depth '+result.depth+'.'
 }catch(e){if(study===session)study.message=e.message}
 finally{engine.close();if(studyClient===engine)studyClient=null;$('studyEngine').disabled=false;if(study===session)renderStudy()}
};
$('studyArrow').onchange=()=>{if(study)renderStudy()};

