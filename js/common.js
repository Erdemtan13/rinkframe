const COLORS={home:'#e0463c',away:'#2f7de1'},TEAM={home:'Home',away:'Away'};
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// All data is plain files next to the page, so the site works on GitHub Pages.
const load=async p=>{const r=await fetch(p);if(!r.ok)throw Error('status '+r.status);return r.json()};
const help=e=>location.protocol==='file:'?'Browsers block data on file:// pages. Run "python -m http.server" in this folder, or publish it.':'The match data didn’t load ('+e.message+').';
const logoTag=(team,size=28)=>`<img class="team" src="crest-${team}.svg" alt="${TEAM[team]}" width="${size}" height="${size}">`;
const crests={};
const loadLogo=team=>crests[team]||=(async()=>{const i=new Image();i.src=`crest-${team}.svg`;try{await i.decode();return i}catch{return null}})();
function drawLogo(c,img,x,y,size){c.drawImage(img,x-size/2,y-size/2,size,size)}
const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem('pf-'+k);localStorage.setItem('pf-'+k,v)}catch{return null}};
