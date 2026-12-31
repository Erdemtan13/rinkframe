// Rink units are feet; the rink is 200 x 85, centred on the origin.
function createScene(box,home,color){
  const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(40,1,1,1500),r=new THREE.WebGLRenderer({antialias:true});
  r.setPixelRatio(Math.min(devicePixelRatio,1.5));box.append(r.domElement);r.setClearColor(0x17122b);
  scene.add(new THREE.HemisphereLight(0xffffff,0x3a2a55,.95));const sun=new THREE.DirectionalLight(0xffffff,.45);sun.position.set(20,60,30);scene.add(sun);
  const cv=document.createElement('canvas');cv.width=1200;cv.height=510;const c=cv.getContext('2d');c.scale(6,6);
  const oval=()=>{c.beginPath();c.moveTo(28,0);c.arcTo(200,0,200,85,28);c.arcTo(200,85,0,85,28);c.arcTo(0,85,0,0,28);c.arcTo(0,0,200,0,28);c.closePath()};
  oval();c.fillStyle='#eef6ff';c.fill();
  const bar=(x,col,w)=>{c.fillStyle=col;c.fillRect(x-w/2,0,w,85)};bar(100,'#c8102e',1);bar(75,'#1d50a2',1);bar(125,'#1d50a2',1);bar(11,'#c8102e',.3);bar(189,'#c8102e',.3);
  const ring=(x,y,col)=>{c.strokeStyle=col;c.lineWidth=.4;c.beginPath();c.arc(x,y,15,0,7);c.stroke()};ring(100,42.5,'#1d50a2');
  for(const x of [31,169])for(const y of [20.5,64.5])ring(x,y,'#c8102e');
  c.fillStyle='#8ecbff';for(const [x,d] of [[11,1],[189,-1]]){c.beginPath();c.arc(x,42.5,6,-Math.PI/2,Math.PI/2,d<0);c.fill()}
  oval();c.strokeStyle=color;c.lineWidth=2;c.stroke();
  const ice=new THREE.CanvasTexture(cv);ice.anisotropy=8;
  brandReady.then(()=>{c.save();c.beginPath();c.arc(100,42.5,14.6,0,7);c.fillStyle='#fff';c.fill();if(LOGO.naturalWidth)c.drawImage(LOGO,92,30,16,16);
    c.font='800 6px "Saira Condensed",Impact,sans-serif';c.textAlign='center';c.fillStyle='#17122b';c.fillText('RINKFRAME',100,52);c.restore();
    for(const x of [52,148])for(const y of [20,65])drawBrand(c,x,y,7,'#17122b');ice.needsUpdate=true});
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,85),new THREE.MeshBasicMaterial({map:ice,transparent:true}));floor.rotation.x=-Math.PI/2;scene.add(floor);
  buildBoards(scene);
  const bowl=new THREE.Group();bowl.scale.set(2.1,1.5,1.5);scene.add(bowl);const arena=buildArena(bowl,color);
  const mat=col=>new THREE.MeshLambertMaterial({color:col}),mesh=(g,m,p=scene)=>{const o=new THREE.Mesh(g,m);p.add(o);return o};
  const nets={[-1]:buildNet(scene,-1),1:buildNet(scene,1)};
  const body=new THREE.SphereGeometry(1.5,40,28),hand=new THREE.SphereGeometry(.55,24,16),ball=mesh(new THREE.CylinderGeometry(1,1,.6,32),mat('#111111'));
  // Stick held at its top end, so it can swing with the right hand. Goalies get a wider paddle and blade.
  const V=(x,y,z)=>new THREE.Vector3(x,y,z);
  function stick(parent,goalie){
    const g=new THREE.Group(),heel=V(-.8,-1.85,2.8),wood=mat('#d9a35b'),tape=mat('#222222');parent.add(g);
    const turn=new THREE.Quaternion().setFromUnitVectors(V(0,0,1),heel.clone().normalize());
    const shaft=mesh(new THREE.BoxGeometry(.22,.22,heel.length()),wood,g);shaft.position.copy(heel).multiplyScalar(.5);shaft.quaternion.copy(turn);
    if(goalie){const paddle=mesh(new THREE.BoxGeometry(.6,.3,1.8),wood,g);paddle.position.copy(heel).multiplyScalar(.75);paddle.quaternion.copy(turn)}
    mesh(new THREE.BoxGeometry(goalie?2.2:1.6,goalie?.6:.4,.3),tape,g).position.set(heel.x-(goalie?1:.7),heel.y,heel.z);
    return g;
  }
  // The team logo printed on a white patch at the front, back and both sides of the body.
  const skins={},labels=[];
  function skin(team,color){
    if(skins[team])return skins[team];
    const cv=document.createElement('canvas');cv.width=1024;cv.height=512;const c=cv.getContext('2d'),tex=new THREE.CanvasTexture(cv);tex.anisotropy=8;
    c.fillStyle=color;c.fillRect(0,0,1024,512);
    loadLogo(team).then(img=>{if(!img)return;for(const u of [0,.25,.5,.75,1]){c.fillStyle='#fff';c.beginPath();c.ellipse(u*1024,256,108,108,0,0,7);c.fill();drawLogo(c,img,u*1024,256,170)}tex.needsUpdate=true});
    return skins[team]=new THREE.MeshLambertMaterial({map:tex});
  }
  function player(team,color,number,goalie){
    const g=new THREE.Group(),inner=new THREE.Group(),m=mat(color);g.scale.setScalar(1.6);scene.add(g);g.add(inner);mesh(body,skin(team,color),inner).position.y=2.2;
    const hands=[-1,1].map(side=>({side,hand:mesh(hand,m,inner)})),club=stick(inner,goalie);
    // swing: how hard the hands pump (0 to 1). shot: frames since release. save: how far into a stop, towards side.
    g.userData.pose=({phase=0,swing=0,shot=null,save=0,side=1}={})=>{
      const H=hands.map((a,i)=>V(a.side*2.2,1.9+swing*.6*Math.abs(Math.cos(phase)),.4+(i?-1:1)*swing*1.7*Math.sin(phase)));
      let turn=-(swing*.25)*Math.sin(phase);
      if(shot!=null&&shot>-8&&shot<6){
        // Wind up, snap through the puck, follow through.
        const w=shot<-2?(shot+8)/6:shot<0?-shot/2:0,f=shot>0?Math.sin(shot/6*Math.PI):0,both=shot<0?Math.min(1,(shot+8)/3):1-shot/6;
        H[1].add(V(0,1.1*w+.8*f,-1.6*w+1.8*f));H[0].lerp(H[1].clone().add(V(-1.1,-.45,.7)),both);turn=-2.4*w-1.1*f;
      }
      if(save>0){const i=side<0?0:1;H[i].add(V(side*1.7*save,1.6*save,.9*save));turn-=.3*save}
      inner.position.y=save*1.3;inner.rotation.z=-side*save*.55;
      hands.forEach((a,i)=>a.hand.position.copy(H[i]));
      club.position.copy(H[1]).add(V(0,.2,0));club.rotation.x=turn;
    };
    g.userData.inner=inner;g.userData.pose();
    // Floating label: the jersey number, or any text passed to setLabel.
    const label=new THREE.Sprite(new THREE.SpriteMaterial({depthTest:false}));label.renderOrder=5;label.position.y=5.3;g.add(label);labels.push(label);
    g.userData.setLabel=text=>{text=String(text);if(label.userData.text===text)return;label.userData.text=text;
      const t=document.createElement('canvas'),x=t.getContext('2d'),font='800 44px sans-serif';x.font=font;t.width=Math.max(64,Math.ceil(x.measureText(text).width)+16);t.height=64;
      x.font=font;x.textAlign='center';x.lineWidth=7;x.lineJoin='round';x.strokeStyle='#000';x.fillStyle='#fff';x.strokeText(text,t.width/2,48);x.fillText(text,t.width/2,48);
      label.material.map?.dispose();label.material.map=new THREE.CanvasTexture(t);label.material.map.minFilter=THREE.LinearFilter;label.material.needsUpdate=true;
      label.userData.aspect=t.width/64;label.scale.set(2.6*t.width/64,2.6,1)};
    g.userData.setLabel(number);
    const ring=mesh(new THREE.TorusGeometry(2.6,.16,8,48),new THREE.MeshBasicMaterial({color:'#ffb238'}),g);ring.rotation.x=Math.PI/2;ring.position.y=.15;g.userData.ring=ring;return g;
  }
  let az=0,el=.65,dist=165,near=34,drag,moved=0,target=null,snap=false,then=performance.now(),zoom=165;
  const look=new THREE.Vector3(),goalLook=new THREE.Vector3();
  // The bouncing marker over whatever the camera is following.
  const arrow=new THREE.Group();scene.add(arrow);arrow.visible=false;
  for(const [rad,col,order] of [[1.3,'#17122b',10],[.95,'#ffb238',11]]){const m=mesh(new THREE.ConeGeometry(rad,rad*1.7,3),new THREE.MeshBasicMaterial({color:col,depthTest:false,transparent:true}),arrow);m.rotation.x=Math.PI;m.renderOrder=order}
  // Renders every frame so the follow camera can glide, even while paused.
  function frame(now){
    const k=snap?1:1-Math.exp(-Math.max(0,now-then)/110);then=now;snap=false;
    const on=target&&target.object.visible;
    if(on)goalLook.set(target.object.position.x,2,target.object.position.z);else if(!target)goalLook.set(0,0,0);
    look.lerp(goalLook,k);zoom+=((target?near:dist)-zoom)*k;
    cam.position.set(look.x+zoom*Math.cos(el)*Math.sin(az),look.y+zoom*Math.sin(el),look.z+zoom*Math.cos(el)*Math.cos(az));cam.lookAt(look);cam.updateMatrixWorld();
    arrow.visible=!!on;
    const size=2.6*Math.max(.45,Math.min(1,zoom/110));labels.forEach(l=>l.scale.set(size*l.userData.aspect,size,1));
    if(on){const p=target.object.position;arrow.position.set(p.x,target.height+Math.sin(now/160)*.5,p.z);arrow.rotation.y=now/600}
    arena.look({position:cam.position.clone().divide(bowl.scale)});r.render(scene,cam);api.onframe?.();
    requestAnimationFrame(frame);
  }
  const size=()=>{const w=box.clientWidth,h=box.clientHeight;r.setSize(w,h);cam.aspect=w/h;cam.fov=w/h<1.4?62:40;cam.updateProjectionMatrix()};
  // Screen position of a point above an object, held at the edge of the view when it is out of shot.
  const project=(o,y)=>{const v=new THREE.Vector3(o.position.x,y,o.position.z).applyMatrix4(cam.matrixWorldInverse),behind=v.z>0;v.applyMatrix4(cam.projectionMatrix);let px=behind?-v.x:v.x,py=behind?-v.y:v.y;
    const off=behind||Math.abs(px)>.94||Math.abs(py)>.94;if(off){const m=Math.max(Math.abs(px),Math.abs(py))||1;px*=.94/m;py*=.94/m}
    return{x:(px+1)/2*box.clientWidth,y:(1-py)/2*box.clientHeight,off}};
  box.onpointerdown=e=>{drag=[e.clientX,e.clientY];moved=0;box.setPointerCapture(e.pointerId)};
  box.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag[0],dy=e.clientY-drag[1];moved+=Math.abs(dx)+Math.abs(dy);az-=dx*.006;el=Math.max(.12,Math.min(1.5,el+dy*.005));drag=[e.clientX,e.clientY]};
  box.onpointerup=()=>drag=null;box.onwheel=e=>{e.preventDefault();if(target)near=Math.max(18,Math.min(80,near+e.deltaY*.05));else dist=Math.max(60,Math.min(330,dist+e.deltaY*.16))};
  const ray=new THREE.Raycaster();
  const hit=(e,list)=>{if(moved>6)return -1;const b=r.domElement.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-b.left)/b.width*2-1,y:1-(e.clientY-b.top)/b.height*2},cam);
    return list.findIndex(g=>g&&g.visible&&ray.intersectObjects(g.userData.inner.children,true).length)};
  addEventListener('resize',size);size();
  const api={scene,player,ball,board:arena.board,hit,project,
    ripple(side,age){nets[side]?.ripple(age)},
    view:(a,e,d)=>{az=a;el=e;dist=d;target=null},
    // Start (or retarget) a close-up. height is where the arrow floats; distance resets the zoom.
    follow(object,height,distance){if(!target){az=0;el=.5;near=34}if(distance)near=distance;target={object,height}},
    snap(){snap=true}};
  requestAnimationFrame(frame);
  return api;
}

