// Approximate main logo colour of each team
const COLORS={ANA:'#f47a38',BOS:'#ffb81c',BUF:'#003087',CGY:'#c8102e',CAR:'#cc0000',CHI:'#cf0a2c',COL:'#6f263d',CBJ:'#002654',DAL:'#006847',DET:'#ce1126',EDM:'#ff4c00',FLA:'#c8102e',LAK:'#a2aaad',MIN:'#154734',MTL:'#af1e2d',NSH:'#ffb81c',NJD:'#ce1126',NYI:'#00539b',NYR:'#0038a8',OTT:'#c52032',PHI:'#f74902',PIT:'#fcb514',SJS:'#006d75',SEA:'#99d9d9',STL:'#002f87',TBL:'#002868',TOR:'#00205b',UTA:'#71afe5',VAN:'#00205b',VGK:'#b4975a',WSH:'#c8102e',WPG:'#041e42'};
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// Browser-side NHL requests. The NHL API does not expose CORS headers, so
// requests pass through a public CORS relay instead of a local Python server.
const CORS_RELAY='https://proxy.cors.dev/';
const UPSTREAMS={api:'https://api-web.nhle.com/v1/',sprites:'https://wsr.nhle.com/sprites/',logos:'https://assets.nhle.com/logos/nhl/svg/'};
const upstreamURL=p=>{
  const path=String(p).replace(/^\/+/, '');
  const kind=path.startsWith('api/')?'api':path.startsWith('sprites/')?'sprites':path.startsWith('logos/')?'logos':null;
  if(!kind)throw Error('Unknown NHL resource: '+path);
  return CORS_RELAY+UPSTREAMS[kind]+path.slice(kind.length+1);
};
const api=async p=>{
  const r=await fetch(upstreamURL(p),{credentials:'omit'});
  if(!r.ok)throw Error('status '+r.status);
  return r.json();
};
const help=e=>'The NHL feed didn’t load ('+e.message+'). Check your connection and reload.';
