class StockfishClient {
 constructor(flavor='lite'){
  this.flavor=flavor==='full'?'full':'lite';
  this.worker=new Worker(this.flavor==='full'?'stockfish-19-single.js':'stockfish-19-lite-single.js');
  this.waiter=null;
  this.worker.onmessage=e=>{for(let line of String(e.data).split(/\r?\n/))this.receive(line)};
  this.worker.onerror=e=>this.fail(Error(e.message||(this.flavor==='full'?'Full engine files are missing or could not be loaded. Install the optional engine pack.':'Stockfish failed to load. Open the app using the local server.')));
 }
 receive(line){
  let w=this.waiter;if(!w)return;
  if(line.startsWith('info ')&&w.kind==='search'){
   let score=line.match(/\bscore (cp|mate) (-?\d+)/),depth=line.match(/\bdepth (\d+)/);
   if(score&&depth&&!/\b(lowerbound|upperbound)\b/.test(line)&&Number(depth[1])>=w.depth){
    w.depth=Number(depth[1]);w.score=score[1]==='cp'?Number(score[2]):(Number(score[2])>0?1:-1)*(100000-Math.abs(Number(score[2])));
    let pv=line.match(/\bpv ((?:[a-h][1-8][a-h][1-8][qrbn]? ?)+)/);if(pv)w.pv=pv[1].trim().split(/\s+/).slice(0,16);
    let wdl=line.match(/\bwdl (\d+) (\d+) (\d+)/);w.expected=wdl?(Number(wdl[1])+Number(wdl[2])/2)/1000:null;
   }
  }
  if((w.kind==='search'&&line.startsWith('bestmove '))||(w.kind!=='search'&&line.trim()===w.kind)){
   clearTimeout(w.timer);this.waiter=null;
   let move=line.split(/\s+/)[1];
   w.resolve(w.kind==='search'?{move,score:w.score,expected:w.expected,depth:w.depth,pv:w.pv?.[0]===move?w.pv:[move]}:true);
  }
 }
 fail(err){if(this.waiter){clearTimeout(this.waiter.timer);this.waiter.reject(err);this.waiter=null}}
 command(cmd,kind){
  return new Promise((resolve,reject)=>{
   if(this.waiter){reject(Error('Engine is busy'));return}
   let timer=setTimeout(()=>this.fail(Error('Stockfish timed out')),60000);
   this.waiter={kind,resolve,reject,timer,depth:0,score:null,pv:[]};this.worker.postMessage(cmd)
  })
 }
 async init(){await this.command('uci','uciok');this.worker.postMessage('setoption name Hash value 32');this.worker.postMessage('setoption name UCI_ShowWDL value true');await this.command('isready','readyok')}
 async analyze(fen,ms,move){
  this.worker.postMessage('position fen '+fen);
  return this.command('go movetime '+ms+(move?' searchmoves '+move:''),'search')
 }
 close(){this.worker.terminate();this.fail(Error('Analysis cancelled'))}
}
function toFen(s){
 let rows=[];
 for(let r=0;r<8;r++){let row='',empty=0;for(let f=0;f<8;f++){
  let p=s.b[r*8+f];if(!p){empty++;continue}
  if(empty){row+=empty;empty=0}row+=p[0]==='w'?p[1].toUpperCase():p[1]
 }if(empty)row+=empty;rows.push(row)}
 let ep=s.ep<0?'-':'abcdefgh'[s.ep%8]+(8-(s.ep>>3));
 return rows.join('/')+' '+s.turn+' '+(s.rights||'-')+' '+ep+' '+s.half+' '+(s.full||1)
}
function uciMove(s,m){return 'abcdefgh'[m.i%8]+(8-(m.i>>3))+'abcdefgh'[m.j%8]+(8-(m.j>>3))+(type(s.b[m.i])==='p'&&(m.j<8||m.j>=56)?m.prom||'q':'')}
function winChance(cp){return 100/(1+Math.exp(-0.00368208*Math.max(-3000,Math.min(3000,cp))))}
function estimatedAccuracy(best,played,expected){
 let drop=expected?100*Math.max(0,expected.best-expected.played):Math.max(0,winChance(best)-winChance(played));
 return Math.max(0,Math.min(100,Math.round(103.1668*Math.exp(-0.04354*drop)-3.1669)))
}
function exchangeGain(s,target,depth=0){
 if(depth>=7||!s.b[target])return 0;
 let best=0,v=values[type(s.b[target])];
 for(let i=0;i<64;i++){
  if(color(s.b[i])!==s.turn)continue;
  for(let m of legal(s,i)){
   if(m.j!==target)continue;
   let promotion=type(s.b[i])==='p'&&(target<8||target>=56)?values.q-values.p:0;
   best=Math.max(best,v+promotion-exchangeGain(apply(s,m),target,depth+1))
  }
 }
 return best
}
function sacrificeInfo(s,m){
 let after=apply(s,m,m.prom||'q'),taken=values[type(s.b[m.j])]||(m.ep?100:0);
 for(let i=0;i<64;i++){
  let p=after.b[i],value=values[type(p)];
  if(color(p)!==s.turn||value<300||!attacked(after.b,i,other(s.turn)))continue;
  let gain=exchangeGain(after,i);
  if(gain<=taken+50)continue;
  if(i!==m.j){
   let prior={...s,turn:other(s.turn),ep:-1};
   if(attacked(s.b,i,other(s.turn))&&exchangeGain(prior,i)>=gain)continue
  }
  return {square:square(i),piece:type(p),gain}
 }
 return null
}
function isSacrifice(s,m){return !!sacrificeInfo(s,m)}
function tacticalKind(s,m){
 let after=apply(s,m,m.prom||'q'),p=s.b[m.i],t=type(p);
 let retreat=t!=='p'&&(s.turn==='w'?(m.j>>3)>(m.i>>3):(m.j>>3)<(m.i>>3));
 let capture=!!s.b[m.j]||m.ep,check=checked(after.b,other(s.turn));
 let threats=pseudo({...after,turn:s.turn},m.j).filter(x=>values[type(after.b[x.j])]>=300);
 if(retreat||(capture&&(values[type(s.b[m.j])]||0)>=values[t]))return '';
 return check?'check':threats.length>=2?'fork':isSacrifice(s,m)?'sacrifice':''
}
function classifyStockfish(s,m,best,played,bestMove,alternative,previous,expected){
 let loss=Math.max(0,Math.round(best-played)),after=apply(s,m,m.prom||'q');
 let before=expected?.best??winChance(best)/100,now=expected?.played??winChance(played)/100,drop=Math.max(0,before-now);
 let legalMoves=all(s),isBest=uciMove(s,m)===bestMove;
 let sacrifice=isSacrifice(s,m);
 let withoutSacrifice=alternative===null?null:expected?.alternative??winChance(alternative)/100;
 let threat=tacticalKind(s,m),bestCandidate=null;
 let from='abcdefgh'.indexOf(bestMove[0]),rank=Number(bestMove[1]);
 if(from>=0&&rank>=1&&rank<=8)bestCandidate=legal(s,(8-rank)*8+from).find(x=>uciMove(s,x)===bestMove);
 let sameThreat=bestCandidate&&tacticalKind(s,bestCandidate)===threat;
 let label=legalMoves.length===1?'Forced':
  sacrifice&&drop<=.02&&now>=.38&&withoutSacrifice!==null&&withoutSacrifice<.82?'Brilliant':
  isBest&&withoutSacrifice!==null&&(
   (before-withoutSacrifice>=.08&&(before<.96||withoutSacrifice<.78))||
   (previous?.before!=null&&previous.drop>=.10&&before>=.45&&before-(1-previous.before)>=.20&&before-withoutSacrifice>=.04)
  )?'Great':
  previous&&previous.drop>=.10&&before>=.80&&now<.65?'Miss':
  threat&&!sameThreat&&!isBest&&drop<=.10&&drop>=.02?'Tricky':
  isBest?'Best':drop<.02?'Excellent':drop<.05?'Good':drop<.10?'Inaccuracy':drop<.20?'Mistake':'Blunder';
 let mateInfo=v=>Math.abs(v)>=99000?{winning:v>0,moves:100000-Math.abs(v)}:null;
 return {label,loss,drop,best:bestMove,accuracy:estimatedAccuracy(best,played,expected?.best!=null&&expected?.played!=null?expected:null),
  score:played,expected:now,before,bestMate:mateInfo(best),playedMate:mateInfo(played)}
}
function lossDescription(r){
 if(r.playedMate&&!r.playedMate.winning)return 'Allows forced mate'+(r.playedMate.moves?' in '+r.playedMate.moves:'')+'.';
 if(r.bestMate?.winning&&!r.playedMate)return 'Misses a forced mate in '+r.bestMate.moves+'.';
 if(r.playedMate?.winning)return 'Forced mate in '+r.playedMate.moves+'.';
 if(r.bestMate&&!r.bestMate.winning)return 'The engine sees a forced mate against this side.';
 return r.loss+' centipawns lost.'
}
