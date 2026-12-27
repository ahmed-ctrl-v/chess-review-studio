const symbols={w:{k:'♔',q:'♕',r:'♖',b:'♗',n:'♘',p:'♙'},b:{k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'}};
const other=c=>c==='w'?'b':'w', color=p=>p?p[0]:null, type=p=>p?p[1]:null;
const initial=()=>({b:['br','bn','bb','bq','bk','bb','bn','br',...Array(8).fill('bp'),...Array(32).fill(null),...Array(8).fill('wp'),'wr','wn','wb','wq','wk','wb','wn','wr'],turn:'w',rights:'KQkq',ep:-1,half:0});
const inside=(r,c)=>r>=0&&r<8&&c>=0&&c<8;
const square=i=>'abcdefgh'[i%8]+(8-Math.floor(i/8));
const orth=[[1,0],[-1,0],[0,1],[0,-1]],diag=[[1,1],[1,-1],[-1,1],[-1,-1]],king=[...orth,...diag],knight=[[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[1,-2],[-1,2],[-1,-2]];
function attacked(b,i,by){
 let r=i>>3,c=i%8,pr=r+(by==='w'?1:-1);
 for(let dc of [-1,1])if(inside(pr,c+dc)&&b[pr*8+c+dc]===by+'p')return true;
 for(let [dr,dc] of knight)if(inside(r+dr,c+dc)&&b[(r+dr)*8+c+dc]===by+'n')return true;
 for(let [dr,dc] of king){let y=r+dr,x=c+dc,d=1;while(inside(y,x)){let p=b[y*8+x];if(p){if(color(p)===by&&(type(p)==='q'||type(p)===(dr&&dc?'b':'r')||d===1&&type(p)==='k'))return true;break}y+=dr;x+=dc;d++}}
 return false
}
function checked(b,c){let i=b.indexOf(c+'k');return i<0||attacked(b,i,other(c))}
function pseudo(s,i){
 let b=s.b,p=b[i],c=color(p),t=type(p),r=i>>3,f=i%8,out=[];
 function add(j,extra={}){if(color(b[j])!==c&&type(b[j])!=='k')out.push({i,j,...extra})}
 if(t==='p'){
 let d=c==='w'?-1:1,y=r+d;
 if(inside(y,f)&&!b[y*8+f]){add(y*8+f);if(r===(c==='w'?6:1)&&!b[(r+2*d)*8+f])add((r+2*d)*8+f)}
 for(let x of [f-1,f+1])if(inside(y,x)){let j=y*8+x;if(color(b[j])===other(c))add(j);else if(j===s.ep&&b[r*8+x]===other(c)+'p')add(j,{ep:true})}
 }else{
 let dirs=t==='n'?knight:t==='b'?diag:t==='r'?orth:king;
 for(let [dr,dc] of dirs){let y=r+dr,x=f+dc;while(inside(y,x)){let j=y*8+x;add(j);if(b[j]||t==='n'||t==='k')break;y+=dr;x+=dc}}
 if(t==='k'&&i===(c==='w'?60:4)&&!checked(b,c)){
 let base=c==='w'?56:0;
 for(let [right,rook,empty,pass,dest] of [[c==='w'?'K':'k',7,[5,6],5,6],[c==='w'?'Q':'q',0,[1,2,3],3,2]]){
 if(s.rights.includes(right)&&b[base+rook]===c+'r'&&empty.every(k=>!b[base+k])&&!attacked(b,base+pass,other(c))&&!attacked(b,base+dest,other(c)))add(base+dest,{castle:rook===7?'K':'Q'})
 }
 }
 }
 return out
}
function apply(s,m,prom='q'){
 let b=s.b.slice(),p=b[m.i],c=color(p),rights=s.rights,cap=b[m.j];
 b[m.i]=null;b[m.j]=p;
 if(m.ep)b[m.j+(c==='w'?8:-8)]=null;
 if(m.castle){let base=c==='w'?56:0,rf=base+(m.castle==='K'?7:0),rt=base+(m.castle==='K'?5:3);b[rt]=b[rf];b[rf]=null}
 if(type(p)==='p'&&(m.j<8||m.j>=56))b[m.j]=c+prom;
 if(type(p)==='k')rights=rights.replace(c==='w'?/[KQ]/g:/[kq]/g,'');
 for(let [i,ch] of [[0,'q'],[7,'k'],[56,'Q'],[63,'K']])if(m.i===i||m.j===i)rights=rights.replace(ch,'');
 return {b,turn:other(c),rights,ep:type(p)==='p'&&Math.abs(m.j-m.i)===16?(m.i+m.j)/2:-1,half:type(p)==='p'||cap||m.ep?0:s.half+1,full:(s.full||1)+(c==='b'?1:0)}
}
function legal(s,i){return color(s.b[i])===s.turn?pseudo(s,i).filter(m=>!checked(apply(s,m).b,s.turn)):[]}
function all(s){return s.b.flatMap((p,i)=>color(p)===s.turn?legal(s,i):[])}
const values={p:100,n:320,b:330,r:500,q:900,k:0};
