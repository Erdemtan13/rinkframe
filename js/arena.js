// Decorative arena: generic bowl, crowd, tables and scoreboard. None of it comes from the data.
function buildArena(scene,color){
  const lambert=c=>new THREE.MeshLambertMaterial({color:c,flatShading:true});
  const block=(w,h,d,c,x,y,z,p=scene)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),lambert(c));o.position.set(x,y,z);p.add(o);return o};
  const head=new THREE.IcosahedronGeometry(.8,1),skin=new THREE.MeshLambertMaterial(),M=new THREE.Object3D(),C=new THREE.Color(),sides=[];
  const crowd=[color,color,'#e9e4da','#38405f','#6b6480','#a9483f'];
  // Four stands, each stepping up and away from the floor.
  for(const [nx,nz,len,start] of [[0,1,112,36],[0,-1,112,36],[1,0,68,60],[-1,0,68,60]]){
    const g=new THREE.Group();g.rotation.y=Math.atan2(nx,nz);scene.add(g);sides.push([g,nx,nz]);
    const rows=8,per=Math.floor(len/2.3),people=new THREE.InstancedMesh(head,skin,rows*per);g.add(people);
    for(let r=0;r<rows;r++){block(len,2,3.2,r%2?'#2b2350':'#332a5e',0,r*1.9,start+r*3.2,g);
      for(let i=0;i<per;i++){M.position.set((i-per/2)*2.3+Math.random()*.6,r*1.9+1.8,start+r*3.2);M.updateMatrix();people.setMatrixAt(r*per+i,M.matrix);people.setColorAt(r*per+i,C.set(crowd[Math.random()*crowd.length|0]))}}
    block(len,2.2,.5,color,0,1,start-2.4,g);
    const ad=new THREE.Mesh(new THREE.PlaneGeometry(len,2.2),new THREE.MeshBasicMaterial({map:adTexture(Math.round(len*(nz?2.1:1.5)/20))}));ad.rotation.y=Math.PI;ad.position.set(0,1,start-2.7);g.add(ad);
  }
  block(150,.2,120,'#0f0b1e',0,-.3,0);
  block(30,2.6,2,color,0,1.3,-30);for(const s of [-1,1]){block(22,1,2,'#d9d4e8',s*27,.8,-31);block(22,2.4,.5,'#8d87a8',s*27,1.8,-32.2);0}
  for(const x of [-40,0,40])for(const z of [-45])block(8,1,3,'#fff6d0',x,38,z).material.emissive.set('#ffe9a0');
  // Hanging scoreboard with four live faces.
  const cv=document.createElement('canvas');cv.width=512;cv.height=256;const x=cv.getContext('2d'),tex=new THREE.CanvasTexture(cv);
  const cube=new THREE.Group();cube.position.y=25;scene.add(cube);
  for(let i=0;i<4;i++){const face=new THREE.Mesh(new THREE.PlaneGeometry(12,6),new THREE.MeshBasicMaterial({map:tex}));face.rotation.y=i*Math.PI/2;face.position.set(Math.sin(face.rotation.y)*6,0,Math.cos(face.rotation.y)*6);cube.add(face)}
  block(.3,14,.3,'#777',0,10,0,cube);
  let shown='';
  return {
    // Hide the stand nearest the camera, and the scoreboard when looking down through it.
    look(cam){for(const [g,nx,nz] of sides)g.visible=cam.position.x*nx+cam.position.z*nz<(nx?52:32);cube.visible=cam.position.y<55},
    board(away,home,score,time){const key=score+time;if(key===shown)return;shown=key;const [a,h]=score.split(' - ');
      const paint=(la,lh)=>{if(shown!==key)return;x.fillStyle='#07060d';x.fillRect(0,0,512,256);x.textAlign='center';
        x.font='bold 52px sans-serif';
        for(const [img,name,px] of [[la,away,128],[lh,home,384]]){if(img){x.fillStyle='#fff';x.fillRect(px-58,8,116,82);drawLogo(x,img,px,49,76)}else{x.fillStyle='#fff';x.fillText(name,px,66)}}
        x.fillStyle='#ffb238';x.font='bold 96px sans-serif';x.fillText(a,128,180);x.fillText(h,384,180);x.fillStyle='#fff';x.font='bold 44px sans-serif';x.fillText(time,256,236);
        if(LOGO.complete&&LOGO.naturalWidth)x.drawImage(LOGO,214,70,84,84);tex.needsUpdate=true};
      paint();Promise.all([loadLogo(away),loadLogo(home),brandReady]).then(([la,lh])=>paint(la,lh))}
  };
}
