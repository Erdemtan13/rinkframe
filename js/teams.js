// Team logos are requested in the browser through the same CORS relay.
// "light" art is for pale backgrounds, "dark" art for dark ones.
const logoURL=(team,tone='dark')=>upstreamURL(`logos/${encodeURIComponent(team)}_${tone}.svg`);
const logoTag=(team,size=28,tone='dark')=>`<img class="team" src="${logoURL(team,tone)}" alt="" width="${size}" height="${size}" onerror="this.style.display='none'">`;
const logoCache={};
// Resolves to an image ready for drawImage, or null if the logo can't be loaded.
function loadLogo(team,tone='light'){
  return logoCache[team+tone]||=(async()=>{try{
    const r=await fetch(logoURL(team,tone));if(!r.ok)return null;
    const doc=new DOMParser().parseFromString(await r.text(),'image/svg+xml'),svg=doc.documentElement;
    // Give the SVG a real size, otherwise some browsers draw nothing.
    const box=(svg.getAttribute('viewBox')||'0 0 3 2').split(/[\s,]+/).map(Number);
    svg.setAttribute('width',600);svg.setAttribute('height',600*box[3]/box[2]);
    const img=new Image();img.src=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'}));
    await img.decode();return img;
  }catch{return null}})();
}
// Draw a logo centred on (x,y), fitted inside a square of the given size.
function drawLogo(c,img,x,y,size){const k=size/Math.max(img.width,img.height);c.drawImage(img,x-img.width*k/2,y-img.height*k/2,img.width*k,img.height*k)}
