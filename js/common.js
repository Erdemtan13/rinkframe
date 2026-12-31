// Approximate main logo colour of each team
const COLORS={ANA:'#f47a38',BOS:'#ffb81c',BUF:'#003087',CGY:'#c8102e',CAR:'#cc0000',CHI:'#cf0a2c',COL:'#6f263d',CBJ:'#002654',DAL:'#006847',DET:'#ce1126',EDM:'#ff4c00',FLA:'#c8102e',LAK:'#a2aaad',MIN:'#154734',MTL:'#af1e2d',NSH:'#ffb81c',NJD:'#ce1126',NYI:'#00539b',NYR:'#0038a8',OTT:'#c52032',PHI:'#f74902',PIT:'#fcb514',SJS:'#006d75',SEA:'#99d9d9',STL:'#002f87',TBL:'#002868',TOR:'#00205b',UTA:'#71afe5',VAN:'#00205b',VGK:'#b4975a',WSH:'#c8102e',WPG:'#041e42'};
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const api=async p=>{const r=await fetch(BASE+p,{cache:'no-cache'});if(!r.ok)throw Error('status '+r.status);return r.json()};
const help=e=>BASE?'This isn’t in the published data, which only covers the last few days of games.':location.protocol==='file:'?'Start the site with "python serve.py" and open http://localhost:8000.':'The NHL feed didn’t load ('+e.message+'). Check your connection and reload.';
