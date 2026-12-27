const palettes={sage:['#f1e2b9','#398b7d'],wood:['#f5dba9','#a96b43'],blue:['#dceefe','#477fb1'],slate:['#e1ddec','#6d648e']};
const defaults={theme:'night',palette:'sage',light:palettes.sage[0],dark:palettes.sage[1],pieces:'classic',motion:'on',coordinates:'on'};
let appearance={...defaults};
try{let saved=JSON.parse(localStorage.getItem('chessAppearance')||'null');if(saved)appearance={...defaults,...saved}}catch{}
const previousPalettes={sage:['#eadcbd','#71917e'],wood:['#f0d9b5','#b58863'],blue:['#dce8f2','#6386a8'],slate:['#d8dce3','#747d8e']};
if(previousPalettes[appearance.palette]?.join(',')===[appearance.light,appearance.dark].join(',')){
 [appearance.light,appearance.dark]=palettes[appearance.palette]
}
const shapes={
 p:'<circle cx="32" cy="16" r="8"/><path d="M25 25 Q27 36 20 44 L17 49 H47 L44 44 Q37 36 39 25 Z"/>',
 r:'<path d="M15 9 H23 V16 H28 V9 H36 V16 H41 V9 H49 V24 L43 29 L45 45 H19 L21 29 L15 24 Z"/>',
 n:'<path d="M17 46 Q19 36 27 29 L20 30 L13 24 L20 16 L23 8 L30 13 Q45 9 47 26 L44 45 Z"/><path class="detail" d="M25 19 l3 -1 M20 25 l7 -2 M35 16 Q42 23 37 35"/>',
 b:'<path d="M32 7 Q19 17 21 25 Q22 31 27 33 L23 41 L18 46 H46 L41 41 L37 33 Q43 29 43 23 Q42 16 32 7 Z"/><path class="detail" d="M34 13 l-7 13 M24 35 h16"/>',
 q:'<path d="M14 18 L23 25 L25 14 L32 24 L39 14 L41 25 L50 18 L43 42 H21 Z"/><circle cx="13" cy="16" r="3"/><circle cx="25" cy="12" r="3"/><circle cx="39" cy="12" r="3"/><circle cx="51" cy="16" r="3"/>',
 k:'<path d="M29 5 H35 V10 H40 V15 H35 V20 H29 V15 H24 V10 H29 Z"/><path d="M32 23 Q23 14 18 24 Q15 31 24 39 L21 45 H43 L40 39 Q49 31 46 24 Q41 14 32 23 Z"/>'
};
const angular={
 p:'<circle cx="32" cy="16" r="8"/><path d="M25 26 H39 L37 35 L45 46 H19 L27 35 Z"/>',
 r:'<path d="M15 10 H23 V17 H28 V10 H36 V17 H41 V10 H49 V25 L42 30 L45 46 H19 L22 30 L15 25 Z"/>',
 n:'<path d="M16 46 L21 35 L29 27 L19 30 L13 23 L21 15 L24 7 L32 13 L43 15 L48 27 L43 46 Z"/><path class="detail" d="M24 19 h5 M35 17 l5 11 -5 10"/>',
 b:'<path d="M32 7 L43 21 L40 29 L36 33 L44 46 H20 L28 33 L24 29 L21 21 Z"/><path class="detail" d="M35 13 l-8 13"/>',
 q:'<path d="M13 17 L23 25 L25 12 L32 24 L39 12 L41 25 L51 17 L42 44 H22 Z"/><circle cx="13" cy="15" r="3"/><circle cx="25" cy="10" r="3"/><circle cx="39" cy="10" r="3"/><circle cx="51" cy="15" r="3"/>',
 k:'<path d="M29 5 H35 V10 H40 V15 H35 V20 H29 V15 H24 V10 H29 Z M32 23 L23 19 L17 26 L23 39 L21 45 H43 L41 39 L47 26 L41 19 Z"/>'
};
function makePiece(c,t){
 let el=document.createElement('span');el.className='man '+(c==='w'?'wp':'bp');
 if(appearance.pieces==='symbols'){el.classList.add('unicode');el.textContent=symbols[c][t];return el}
 let svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 64 64');svg.setAttribute('aria-hidden','true');
 svg.setAttribute('class','piece-svg '+appearance.pieces);
 svg.innerHTML=(appearance.pieces==='carved'?angular:shapes)[t]+'<path d="M18 45 H46 L49 50 H15 Z M14 51 H50 L52 56 H12 Z"/>';
 el.append(svg);return el
}
const byId=id=>document.getElementById(id);
function applyAppearance(){
 let root=document.documentElement;
 root.dataset.theme=appearance.theme;root.dataset.motion=appearance.motion;root.dataset.coordinates=appearance.coordinates;
 root.style.setProperty('--square-light',appearance.light);root.style.setProperty('--square-dark',appearance.dark);
 for(let [id,key] of [['appTheme','theme'],['boardTheme','palette'],['lightColor','light'],['darkColor','dark'],['pieceStyle','pieces'],['motion','motion'],['coordinates','coordinates']])byId(id).value=appearance[key];
 let preview=byId('appearancePreview');preview.replaceChildren();
 for(let [i,t] of ['k','q','r','b','p','n','r','k'].entries()){
  let tile=document.createElement('div');tile.className=(i%2?'dark':'light');
  tile.append(makePiece(i<4?'w':'b',t));preview.append(tile)
 }
 try{localStorage.setItem('chessAppearance',JSON.stringify(appearance))}catch{}
 window.dispatchEvent(new Event('appearancechange'))
}
byId('settingsOpen').onclick=()=>byId('settingsDialog').showModal();
byId('settingsClose').onclick=()=>byId('settingsDialog').close();
for(let [id,key] of [['appTheme','theme'],['pieceStyle','pieces'],['motion','motion'],['coordinates','coordinates']]){
 byId(id).onchange=e=>{appearance[key]=e.target.value;applyAppearance()}
}
byId('boardTheme').onchange=e=>{appearance.palette=e.target.value;let p=palettes[appearance.palette];if(p){[appearance.light,appearance.dark]=p}applyAppearance()};
for(let [id,key] of [['lightColor','light'],['darkColor','dark']]){
 byId(id).oninput=e=>{appearance[key]=e.target.value;appearance.palette='custom';applyAppearance()}
}
byId('settingsReset').onclick=()=>{appearance={...defaults};applyAppearance()};
applyAppearance();
