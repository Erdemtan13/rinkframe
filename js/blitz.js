// Home page banner: a wall of team logos that keeps reshuffling.
(()=>{
  const box=document.getElementById('blitz'),teams=Object.keys(COLORS),pick=()=>teams[Math.random()*teams.length|0];
  const set=(img,team)=>{img.style.visibility='';img.src=logoURL(team)};
  const fill=()=>{const want=Math.ceil(box.clientWidth/90)*Math.ceil(box.clientHeight/90);
    while(box.children.length<want){const img=new Image();img.alt='';img.onerror=()=>img.style.visibility='hidden';set(img,pick());box.append(img)}};
  fill();addEventListener('resize',fill);
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  // Swap a few small tiles at a time, so it reads as a blitz without flashing the whole banner.
  setInterval(()=>{if(document.hidden)return;for(let i=0;i<5;i++){const img=box.children[Math.random()*box.children.length|0];set(img,pick());img.classList.remove('pop');void img.offsetWidth;img.classList.add('pop')}},70);
})();
