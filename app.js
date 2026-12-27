const $=id=>document.getElementById(id);
let positions=[],notations=[],ratings=[],ply=0,flipped=false,generation=0,client=null,shownPly=-1,reviewHeaders={};
function message(t){$('message').textContent=t}
function splitGames(text){return text.trim().split(/\n(?=\s*\[Event\s)/).filter(x=>x.trim())}
function fenState(fen){
 let [placement,turn,rights,ep,half,full]=fen.split(/\s+/),b=[];
 for(let ch of placement){if(ch==='/')continue;if(/\d/.test(ch)){b.push(...Array(Number(ch)).fill(null));continue}b.push((ch===ch.toUpperCase()?'w':'b')+ch.toLowerCase())}
 if(b.length!==64)throw Error('Invalid FEN position');
 return {b,turn:turn||'w',rights:rights==='-'?'':rights||'',ep:ep&&ep!=='-'?(8-Number(ep[1]))*8+'abcdefgh'.indexOf(ep[0]):-1,half:Number(half)||0,full:Number(full)||1}
}
function parseGame(text){
 let headers={};for(let m of text.matchAll(/^\s*\[(\w+)\s+"((?:\\.|[^"])*)"\]\s*$/gm))headers[m[1]]=m[2].replace(/\\"/g,'"');
 let body=text.replace(/^\s*\[.*?\]\s*$/gm,'').replace(/\{[^}]*\}/gs,' ').replace(/;[^\n]*/g,' ');
 let clean='',depth=0;for(let ch of body){if(ch==='(')depth++;else if(ch===')')depth=Math.max(0,depth-1);else if(!depth)clean+=ch}
 let tokens=clean.replace(/\d+\.(?:\.\.)?/g,' ').replace(/\$\d+/g,' ').trim().split(/\s+/).filter(x=>x&&!['1-0','0-1','1/2-1/2','*','...'].includes(x));
 let s=headers.FEN?fenState(headers.FEN):initial(),pos=[s],notes=[];
 for(let token of tokens){
 let san=token.replace(/[+#!?]+$/g,'').replace(/0/g,'O'),moves=all(s),m;
 if(san==='O-O'||san==='O-O-O')m=moves.find(x=>x.castle===(san==='O-O'?'K':'Q'));
 else{
 let match=san.match(/^([KQRBN])?([a-h])?([1-8])?(x)?([a-h][1-8])(?:=?([QRBN]))?$/);
 if(!match)throw Error('Cannot read move '+token);
 let [,piece,srcFile,srcRank,capture,dest,promotion]=match;
 let destIndex=(8-Number(dest[1]))*8+'abcdefgh'.indexOf(dest[0]);
 m=moves.find(x=>type(s.b[x.i])===(piece||'P').toLowerCase()&&x.j===destIndex&&(!srcFile||x.i%8==='abcdefgh'.indexOf(srcFile))&&(!srcRank||8-(x.i>>3)===Number(srcRank)));
 if(m)m={...m,prom:promotion?.toLowerCase()||'q'};
 }
 if(!m)throw Error('Illegal or unsupported move '+token);
 s=apply(s,m,m.prom||'q');pos.push(s);notes.push({san:token,move:m})
 }
 if(!notes.length)throw Error('No moves found in PGN');
 return {headers,pos,notes}
}
function loadGame(text){
 try{
 let g=parseGame(text);generation++;if(client){client.close();client=null}freeMode=false;freeSelected=-1;reviewHeaders=g.headers;$('freeHint').hidden=true;positions=g.pos;notations=g.notes;ratings=[];ply=0;shownPly=-1;
 $('workspace').hidden=false;$('players').textContent=(g.headers.White||'White')+'  •  '+(g.headers.Black||'Black')+'  |  '+(g.headers.Result||'*');
 $('slider').max=notations.length;$('progress').textContent='Ready to analyze.';$('analyze').disabled=false;$('engineFlavor').disabled=false;$('stop').hidden=true;$('summary').textContent='';restoreMatchingReview();renderReview();message('Game loaded · '+notations.length+' half moves')
 }catch(e){message(e.message)}
}
function renderReview(){
 let preview=showArrows&&ply>0&&ratings[ply-1],b=positions[preview?ply-1:ply].b,board=$('board');board.replaceChildren();
 for(let n=0;n<64;n++){let i=flipped?63-n:n,p=b[i],el=document.createElement('div');el.className='sq '+(((i>>3)+i%8)%2?'dark':'light');
 if(p){el.append(makePiece(color(p),type(p)))}
 if(freeMode){
  el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('aria-label',square(i));
  if(i===freeSelected)el.classList.add('chosen');
  if(freeSelected>=0&&legal(positions[ply],freeSelected).some(m=>m.j===i))el.classList.add('legal');
  el.onclick=()=>freeClick(i);el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();freeClick(i)}}
 }
 if(appearance.coordinates==='on'){
  if(n%8===0){let tag=document.createElement('span');tag.className='board-coord rank-coord';tag.textContent=8-(i>>3);el.append(tag)}
  if(n>=56){let tag=document.createElement('span');tag.className='board-coord file-coord';tag.textContent='abcdefgh'[i%8];el.append(tag)}
 }
 if(!preview&&ply&&[notations[ply-1].move.i,notations[ply-1].move.j].includes(i))el.classList.add('highlight');board.append(el)}
 if(!preview)animatePosition();updateMoveCard();shownPly=ply;
 drawGraph();$('slider').value=ply;$('first').disabled=$('prev').disabled=ply===0;$('next').disabled=$('last').disabled=ply===notations.length;
 let r=ratings[ply-1];$('feedback').textContent=ply===0?'Starting position':notations[ply-1].san+(r?' · '+r.label+' · '+lossDescription(r):' · Analyze to see feedback.');
 let list=$('moves');list.replaceChildren();
 for(let i=0;i<notations.length;i++){
 if(i%2===0){let num=document.createElement('span');num.textContent=Math.floor(i/2)+1+'.';list.append(num)}
 let btn=document.createElement('button');btn.textContent=notations[i].san;btn.classList.toggle('current',ply===i+1);
 if(ratings[i]){let badge=document.createElement('small');badge.className='badge';badge.style.setProperty('--badge-color',ratingStyle(ratings[i].label)[0]);badge.textContent=ratings[i].label;btn.append(badge)}
 btn.onclick=()=>{ply=i+1;renderReview()};list.append(btn)
 }
 renderExtras()
}
const ratingStyles={
 Brilliant:['#59dbd1','!!','A sound material sacrifice candidate.'],
 Great:['#78aef5','!','A critical move with a large gap to alternatives.'],
 Best:['#85d88b','★','Stockfish’s top choice.'],
 Excellent:['#a1d98d','✓','Very close to the top choice.'],
 Good:['#a8ce85','✓','A playable move with a small loss of expected points.'],
 Tricky:['#ba91ef','!?','A tactical threat that may be difficult to answer.'],
 Miss:['#e49378','✕','A chance to capitalize on the opponent’s error.'],
 Inaccuracy:['#e8c16b','?!','A noticeable drop in expected points.'],
 Mistake:['#e9985d','?','A substantial drop in expected points.'],
 Blunder:['#ef7773','??','A large drop in expected points.'],
 Forced:['#a6b7c8','→','Only one legal move was available.']
};
function ratingStyle(label){return ratingStyles[label]||['#8ba6b8','•','']}
function updateMoveCard(){
 let r=ratings[ply-1],card=$('moveCard'),changed=shownPly!==ply;
 let [accent,icon,detail]=r?ratingStyle(r.label):['#8ba6b8','♟','Analyze the game to see its ratings.'];
 card.style.setProperty('--accent',accent);$('moveIcon').textContent=icon;
 $('moveTitle').textContent=ply?(notations[ply-1].san+' · '+(r?r.label:'Not analyzed')):'Starting position';
 $('moveDetail').textContent=ply?(r?detail+' Expected points lost '+(r.drop*100).toFixed(1)+'%.':detail):'Step through the game to review moves.';
 if(changed){card.classList.remove('pop');void card.offsetWidth;card.classList.add('pop')}
}
function animatePosition(){
 if(appearance.motion==='off'||Math.abs(ply-shownPly)!==1||shownPly<0||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 let forward=ply>shownPly,m=notations[(forward?ply:shownPly)-1]?.move;if(!m)return;
 animateBoardMove($('board'),m,forward,flipped)
}
function animateBoardMove(board,m,forward=true,reverse=false){
 if(appearance.motion==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 let paths=[[m.i,m.j]];
 if(m.castle){
  let base=m.i&~7;
  paths.push([base+(m.castle==='K'?7:0),base+(m.castle==='K'?5:3)])
 }
 let cells=board.children;
 for(let [aIndex,bIndex] of paths){
  let from=forward?aIndex:bIndex,to=forward?bIndex:aIndex;
  let source=cells[reverse?63-from:from],dest=cells[reverse?63-to:to],man=dest?.querySelector('.man');
  if(!source||!man)continue;
  let a=source.getBoundingClientRect(),b=dest.getBoundingClientRect();
  dest.classList.add('arrived','in-motion');
  let animation=man.animate([
   {transform:'translate('+(a.left-b.left)+'px,'+(a.top-b.top)+'px) scale(.96)'},
   {transform:'translate(0,0) scale(1.03)',offset:.82},
   {transform:'translate(0,0) scale(1)'}
  ],{duration:m.castle?340:230,easing:'cubic-bezier(.22,.8,.25,1)'});
  animation.onfinish=()=>dest.classList.remove('in-motion');
  animation.oncancel=()=>dest.classList.remove('in-motion')
 }
}
window.addEventListener('appearancechange',()=>{if(positions.length){shownPly=ply;renderReview()}});
function drawGraph(){
 let canvas=$('graph'),ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 ctx.clearRect(0,0,w,h);ctx.strokeStyle='#45576b';ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke();
 if(!ratings.length)return;
 let points=ratings.map((r,i)=>{
  let p=r.expected??winChance(r.score)/100;if(positions[i].turn==='b')p=1-p;
  return [w*(i+1)/Math.max(1,notations.length),h*(1-p)]
 });
 ctx.beginPath();ctx.moveTo(0,h/2);for(let [x,y] of points)ctx.lineTo(x,y);
 ctx.lineTo(points[points.length-1][0],h/2);ctx.closePath();ctx.fillStyle='#82cbb66b';ctx.fill();
 ctx.beginPath();ctx.moveTo(0,h/2);for(let [x,y] of points)ctx.lineTo(x,y);
 ctx.strokeStyle='#9be4cb';ctx.lineWidth=3;ctx.stroke();
 let x=w*ply/Math.max(1,notations.length);ctx.strokeStyle='#efc86f';ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()
}
$('graph').onclick=e=>{let rect=e.currentTarget.getBoundingClientRect();ply=Math.max(0,Math.min(notations.length,Math.round((e.clientX-rect.left)/rect.width*notations.length)));renderReview()};
async function reviewPosition(engine,i,ms,checkAlternatives){
 let s=positions[i],m=notations[i].move,fen=toFen(s),playedMove=uciMove(s,m);
 let best=await engine.analyze(fen,ms);
 if(best.score===null||!best.move||best.move==='(none)')throw Error('No engine evaluation returned');
 let played=best.move===playedMove?best:await engine.analyze(fen,ms,playedMove);
 if(played.score===null)throw Error('No evaluation for played move');
 let alternative=null,alternativeExpected=null;
 if(checkAlternatives){
  if(best.move!==playedMove){alternative=best.score;alternativeExpected=best.expected}
  else{
   let others=all(s).map(x=>uciMove(s,x)).filter(x=>x!==best.move);
   if(others.length){let second=await engine.analyze(fen,ms,others.join(' '));alternative=second.score;alternativeExpected=second.expected}
  }
 }
 return {s,m,best,played,alternative,alternativeExpected}
}
function saveReview(i,r){
 let elo=Number(reviewHeaders[positions[i].turn==='w'?'WhiteElo':'BlackElo'])||1500;
 let calibrated=p=>{
  if(p==null)return null;
  let bounded=Math.max(.0001,Math.min(.9999,p)),scale=.7+Math.max(0,Math.min(3000,elo))/5000;
  return 1/(1+Math.exp(-Math.log(bounded/(1-bounded))*scale))
 };
 let expected=r.best.expected!=null&&r.played.expected!=null?{
  best:calibrated(r.best.expected),played:calibrated(r.played.expected),alternative:calibrated(r.alternativeExpected)
 }:null;
 ratings[i]=classifyStockfish(r.s,r.m,r.best.score,r.played.score,r.best.move,r.alternative,ratings[i-1],expected);
 Object.assign(ratings[i],{pv:r.best.pv,playedPv:r.played.pv,depth:r.best.depth});
 applyBookLabel(i)
}
function updateAccuracy(){
 let totals=['w','b'].map(c=>gameAccuracy(c));
 $('summary').textContent='Estimated accuracy · White '+totals[0]+' · Black '+totals[1]
}
function gameAccuracy(side){
 let white=[ratings[0]?.before??.5];
 if(positions[0]?.turn==='b')white[0]=1-white[0];
 for(let i=0;i<ratings.length;i++){
  let r=ratings[i];if(!r)break;
  white.push(positions[i].turn==='w'?r.expected:1-r.expected)
 }
 let samples=[];
 for(let i=0;i<ratings.length;i++){
  let r=ratings[i];if(!r||positions[i].turn!==side||r.label==='Forced')continue;
  let window=white.slice(Math.max(0,i-2),Math.min(white.length,i+4));
  let mean=window.reduce((a,b)=>a+b,0)/Math.max(1,window.length);
  let weight=Math.max(.01,Math.sqrt(window.reduce((a,b)=>a+(b-mean)**2,0)/Math.max(1,window.length)));
  samples.push({accuracy:r.accuracy,weight})
 }
 if(!samples.length)return '—';
 let weighted=samples.reduce((n,x)=>n+x.accuracy*x.weight,0)/samples.reduce((n,x)=>n+x.weight,0);
 let harmonic=samples.some(x=>x.accuracy===0)?0:samples.length/samples.reduce((n,x)=>n+1/x.accuracy,0);
 return Math.round((weighted+harmonic)/2)+'%'
}
$('analyze').onclick=async()=>{
 let id=++generation,engine=null,ms=Number($('effort').value);
 $('analyze').disabled=true;$('stop').hidden=false;ratings=[];$('summary').textContent='';$('progress').textContent='Starting Stockfish…';
 try{
  engine=new StockfishClient($('engineFlavor').value);client=engine;$('engineFlavor').disabled=true;await engine.init();
  for(let pass=0;pass<2;pass++){
   for(let start=0;start<notations.length;start+=5){
    let end=Math.min(start+5,notations.length);
    for(let i=start;i<end;i++){
     if(id!==generation)return;
     $('progress').textContent=(pass?'Refining analysis · ':'Analyzing · ')+(i+1)+' / '+notations.length;
     let r=await reviewPosition(engine,i,pass?ms:Math.min(100,ms),!!pass);
     if(id!==generation)return;
     saveReview(i,r)
    }
    updateAccuracy();renderReview();
   }
  }
  $('progress').textContent='Stockfish analysis complete.';saveReviewCache();renderReview()
 }catch(e){if(id===generation)$('progress').textContent='Analysis stopped: '+e.message}
 finally{if(engine)engine.close();if(client===engine)client=null;if(id===generation){$('analyze').disabled=false;$('stop').hidden=true;$('engineFlavor').disabled=false}}
};
$('stop').onclick=()=>{generation++;if(client){client.close();client=null}$('analyze').disabled=false;$('stop').hidden=true;$('engineFlavor').disabled=false;$('progress').textContent='Analysis stopped. Partial results are available.';renderReview()};
$('first').onclick=()=>{ply=0;renderReview()};$('last').onclick=()=>{ply=notations.length;renderReview()};
$('prev').onclick=()=>{ply=Math.max(0,ply-1);renderReview()};$('next').onclick=()=>{ply=Math.min(notations.length,ply+1);renderReview()};
$('slider').oninput=e=>{ply=Number(e.target.value);renderReview()};$('flip').onclick=()=>{flipped=!flipped;renderReview()};
$('load').onclick=()=>loadGame(splitGames($('pgn').value)[0]||'');
$('file').onchange=async e=>{let f=e.target.files[0];if(f){let text=await f.text();$('pgn').value=text;loadGame(splitGames(text)[0]||'')}};
async function request(url){let r=await fetch(url);if(!r.ok)throw Error(r.status===429?'Rate limited. Try again later.':'Request failed ('+r.status+')');return r}
function addGame(label,pgn){let b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>loadGame(pgn);$('games').append(b)}
$('lookup').onsubmit=async e=>{
 e.preventDefault();let name=$('username').value.trim().toLowerCase(),source=$('source').value;
 if(!/^[a-z0-9_-]{2,40}$/.test(name)){message('Enter a valid username.');return}
 let button=e.submitter;button.disabled=true;$('games').replaceChildren();message('Fetching public games…');
 try{
 if(source==='chess'){
 let archives=await (await request('https://api.chess.com/pub/player/'+encodeURIComponent(name)+'/games/archives')).json(),games=[];
 for(let url of archives.archives.slice(-3).reverse()){let data=await (await request(url)).json();games.push(...data.games.filter(g=>g.pgn&&g.rules==='chess').reverse());if(games.length>=30)break}
 for(let g of games.slice(0,30))addGame(g.white.username+' vs '+g.black.username+' · '+new Date(g.end_time*1000).toLocaleDateString(),g.pgn);
 }else{
 let r=await request('https://lichess.org/api/games/user/'+encodeURIComponent(name)+'?max=30&perfType=bullet,blitz,rapid,classical&ongoing=false&clocks=false&evals=false');
 for(let g of splitGames(await r.text())){let w=g.match(/\[White "([^"]+)"/)?.[1]||'White',b=g.match(/\[Black "([^"]+)"/)?.[1]||'Black';addGame(w+' vs '+b,g)}
 }
 message($('games').children.length?'Select a game to review.':'No recent standard games found.')
 }catch(err){message(err.message+' You can also paste a PGN.')}finally{button.disabled=false}
};

let freeMode=false,freeSelected=-1,editState=initial(),editTool='wp';
function copyPosition(s){return {...s,b:s.b.slice()}}
function validPosition(s){
 if(!['w','b'].includes(s.turn)||s.b.length!==64)throw Error('Invalid position.');
 for(let c of ['w','b']){
  if(s.b.filter(p=>p===c+'k').length!==1)throw Error('Place exactly one king of each color.');
  if(s.b.filter(p=>color(p)===c).length>16||s.b.filter(p=>p===c+'p').length>8)throw Error('Too many pieces for one side.');
 }
 if(s.b.some((p,i)=>type(p)==='p'&&(i<8||i>=56)))throw Error('Pawns cannot be on the first or eighth rank.');
 if(checked(s.b,other(s.turn)))throw Error('The side not to move cannot be in check.');
 return s
}
function cleanRights(s){
 let r='';for(let [ch,k,rook,c] of [['K',60,63,'w'],['Q',60,56,'w'],['k',4,7,'b'],['q',4,0,'b']])
  if(s.rights.includes(ch)&&s.b[k]===c+'k'&&s.b[rook]===c+'r')r+=ch;
 s.rights=r
}
function editorSync(){
 cleanRights(editState);
 $('editorTurn').value=editState.turn;
 for(let el of $('editorRights').querySelectorAll('input'))el.checked=editState.rights.includes(el.value);
 $('editorFen').value=toFen(editState);
 let board=$('editorBoard');board.replaceChildren();
 for(let i=0;i<64;i++){
  let cell=document.createElement('button');cell.type='button';cell.className='editor-square '+(((i>>3)+i%8)%2?'dark':'light');
  cell.setAttribute('aria-label',square(i));if(editState.b[i])cell.append(makePiece(color(editState.b[i]),type(editState.b[i])));
  cell.onclick=()=>{editState.b[i]=editTool==='erase'?null:editTool;editState.ep=-1;editState.half=0;editorSync()};
  board.append(cell)
 }
 let palette=$('editorPalette');palette.replaceChildren();
 for(let tool of ['wk','wq','wr','wb','wn','wp','bk','bq','br','bb','bn','bp','erase']){
  let btn=document.createElement('button');btn.type='button';btn.className='editor-tool'+(tool===editTool?' active':'');
  btn.setAttribute('aria-label',tool==='erase'?'Erase':(color(tool)==='w'?'White ':'Black ')+({k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'}[type(tool)]));
  if(tool==='erase')btn.textContent='✕';else btn.append(makePiece(color(tool),type(tool)));
  btn.onclick=()=>{editTool=tool;editorSync()};palette.append(btn)
 }
}
function editorSet(s){editState=copyPosition(s);$('editorMessage').textContent='';editorSync()}
$('editorOpen').onclick=()=>{editorSet(positions[ply]||initial());$('editorDialog').showModal()};
$('editorClose').onclick=()=>$('editorDialog').close();
$('editorStart').onclick=()=>editorSet(initial());
$('editorClear').onclick=()=>editorSet({b:Array(64).fill(null),turn:'w',rights:'',ep:-1,half:0});
$('editorCurrent').onclick=()=>editorSet(positions[ply]||initial());
$('editorTurn').onchange=e=>{editState.turn=e.target.value;editState.ep=-1;editorSync()};
for(let el of $('editorRights').querySelectorAll('input'))el.onchange=()=>{
 let rights=[...$('editorRights').querySelectorAll('input:checked')].map(x=>x.value).join('');
 editState.rights=rights;editorSync()
};
function readEditorFen(){
 let fen=$('editorFen').value.trim(),parts=fen.split(/\s+/);
 if(parts.length<4||!/^([prnbqkPRNBQK1-8]+\/){7}[prnbqkPRNBQK1-8]+$/.test(parts[0])||
 !['w','b'].includes(parts[1])||!/^(-|K?Q?k?q?)$/.test(parts[2])||!/^(-|[a-h][36])$/.test(parts[3]))throw Error('Enter a valid FEN.');
 for(let row of parts[0].split('/'))if([...row].reduce((n,ch)=>n+(Number(ch)||1),0)!==8)throw Error('Each FEN rank must contain eight squares.');
 return fenState(fen)
}
$('editorLoadFen').onclick=()=>{try{editorSet(readEditorFen())}catch(e){$('editorMessage').textContent=e.message}};
$('editorPlay').onclick=()=>{
 try{
  let s=validPosition(readEditorFen());cleanRights(s);
  generation++;if(client){client.close();client=null}
  freeMode=true;freeSelected=-1;reviewHeaders={White:'White',Black:'Black',Result:'*'};positions=[s];notations=[];ratings=[];ply=0;shownPly=-1;
  $('workspace').hidden=false;$('freeHint').hidden=false;$('players').textContent='Free board';
  $('slider').max=0;$('analyze').disabled=true;$('engineFlavor').disabled=false;$('stop').hidden=true;$('summary').textContent='';
  $('progress').textContent='Play moves to analyze this position.';$('editorDialog').close();renderReview()
 }catch(e){$('editorMessage').textContent=e.message}
};
function moveSan(s,m,prom='q'){
 let p=s.b[m.i],t=type(p),capture=!!s.b[m.j]||m.ep,notation='';
 if(m.castle)notation=m.castle==='K'?'O-O':'O-O-O';
 else{
  if(t!=='p'){
   notation=t.toUpperCase();
   let rivals=all(s).filter(x=>x.i!==m.i&&x.j===m.j&&type(s.b[x.i])===t);
   if(rivals.length)notation+=rivals.every(x=>x.i%8!==m.i%8)?'abcdefgh'[m.i%8]:
    rivals.every(x=>(x.i>>3)!==(m.i>>3))?String(8-(m.i>>3)):'abcdefgh'[m.i%8]+String(8-(m.i>>3))
  }else if(capture)notation='abcdefgh'[m.i%8];
  if(capture)notation+='x';notation+=square(m.j);
  if(t==='p'&&(m.j<8||m.j>=56))notation+='='+prom.toUpperCase()
 }
 let after=apply(s,m,prom);
 if(checked(after.b,after.turn))notation+=all(after).length?'+':'#';
 return notation
}
async function freeClick(i){
 if(!freeMode)return;
 let s=positions[ply],m=freeSelected>=0?legal(s,freeSelected).find(x=>x.j===i):null;
 if(m){
  let prom='q';
  if(type(s.b[m.i])==='p'&&(m.j<8||m.j>=56)){
   let dlg=$('promoteDialog');dlg.returnValue='cancel';dlg.showModal();
   prom=await new Promise(resolve=>dlg.addEventListener('close',()=>resolve(dlg.returnValue),{once:true}));
   if(prom==='cancel'||!['q','r','b','n'].includes(prom))return
  }
  generation++;if(client){client.close();client=null}
  let san=moveSan(s,m,prom);positions=positions.slice(0,ply+1);notations=notations.slice(0,ply);
  positions.push(apply(s,m,prom));notations.push({san,move:{...m,prom}});ply++;
  ratings=[];freeSelected=-1;$('slider').max=notations.length;$('analyze').disabled=false;$('engineFlavor').disabled=false;$('stop').hidden=true;
  $('summary').textContent='';$('progress').textContent='Ready to analyze.';renderReview();return
 }
 freeSelected=color(s.b[i])===s.turn?i:-1;renderReview()
}

