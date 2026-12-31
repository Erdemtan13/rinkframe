// Ribbons on the ice behind every player and the puck: the faster it moves, the wider the ribbon.
// Built from the recorded frames, so they stay correct when paused or scrubbing.
function createTrails(scene){
  const STEP=.5,PLAYER=16,PUCK=40;           // history in frames (about 10 per second)
  const MIN=1.8,MAX=5.5,TOP=70;                // width in feet; TOP is the speed (ft/s) that reaches MAX
  const meshes={};
  const make=N=>{
    const g=new THREE.BufferGeometry(),index=[];
    for(let i=1;i<N;i++){const n=i*2;index.push(n-2,n-1,n,n,n-1,n+1)}
    g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*6),3));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(N*8),4));g.setIndex(index);
    const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide}));m.frustumCulled=false;scene.add(m);return m;
  };
  // Position of one entity at a fractional frame, or null if it wasn't recorded.
  const at=(F,key,t,smooth)=>{const i=Math.floor(t),a=F[i]?.onIce[key];if(a?.x==null)return null;const b=F[i+1]?.onIce[key],k=smooth?t-i:0;
    return{x:(a.x+((b?.x??a.x)-a.x)*k)/12-100,z:(a.y+((b?.y??a.y)-a.y)*k)/12-42.5,s:(F[i].timeStamp+((F[i+1]?.timeStamp??F[i].timeStamp)-F[i].timeStamp)*(t-i))/10}};
  return {draw(F,t,show,smooth,colorOf,visible){
    Object.values(meshes).forEach(m=>m.visible=false);if(!show)return;
    if(!smooth)t=Math.floor(t);
    for(const [key,o] of Object.entries(F[Math.floor(t)].onIce)){
      if(visible&&!visible(o))continue; // slow-mo declutter: puck always passes
      // Newest first; stop where the recording has a gap.
      const N=(o.playerId?PLAYER:PUCK)/STEP+1,pts=[];for(let j=0;j<N;j++){const time=t-j*STEP;if(time<0)break;const p=at(F,key,time,true);if(!p)break;pts.push(p)}
      if(pts.length<2)continue;
      // Speed at each point, averaged over neighbours so the width doesn't flicker.
      const speed=pts.map((_,j)=>{const a=pts[Math.max(0,j-2)],b=pts[Math.min(pts.length-1,j+2)],dt=a.s-b.s;return dt>0?Math.hypot(a.x-b.x,a.z-b.z)/dt:0});
      const m=meshes[key]||=make(N),pos=m.geometry.attributes.position,col=m.geometry.attributes.color,c=new THREE.Color();
      for(let j=0;j<N;j++){
        const i=Math.min(j,pts.length-1);c.set(colorOf(o,Math.max(0,Math.round(t-i*STEP))));
        const p=pts[i],a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)];
        const dx=a.x-b.x,dz=a.z-b.z,d=Math.hypot(dx,dz),half=d<.05?0:(MIN+(MAX-MIN)*Math.min(1,speed[i]/TOP))/2;
        const nx=d?-dz/d*half:0,nz=d?dx/d*half:0,alpha=j<pts.length?.85*(1-.8*j/(N-1)):0;
        pos.setXYZ(j*2,p.x+nx,.12,p.z+nz);pos.setXYZ(j*2+1,p.x-nx,.12,p.z-nz);
        col.setXYZW(j*2,c.r,c.g,c.b,alpha);col.setXYZW(j*2+1,c.r,c.g,c.b,alpha);
      }
      pos.needsUpdate=col.needsUpdate=true;m.visible=true;
    }
  }};
}