// A goal frame: red posts and crossbar, with netting sloping down behind. ripple() shakes it when the puck hits.
function buildNet(scene,s){
  const g=new THREE.Group();g.position.x=89*s;g.scale.x=s;scene.add(g);
  const V=(x,y,z)=>new THREE.Vector3(x,y,z),red=new THREE.MeshLambertMaterial({color:'#d4152f'}),white=new THREE.MeshLambertMaterial({color:'#c9d2e0'});
  const pipe=(a,b,m=red,r=.17)=>{const d=b.clone().sub(a),o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),12),m);o.position.copy(a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());g.add(o)};
  for(const z of [-3,3]){pipe(V(0,0,z),V(0,4,z));pipe(V(0,4,z),V(1.7,4,z),white,.09);pipe(V(1.7,4,z),V(3.6,0,z),white,.09);pipe(V(0,.1,z),V(3.6,.1,z),red,.1)}
  pipe(V(0,4,-3),V(0,4,3));pipe(V(1.7,4,-3),V(1.7,4,3),white,.09);pipe(V(3.6,.1,-3),V(3.6,.1,3),white,.12);
  const pts=[],give=[];
  // Cord grid over a four-cornered panel; only the back panel moves.
  const panel=(a,b,c,d,nu,nv,moves)=>{const at=(u,v)=>a.clone().lerp(b,u).lerp(d.clone().lerp(c,u),v),add=(u,v)=>{const p=at(u,v);pts.push(p.x,p.y,p.z);give.push(moves?Math.sin(u*Math.PI)*Math.sin(v*Math.PI):0)};
    for(let i=0;i<=nu;i++)for(let j=0;j<nv;j++){add(i/nu,j/nv);add(i/nu,(j+1)/nv)}
    for(let j=0;j<=nv;j++)for(let i=0;i<nu;i++){add(i/nu,j/nv);add((i+1)/nu,j/nv)}};
  panel(V(1.7,4,-3),V(1.7,4,3),V(3.6,0,3),V(3.6,0,-3),16,12,true);panel(V(0,4,-3),V(0,4,3),V(1.7,4,3),V(1.7,4,-3),16,5);
  for(const z of [-3,3])panel(V(0,4,z),V(1.7,4,z),V(3.6,0,z),V(0,0,z),7,12);
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
  g.add(new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:'#8d99ad',transparent:true,opacity:.85})));
  let still=true;
  return {ripple(age){const amp=age>=0&&age<14?1.4*Math.exp(-age/4)*Math.cos(age*1.3):0;if(!amp&&still)return;still=!amp;
    const p=geo.attributes.position;give.forEach((k,i)=>p.setX(i,pts[i*3]+amp*k));p.needsUpdate=true}};
}

// Dasher boards with the logo. Faces point inwards, so the near side never blocks the camera.
function buildBoards(scene){
  const R=28,pts=[];
  for(const [cx,cz,from] of [[72,-14.5,-90],[72,14.5,0],[-72,14.5,90],[-72,-14.5,180]])for(let i=0;i<=16;i++){const a=(from+i*90/16)*Math.PI/180;pts.push([cx+R*Math.cos(a),cz+R*Math.sin(a)])}
  pts.push(pts[0]);
  const len=[0];for(let i=1;i<pts.length;i++)len.push(len[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
  const total=len[len.length-1],pos=[],uv=[],index=[];
  pts.forEach(([x,z],i)=>{pos.push(x,0,z,x,3.6,z);uv.push(len[i]/total,0,len[i]/total,1);if(i){const n=i*2;index.push(n-2,n,n-1,n,n+1,n-1)}});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);
  scene.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:adTexture(Math.round(total/22))})));
}
