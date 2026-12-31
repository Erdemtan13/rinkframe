const day=$('#day');
day.value=new URLSearchParams(location.search).get('d')||LATEST||new Date(Date.now()-864e5).toISOString().slice(0,10);
async function show(){
  const d=day.value,g=$('#g');g.textContent='Loading games…';
  try{const {games}=await api('api/score/'+d);if(d!==day.value)return;
    g.innerHTML=games.map(x=>{const a=x.awayTeam,h=x.homeTeam;return `<a class="card" href="match.html?g=${x.id}" style="--h:${COLORS[h.abbrev]||'#888'};--a:${COLORS[a.abbrev]||'#888'}"><h3>${a.abbrev} at ${h.abbrev}</h3><p class="score">${logoTag(a.abbrev,52)}<b>${a.score??''} – ${h.score??''}</b>${logoTag(h.abbrev,52)}</p></a>`}).join('')||'No games on this date. Pick another.';
  }catch(e){g.textContent=help(e)}
}
day.onchange=show;$('#prev').onclick=()=>{day.value=new Date(Date.parse(day.value)-864e5).toISOString().slice(0,10);show()};show();
