// The 3D pitch. One scene unit is two thirds of a metre (S units per metre).
const S=1.5;
function createScene(box){
  const scene=new THREE.Scene();scene.background=new THREE.Color('#0d1d16');
  const cam=new THREE.PerspectiveCamera(40,1,1,3000),r=new THREE.WebGLRenderer({antialias:true});
  r.setPixelRatio(Math.min(devicePixelRatio,2));box.appendChild(r.domElement);
  scene.add(new THREE.AmbientLight('#fff',.72));const sun=new THREE.DirectionalLight('#fff',.5);sun.position.set(-60,100,40);scene.add(sun);
  const V=(x,y,z)=>new THREE.Vector3(x,y,z),mesh=(g,m,p=scene)=>{const o=new THREE.Mesh(g,m);p.add(o);return o},mat=c=>new THREE.MeshLambertMaterial({color:c});

  // Pitch: mown stripes and markings, drawn at 12 px a metre.
  const P=12,cv=document.createElement('canvas');cv.width=115*P;cv.height=76*P;const c=cv.getContext('2d');
  for(let i=0;i<23;i++){c.fillStyle=i%2?'#2f8f4e':'#35a05a';c.fillRect(i*5*P,0,5*P,cv.height)}
  c.translate(cv.width/2,cv.height/2);c.scale(P,P);c.strokeStyle='#fff';c.fillStyle='#fff';c.lineWidth=.2;
  const arc=(x,y,rad,a=0,b=7,fill)=>{c.beginPath();c.arc(x,y,rad,a,b);fill?c.fill():c.stroke()};
  c.strokeRect(-52.5,-34,105,68);c.beginPath();c.moveTo(0,-34);c.lineTo(0,34);c.stroke();arc(0,0,9.15);arc(0,0,.3,0,7,true);
  for(const s of [-1,1]){c.strokeRect(s>0?36:-52.5,-20.16,16.5,40.32);c.strokeRect(s>0?47:-52.5,-9.16,5.5,18.32);arc(41.5*s,0,.3,0,7,true);
    const a=Math.acos(5.5/9.15);arc(41.5*s,0,9.15,s>0?Math.PI-a:-a,s>0?Math.PI+a:a);
    for(const t of [-1,1])arc(52.5*s,34*t,1,Math.atan2(-t,0),Math.atan2(-t,0)+(s*t>0?1.571:-1.571)*(1))}
  const grass=new THREE.CanvasTexture(cv);grass.anisotropy=8;
  brandReady.then(()=>{drawBrand(c,0,31,2.2,'#ffffffcc');grass.needsUpdate=true});
  mesh(new THREE.PlaneGeometry(115*S,76*S),new THREE.MeshBasicMaterial({map:grass})).rotation.x=-Math.PI/2;

  // Goals: white posts, sloping net that shakes when the ball hits it.
  function goal(s){
    const g=new THREE.Group();g.position.x=52.5*S*s;g.scale.set(s*S,S,S);scene.add(g);
    const white=mat('#ffffff'),pipe=(a,b,rad=.09)=>{const d=b.clone().sub(a),o=mesh(new THREE.CylinderGeometry(rad,rad,d.length(),10),white,g);o.position.copy(a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize())};
    const Z=3.66,H=2.44;for(const z of [-Z,Z]){pipe(V(0,0,z),V(0,H,z));pipe(V(0,H,z),V(1,H,z),.04);pipe(V(1,H,z),V(2.2,0,z),.04)}pipe(V(0,H,-Z),V(0,H,Z));pipe(V(2.2,0,-Z),V(2.2,0,Z),.04);
    const pts=[],give=[];
    const panel=(a,b,d2,d,nu,nv,moves)=>{const at=(u,v)=>a.clone().lerp(b,u).lerp(d.clone().lerp(d2,u),v),add=(u,v)=>{const p=at(u,v);pts.push(p.x,p.y,p.z);give.push(moves?Math.sin(u*Math.PI)*Math.sin(v*Math.PI):0)};
      for(let i=0;i<=nu;i++)for(let j=0;j<nv;j++){add(i/nu,j/nv);add(i/nu,(j+1)/nv)}for(let j=0;j<=nv;j++)for(let i=0;i<nu;i++){add(i/nu,j/nv);add((i+1)/nu,j/nv)}};
    panel(V(1,H,-Z),V(1,H,Z),V(2.2,0,Z),V(2.2,0,-Z),26,10,true);panel(V(0,H,-Z),V(0,H,Z),V(1,H,Z),V(1,H,-Z),26,4);for(const z of [-Z,Z])panel(V(0,H,z),V(1,H,z),V(2.2,0,z),V(0,0,z),5,10);
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
    g.add(new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:'#dfe8ee',transparent:true,opacity:.6})));
    let still=true;
    return age=>{const amp=age>=0&&age<20?.9*Math.exp(-age/6)*Math.cos(age):0;if(!amp&&still)return;still=!amp;const p=geo.attributes.position;give.forEach((k,i)=>p.setX(i,pts[i*3]+amp*k));p.needsUpdate=true};
  }
  const nets={[-1]:goal(-1),1:goal(1)};

  // Advertising boards facing inwards, so the near side never blocks the view.
  const board=(len,x,z,turn)=>{const o=mesh(new THREE.PlaneGeometry(len,3),new THREE.MeshBasicMaterial({map:adTexture(Math.round(len/20))}));o.position.set(x,1.5,z);o.rotation.y=turn};
  board(115*S,0,-37.5*S,0);board(115*S,0,37.5*S,Math.PI);board(75*S,-57.5*S,0,Math.PI/2);board(75*S,57.5*S,0,-Math.PI/2);
  const bowl=new THREE.Group();bowl.scale.set(1.6,1.5,1.75);scene.add(bowl);
  const arena=buildArena(bowl,'#1d5c3a');

  const body=new THREE.SphereGeometry(1.5,36,24),limb=new THREE.SphereGeometry(.55,20,14),labels=[],skins={};
  function skin(team){
    if(skins[team])return skins[team];
    const s=document.createElement('canvas');s.width=1024;s.height=512;const x=s.getContext('2d'),tex=new THREE.CanvasTexture(s);tex.anisotropy=8;
    x.fillStyle=COLORS[team];x.fillRect(0,0,1024,512);
    loadLogo(team).then(img=>{if(!img)return;for(const u of [0,.25,.5,.75,1])drawLogo(x,img,u*1024,256,190);tex.needsUpdate=true});
    return skins[team]=new THREE.MeshLambertMaterial({map:tex});
  }
  function player(team,keeper){
    const g=new THREE.Group(),inner=new THREE.Group();g.scale.setScalar(.85);scene.add(g);g.add(inner);
    const shirt=keeper?mat('#f4d03f'):skin(team);mesh(body,shirt,inner).position.y=2.5;
    const boot=mat('#151515'),glove=mat('#ff8a00');
    const feet=[-1,1].map(()=>{const o=mesh(limb,boot,inner);o.scale.set(1,.8,1.35);return o});
    const hands=keeper?[-1,1].map(()=>mesh(limb,glove,inner)):[];
    // stride: how hard the legs work (0 to 1). kick: frames since the ball was struck. dive: 0 to 1, towards side.
    g.userData.pose=({phase=0,stride=0,kick=null,dive=0,side=1}={})=>{
      feet.forEach((f,i)=>{const sw=Math.sin(phase)*(i?-1:1);f.position.set(i?.8:-.8,.45+stride*1.1*Math.max(0,sw),.2+stride*1.7*sw)});
      if(kick!=null&&kick>-9&&kick<8){const back=kick<-2?(kick+9)/7:kick<0?-kick/2:0,thru=kick>0?Math.sin(kick/8*Math.PI):0;
        feet[1].position.set(.8,.45+1.3*back+2*thru,.2-2.4*back+2.6*thru)}
      hands.forEach((h,i)=>{const s=i?1:-1,up=dive*(s===side?1:.5);h.position.set(s*(2+dive*.3)+side*dive*1.4,2.3+up*2,.6+dive)});
      inner.position.y=dive*1.6;inner.rotation.z=-side*dive*1.05;
    };
    const label=new THREE.Sprite(new THREE.SpriteMaterial({depthTest:false}));label.renderOrder=5;label.position.y=5.8;g.add(label);labels.push(label);
    g.userData.setLabel=text=>{text=String(text);if(label.userData.text===text)return;label.userData.text=text;
      const t=document.createElement('canvas'),x=t.getContext('2d'),font='800 44px sans-serif';x.font=font;t.width=Math.max(64,Math.ceil(x.measureText(text).width)+16);t.height=64;
      x.font=font;x.textAlign='center';x.lineWidth=7;x.lineJoin='round';x.strokeStyle='#000';x.fillStyle='#fff';x.strokeText(text,t.width/2,48);x.fillText(text,t.width/2,48);
      label.material.map?.dispose();label.material.map=new THREE.CanvasTexture(t);label.material.map.minFilter=THREE.LinearFilter;label.material.needsUpdate=true;label.userData.aspect=t.width/64};
    const ring=mesh(new THREE.TorusGeometry(2.6,.16,8,48),new THREE.MeshBasicMaterial({color:'#b6f23a'}),g);ring.rotation.x=Math.PI/2;ring.position.y=.2;ring.visible=false;
    g.userData.ring=ring;g.userData.inner=inner;g.userData.pose();return g;
  }

  // The ball, patched so you can see it roll.
  const bc=document.createElement('canvas');bc.width=256;bc.height=128;const b2=bc.getContext('2d');b2.fillStyle='#fff';b2.fillRect(0,0,256,128);b2.fillStyle='#111';
  for(const [x,y] of [[20,64],[84,30],[84,98],[148,64],[212,30],[212,98],[128,4],[128,124]]){b2.beginPath();b2.arc(x,y,15,0,7);b2.fill()}
  const ball=mesh(new THREE.SphereGeometry(1.05,24,16),new THREE.MeshLambertMaterial({map:new THREE.CanvasTexture(bc)}));ball.position.y=1.05;

  // Offside line and recent passes.
  const offside=mesh(new THREE.PlaneGeometry(.5,68*S),new THREE.MeshBasicMaterial({color:'#ffe14d',transparent:true,opacity:.85}));offside.rotation.x=-Math.PI/2;offside.position.y=.1;
  const passes=new THREE.Group();scene.add(passes);let passKey='';
  function showPasses(list){const key=JSON.stringify(list);if(key===passKey)return;passKey=key;
    passes.children.slice().forEach(o=>{o.geometry.dispose();passes.remove(o)});
    for(const [x1,z1,x2,z2] of list){const geo=new THREE.BufferGeometry().setFromPoints([V(x1*S,.25,z1*S),V(x2*S,.25,z2*S)]),line=new THREE.Line(geo,new THREE.LineDashedMaterial({color:'#fff',dashSize:1.6,gapSize:1,transparent:true,opacity:.8}));line.computeLineDistances();passes.add(line)}}

  // Trails: a ribbon per mover, wider the faster it goes. points are newest first: [x, z, speed m/s, colour].
  const ribbons={};
  function trail(key,points,N,top){
    let m=ribbons[key];
    if(!m){const geo=new THREE.BufferGeometry(),idx=[];for(let i=1;i<N;i++){const n=i*2;idx.push(n-2,n-1,n,n,n-1,n+1)}
      geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*6),3));geo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(N*8),4));geo.setIndex(idx);
      m=ribbons[key]=mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide}));m.frustumCulled=false}
    m.visible=points.length>1;if(!m.visible)return;
    const pos=m.geometry.attributes.position,col=m.geometry.attributes.color,C=new THREE.Color();
    for(let j=0;j<N;j++){const i=Math.min(j,points.length-1),p=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],dx=a[0]-b[0],dz=a[1]-b[1],d=Math.hypot(dx,dz);
      const half=d<.02?0:(1.5+3*Math.min(1,p[2]/top))/2,nx=d?-dz/d*half:0,nz=d?dx/d*half:0,al=j<points.length?.8*(1-.8*j/(N-1)):0;C.set(p[3]);
      pos.setXYZ(j*2,p[0]*S+nx,.15,p[1]*S+nz);pos.setXYZ(j*2+1,p[0]*S-nx,.15,p[1]*S-nz);col.setXYZW(j*2,C.r,C.g,C.b,al);col.setXYZW(j*2+1,C.r,C.g,C.b,al)}
    pos.needsUpdate=col.needsUpdate=true;
  }
  const hideTrails=()=>Object.values(ribbons).forEach(m=>m.visible=false);

  // Camera: drag to orbit, wheel to zoom, glides after whatever it follows.
  let az=0,el=.65,dist=190,near=34,drag,moved=0,target=null,snap=false,then=performance.now(),zoom=190;
  const look=V(0,0,0),want=V(0,0,0),arrow=new THREE.Group();scene.add(arrow);arrow.visible=false;
  for(const [rad,col,order] of [[1.3,'#0d2418',10],[.95,'#b6f23a',11]]){const m=mesh(new THREE.ConeGeometry(rad,rad*1.7,3),new THREE.MeshBasicMaterial({color:col,depthTest:false,transparent:true}),arrow);m.rotation.x=Math.PI;m.renderOrder=order}
  function frame(now){
    const k=snap?1:1-Math.exp(-Math.max(0,now-then)/110);then=now;snap=false;
    const on=target&&target.object.visible;
    if(on)want.set(target.object.position.x,2,target.object.position.z);else if(!target)want.set(0,0,0);
    look.lerp(want,k);zoom+=((target?near:dist)-zoom)*k;
    cam.position.set(look.x+zoom*Math.cos(el)*Math.sin(az),look.y+zoom*Math.sin(el),look.z+zoom*Math.cos(el)*Math.cos(az));cam.lookAt(look);cam.updateMatrixWorld();
    arrow.visible=!!on;
    const size=3*Math.max(.45,Math.min(1,zoom/110));labels.forEach(l=>l.scale.set(size*l.userData.aspect,size,1));
    if(on){const p=target.object.position;arrow.position.set(p.x,target.height+Math.sin(now/160)*.5,p.z);arrow.rotation.y=now/600}
    arena.look({position:cam.position.clone().divide(bowl.scale)});r.render(scene,cam);api.onframe?.();
    requestAnimationFrame(frame);
  }
  box.onpointerdown=e=>{drag=[e.clientX,e.clientY];moved=0};
  addEventListener('pointerup',()=>drag=null);
  box.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag[0],dy=e.clientY-drag[1];moved+=Math.abs(dx)+Math.abs(dy);az-=dx*.006;el=Math.max(.08,Math.min(1.5,el+dy*.005));drag=[e.clientX,e.clientY]};
  box.onwheel=e=>{e.preventDefault();if(target)near=Math.max(18,Math.min(90,near+e.deltaY*.05));else dist=Math.max(60,Math.min(360,dist+e.deltaY*.18))};
  const size=()=>{const w=box.clientWidth,h=box.clientHeight;r.setSize(w,h);cam.aspect=w/h;cam.fov=w/h<1.4?64:40;cam.updateProjectionMatrix()};
  addEventListener('resize',size);size();
  const api={player,ball,nets,offside,showPasses,trail,hideTrails,board:arena.board,
    hit(e,list){if(moved>8)return -1;const b=r.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),cam);return list.findIndex(g=>g.visible&&ray.intersectObjects(g.userData.inner.children,true).length)},
    project(o,y){const v=V(o.position.x,y,o.position.z).applyMatrix4(cam.matrixWorldInverse),behind=v.z>0;v.applyMatrix4(cam.projectionMatrix);let px=behind?-v.x:v.x,py=behind?-v.y:v.y;
      const off=behind||Math.abs(px)>.94||Math.abs(py)>.94;if(off){const m=Math.max(Math.abs(px),Math.abs(py))||1;px*=.94/m;py*=.94/m}return{x:(px+1)/2*box.clientWidth,y:(1-py)/2*box.clientHeight,off}},
    view(a,e,d){az=a;el=e;dist=d;target=null},
    follow(object,height,distance){if(!target){az=0;el=.5;near=36}if(distance)near=distance;target={object,height}},
    snap(){snap=true}};
  requestAnimationFrame(frame);return api;
}
