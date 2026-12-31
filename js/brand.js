// The logo, drawn onto canvases for the 3D scene (boards, centre ice, scoreboard).
const LOGO=new Image();LOGO.src='logo.svg';
const brandReady=Promise.all([LOGO.decode(),document.fonts.load('800 80px "Saira Condensed"')]).catch(()=>{});
// Mark plus wordmark, centred on (cx,cy), h pixels tall.
function drawBrand(c,cx,cy,h,fg){
  c.save();c.font=`800 ${h*.86}px "Saira Condensed",Impact,sans-serif`;c.textAlign='left';c.textBaseline='middle';c.fillStyle=fg;
  const gap=h*.22,x=cx-(h+gap+c.measureText('PITCHFRAME').width)/2;
  if(LOGO.complete&&LOGO.naturalWidth)c.drawImage(LOGO,x,cy-h/2,h,h);
  c.fillText('PITCHFRAME',x+h+gap,cy+h*.04);c.restore();
}
// One advertising panel that repeats along a board.
function adTexture(repeat){
  const cv=document.createElement('canvas');cv.width=1024;cv.height=168;const c=cv.getContext('2d'),tex=new THREE.CanvasTexture(cv);
  tex.wrapS=THREE.RepeatWrapping;tex.repeat.x=repeat;tex.anisotropy=8;
  const paint=()=>{c.fillStyle='#fff';c.fillRect(0,0,1024,168);c.fillStyle='#ffb238';c.fillRect(0,152,1024,16);c.fillStyle='#17122b';c.fillRect(0,0,6,152);drawBrand(c,512,78,112,'#17122b');tex.needsUpdate=true};
  paint();brandReady.then(paint);return tex;
}
