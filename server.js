const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png','.wasm':'application/wasm','.txt':'text/plain; charset=utf-8'};
const files=new Set(['index.html','style.css','engine.js','app.js','appearance.js','enhancements.js','openings.json','stockfish-client.js','stockfish-19-lite-single.js','stockfish-19-lite-single.wasm','stockfish-19-single.js','stockfish-19-single.wasm','Copying.txt','README.txt','OPENINGS-LICENSE.txt','sw.js','manifest.webmanifest','icon-192.png','icon-512.png']);
http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(!files.has(name)){res.writeHead(404);res.end();return}
 fs.stat(path.join(__dirname,name),(err,stat)=>{
  if(err){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':types[path.extname(name)]||'application/octet-stream','Content-Length':stat.size});
  if(req.method==='HEAD'){res.end();return}
  fs.createReadStream(path.join(__dirname,name)).pipe(res)
 })
}).listen(8787,'127.0.0.1',()=>console.log('Open http://127.0.0.1:8787'))
