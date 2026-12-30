const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const send=(res,file,type)=>fs.readFile(file,(e,d)=>{if(e){res.writeHead(404);return res.end('not found')}res.writeHead(200,{'content-type':type});res.end(d)});
const server=http.createServer((req,res)=>{const url=req.url.split('?')[0];
if(url==='/')return send(res,['public/game.html','game.html'].map(f=>path.join(__dirname,f)).find(f=>fs.existsSync(f))||'','text/html; charset=utf-8');
if(url==='/node_modules/three/build/three.min.js')return send(res,require.resolve('three/build/three.min.js'),'text/javascript');
if(url==='/health'){res.end('ok');return}res.writeHead(404);res.end()});
const wss=new WebSocketServer({server,path:'/ws',maxPayload:64*1024});
const rooms=new Map();const tell=(s,m)=>{if(s&&s.readyState===1)s.send(JSON.stringify(m))};
wss.on('connection',ws=>{let room=null,id=null;ws.alive=true;ws.on('pong',()=>ws.alive=true);ws.on('error',()=>{});
ws.on('message',raw=>{let m;try{m=JSON.parse(raw.toString())}catch(e){return}
if(!m||typeof m!=='object')return;
if(!room){if(m.k!=='_enter'||!/^[A-Z0-9]{5}$/.test(m.room)||!['h','g'].includes(m.role))return;
let r=rooms.get(m.room);if(!r){if(m.role==='g')return tell(ws,{k:'_no'});if(rooms.size>=200)return ws.close();rooms.set(m.room,r=new Map())}
const free=m.role==='h'?(r.has(0)?null:0):[1,2,3,4,5,6,7].find(n=>!r.has(n));if(free==null)return tell(ws,{k:'_busy'});
room=m.room;id=free;tell(ws,{k:'_ok',id});for(const[n,s]of r){tell(s,{k:'_peer',id});tell(ws,{k:'_peer',id:n})}r.set(id,ws);return}
m.id=id;const text=JSON.stringify(m);for(const[n,s]of rooms.get(room))if(n!==id&&s.readyState===1&&s.bufferedAmount<200000)s.send(text)});
ws.on('close',()=>{if(!room)return;const r=rooms.get(room);r.delete(id);for(const s of r.values())tell(s,{k:'_left',id});if(!r.size)rooms.delete(room)})});
setInterval(()=>{for(const ws of wss.clients){if(!ws.alive){ws.terminate();continue}ws.alive=false;ws.ping()}},20000);
server.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('Kubik server on',server.address().port));
