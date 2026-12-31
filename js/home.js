// Home page: match cards and the crest blitz behind the headline.
load('data/matches.json').then(list=>$('#g').innerHTML=list.map(m=>`<a class="card" href="match.html?m=${m.id}" style="--h:${COLORS.home};--a:${COLORS.away}"><h3>Sample match ${m.id}</h3><p class="score">${logoTag('home',52)}<b>${m.score.home} – ${m.score.away}</b>${logoTag('away',52)}</p></a>`).join(''),e=>$('#g').textContent=help(e));
(()=>{
  const box=$('#blitz'),hues=['#e0463c','#2f7de1','#f4d03f','#9b59b6','#16a085','#e67e22','#ec407a','#34495e'];
  const shapes=['M32 4L58 14V34L32 60L6 34V14Z','M32 4a28 28 0 100 56a28 28 0 100-56z','M8 6H56V40L32 60L8 40Z'],marks=['M32 16l5 11h12l-10 8 4 13-11-8-11 8 4-13-10-8h12z','M14 40L32 16l18 24h-10l-8-11-8 11z','M14 24h36v7H14zm0 13h36v7H14z','M32 18a14 14 0 100 28a14 14 0 100-28z'];
  const pick=a=>a[Math.random()*a.length|0],crest=()=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="${pick(shapes)}" fill="${pick(hues)}" stroke="#fff" stroke-width="3"/><path d="${pick(marks)}" fill="#fff"/></svg>`);
  const fill=()=>{const want=Math.ceil(box.clientWidth/90)*Math.ceil(box.clientHeight/90);while(box.children.length<want){const i=new Image();i.alt='';i.src=crest();box.append(i)}};
  fill();addEventListener('resize',fill);
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  setInterval(()=>{if(document.hidden)return;for(let n=0;n<5;n++){const i=pick([...box.children]);i.src=crest();i.classList.remove('pop');void i.offsetWidth;i.classList.add('pop')}},70);
})();
