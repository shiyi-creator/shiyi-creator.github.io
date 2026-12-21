import * as T from 'three';
import { buildRoom } from './model.js';

const head=document.querySelector('#header');
if(head&&!document.querySelector('#house')&&/^\/(?:index\.html)?$/.test(location.pathname)) init();

function init(){
  const home=document.createElement('section');home.id='house';home.setAttribute('aria-label','互动阅读小屋');
  home.innerHTML=`<nav class="house-head" aria-label="小屋导航"><a class="house-brand" href="/"><i aria-hidden="true"></i><span></span></a><div class="house-nav"><a href="#header">文章</a><a href="/tag.html">搜索</a><button class="house-plain help">玩法</button></div></nav>
  <div class="house-intro"><h1>潮汐书屋</h1><p>和小猫一起，把散落的书签找回来。</p></div>
  <div class="house-view"><canvas tabindex="0" aria-label="互动小屋。点击地板移动，或用方向键行走，E 与最近物件互动。"></canvas><div class="house-spots"></div></div>
  <div class="house-status"><div><div class="house-progress"><span class="house-stamps"></span><button class="house-replay" hidden>再玩一次</button></div><p role="status">点地板让小猫走动，点物件探索。</p></div><div class="house-tools"><button class="round-btn left" aria-label="向左旋转视角" title="向左旋转视角">↶</button><button class="round-btn right" aria-label="向右旋转视角" title="向右旋转视角">↷</button><button class="round-btn light" aria-label="切换昼夜"></button></div></div>
  <dialog><header><h2></h2><button autofocus aria-label="关闭">关闭</button></header><div class="house-detail"></div></dialog>`;
  head.before(home);document.body.classList.add('house-home');
  const get=s=>home.querySelector(s), view=get('.house-view'), canvas=get('canvas'), dialog=get('dialog'), detail=get('.house-detail'), message=get('[role=status]');
  get('.house-brand span').textContent=document.title;
  const listHeading=document.createElement('h2');
  listHeading.textContent='书架上的文章';
  head.querySelector('.title-left')?.append(listHeading);
  function popup(title){get('dialog h2').textContent=title;detail.replaceChildren();if(!dialog.open)dialog.showModal();}
  function paragraph(text){const p=document.createElement('p');p.textContent=text;detail.append(p);}
  get('dialog button').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();}};
  get('.help').onclick=()=>{popup('怎么玩');paragraph('点地板移动小猫，点书架、绿植或唱机，小猫会走过去互动。三处各藏着一枚书签，集齐后会点亮星灯。');paragraph('拖动画面或点击旋转按钮调整视角。键盘可用 WASD 或方向键移动，E 互动，Esc 关闭弹窗。窗户可以切换昼夜。');};
  let saved={};
  try{saved=JSON.parse(localStorage.getItem('paper-reading-room-v1')||'{}')||{};}catch{}
  const marks=new Set((Array.isArray(saved.marks)?saved.marks:[]).filter(s=>['books','plant','music'].includes(s)));
  let night=!!saved.night;
  function persist(){try{localStorage.setItem('paper-reading-room-v1',JSON.stringify({marks:[...marks],night}));}catch{}}
  function count(){const complete=marks.size===3;get('.house-stamps').textContent=complete?'星灯已点亮 · 3 / 3':'书签　'+marks.size+' / 3';get('.house-replay').hidden=!complete;get('.house-intro p').textContent=complete?'星灯亮了，挑一本手记慢慢读。':'和小猫一起，把散落的书签找回来。';for(const b of home.querySelectorAll('.house-spot'))b.classList.toggle('found',marks.has(b.dataset.item));}
  count();
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-8,8,6,-6,.1,80),obj=buildRoom(scene);
  const hemi=new T.HemisphereLight(0xfff3dc,0xd2af90,1.9),sun=new T.DirectionalLight(0xffe8c6,2.0);scene.add(hemi,sun);
  sun.position.set(2,8,5);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.2,far:23});sun.shadow.normalBias=.025;
  const star=new T.Group();scene.add(star);
  for(let i=0;i<11;i++){
    const led=new T.Mesh(new T.SphereGeometry(.055,8,5),new T.MeshBasicMaterial({color:i%2?0xffda88:0xfff1bf}));
    led.position.set(-3.9+i*.75,3.48-.24*Math.sin(i/10*Math.PI),-3.27);star.add(led);
  }
  const bulb=new T.PointLight(0xffc37c,5,7);bulb.position.set(-3.65,1.73,2.55);scene.add(bulb);
  let renderer,soft;
  try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(1.6,devicePixelRatio||1));}
  catch{soft=softwareRenderer(canvas,scene,camera);}
  let width,height,yaw=.69,progressTime=0,active=true,dirty=true,frame=0,last=0;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function lighting(){
    home.classList.toggle('night',night);hemi.intensity=night?1.37:1.85;hemi.color.set(night?0xc8dcff:0xfff7e5);
    sun.intensity=night?1.08:1.72;sun.color.set(night?0xbfd1ff:0xffead3);bulb.intensity=night?5.5:.5;
    obj.sky.material.color.set(night?'#35516b':'#8dc9cb');obj.sun.material.color.set(night?'#ebe0b8':'#ffdf9d');
    get('.light').textContent=night?'天亮':'入夜';get('.light').setAttribute('aria-label',night?'切换到白天':'切换到夜晚');
    obj.blossoms.visible=marks.has('plant');star.visible=marks.size===3;dirty=true;
  }
  lighting();
  function toggleNight(){night=!night;lighting();persist();message.textContent=night?'夜色落下，落地灯亮了。':'窗外天亮了。';queue();}
  get('.light').onclick=toggleNight;
  const spots=[
    {id:'books',name:'书架',point:[-2.6,2.70,-2.83],to:[-2.5,-1.92]},
    {id:'music',name:'唱机',point:[3.0,1.39,-2.6],to:[2.86,-1.9]},
    {id:'plant',name:'绿植',point:[3.18,1.62,.48],to:[2.50,.57]},
    {id:'window',name:'窗户',point:[.46,3.31,-3.19],to:[.46,-1.95]}
  ];
  for(const spot of spots){
    spot.pos=new T.Vector3(...spot.point);const b=document.createElement('button');b.className='house-spot';b.textContent=spot.name;b.dataset.item=spot.id;b.setAttribute('aria-label',spot.name);b.classList.toggle('found',marks.has(spot.id));b.onclick=()=>visit(spot);get('.house-spots').append(b);spot.button=b;
  }
  function resize(){
    width=view.clientWidth;height=view.clientHeight;const aspect=width/height;
    const span=Math.max(9.8,12.3/aspect);
    Object.assign(camera,{left:-span*aspect/2,right:span*aspect/2,top:span/2,bottom:-span/2});camera.updateProjectionMatrix();
    renderer?.setSize(width,height,false);soft?.resize(width,height);orient();
  }
  function orient(){
    const elevation=.54,lookHeight=1.65;
    camera.position.set(Math.sin(yaw)*15,lookHeight+Math.tan(elevation)*15,Math.cos(yaw)*15);
    camera.lookAt(0,lookHeight,0);camera.updateMatrixWorld();dirty=true;
    for(const s of spots){const v=s.pos.clone().project(camera);s.button.style.left=(v.x*.5+.5)*width+'px';s.button.style.top=(-v.y*.5+.5)*height+'px';}
    queue();
  }
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function turn(d){yaw=clamp(yaw+d,.26,1.12);orient();}
  get('.left').onclick=()=>turn(-.16);get('.right').onclick=()=>turn(.16);
  const blocks=[[-3.97,-1.36,-3.4,-2.12],[-1.0,1.80,-3.4,-2.12],[1.95,4.0,-3.4,-2.08],[-4.02,-1.97,-.52,1.68],[-1.85,-.46,-.55,.88],[2.63,3.77,-.13,1.13],[-4.03,-3.18,2.07,2.99]];
  function clear(x,z){return x>=-3.94&&x<=3.95&&z>=-3.1&&z<=3.15&&!blocks.some(([l,r,b,f])=>x>l&&x<r&&z>b&&z<f);}
  // A grid path avoids furniture when walking from one hotspot to another.
  const cell=.25,nx=32,nz=25;
  const gridPos=i=>[i%nx*cell-3.85,Math.floor(i/nx)*cell-2.95];
  const free=Array.from({length:nx*nz},(_,i)=>clear(...gridPos(i)));
  function closest(x,z){let best=0,dist=Infinity;for(let i=0;i<free.length;i++)if(free[i]){const [px,pz]=gridPos(i),d=(px-x)**2+(pz-z)**2;if(d<dist){dist=d;best=i;}}return best;}
  let route=[],pending=null;
  function walkTo(x,z,spot){
    const start=closest(obj.cat.position.x,obj.cat.position.z),end=closest(x,z),q=[start],parent=new Map([[start,-1]]);
    for(let i=0;i<q.length&&!parent.has(end);i++){
      const id=q[i];for(const next of [id-1,id+1,id-nx,id+nx]){
        if(!free[next]||parent.has(next)||Math.abs(next%nx-id%nx)>1)continue;
        parent.set(next,id);q.push(next);
      }
    }
    if(!parent.has(end)){message.textContent='那边有家具挡着，换个落脚处吧。';return;}
    route=[];for(let k=end;k!==start;k=parent.get(k))route.push(gridPos(k));route.reverse();pending=spot;
    if(!route.length&&pending){pending=null;interact(spot);}queue();
  }
  let audio=null,music=false,timer=null,note=0;
  function silence(){music=false;clearInterval(timer);timer=null;if(audio?.state==='running')audio.suspend().catch(()=>{});}
  get('.house-replay').onclick=()=>{marks.clear();route=[];pending=null;silence();obj.cat.position.set(.45,.13,1.65);obj.cat.rotation.y=-2.58;count();lighting();persist();message.textContent='新一轮开始，点屋里的物件寻找书签。';queue();};
  function chime(){
    if(!audio||audio.state!=='running')return;
    const now=audio.currentTime,osc=audio.createOscillator(),amp=audio.createGain(),song=[261.63,329.63,392,523.25,440,392,329.63,293.66];
    osc.type='sine';osc.frequency.value=song[note++%song.length];amp.gain.setValueAtTime(.001,now);amp.gain.exponentialRampToValueAtTime(.060,now+.025);amp.gain.exponentialRampToValueAtTime(.001,now+.65);osc.connect(amp).connect(audio.destination);osc.start(now);osc.stop(now+.67);
  }
  function armAudio(){try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{});}catch{}}
  function visit(s){if(s.id==='music'&&!music)armAudio();message.textContent='小猫正走向'+s.name+'…';walkTo(...s.to,s);}
  function interact(s){
    if(!s)return;if(s.id==='window'){toggleNight();return;}
    const fresh=!marks.has(s.id);marks.add(s.id);persist();count();lighting();
    if(s.id==='books'){
      popup('书架上的手记');
      const links=document.querySelectorAll('#content .SideNav-item');
      for(const item of links){const a=document.createElement('a');a.href=item.href;a.textContent=item.querySelector('.listTitle')?.textContent||item.textContent;detail.append(a);}
      if(!links.length){const a=document.createElement('a');a.href='/tag.html';a.textContent='查看文章归档';detail.append(a);}
      message.textContent=fresh?'翻开书，发现一枚书签。':'书架已经打开。';
    }
    if(s.id==='plant'){message.textContent=fresh?'浇过水，花开了！花盆旁藏着一枚书签。':'小花还在盛开，今天的水已经浇过了。';}
    if(s.id==='music'){if(music){silence();message.textContent='唱机停下了。';}else if(audio){music=true;chime();timer=setInterval(chime,540);message.textContent=fresh?'唱片开始转动，唱片套里有一枚书签。':'唱机在播放。再次互动可以关闭。';}else{message.textContent='唱片套里藏着一枚书签。';}}
    if(fresh&&marks.size===3)message.textContent+=' 三枚书签集齐，窗边的星灯亮了。';queue();
  }
  const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-.12),hit=new T.Vector3();
  function floorAt(e){const rect=canvas.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/width*2-1,1-(e.clientY-rect.top)/height*2),camera);return ray.ray.intersectPlane(plane,hit);}
  let drag=null;
  canvas.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;canvas.focus({preventScroll:true});drag={id:e.pointerId,x:e.clientX,y:e.clientY,angle:yaw,moved:false};canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>6)drag.moved=true;if(drag.moved){yaw=clamp(drag.angle-dx*.006,.26,1.12);orient();}};
  canvas.onpointerup=e=>{
    if(!drag)return;const click=!drag.moved;drag=null;if(!click)return;
    const p=floorAt(e);if(!p)return;
    const furniture=[obj.bookcase,obj.plant,obj.player,obj.windowGroup],hits=ray.intersectObjects(furniture,true);
    if(hits.length){let target=hits[0].object;while(target&&!furniture.includes(target))target=target.parent;const byObj=new Map([[obj.bookcase,spots[0]],[obj.player,spots[1]],[obj.plant,spots[2]],[obj.windowGroup,spots[3]]]);if(byObj.has(target)){visit(byObj.get(target));return;}}
    if(clear(p.x,p.z)){walkTo(p.x,p.z,null);message.textContent='小猫正在屋里散步。';}
  };
  canvas.onpointercancel=()=>{drag=null;};
  const keys=new Set(),moveKeys=['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright'];
  canvas.onkeydown=e=>{const k=e.key.toLowerCase();if(moveKeys.includes(k)){e.preventDefault();route=[];pending=null;keys.add(k);queue();}if(k==='e'&&!e.repeat){const s=spots.reduce((a,b)=>distance(a)<distance(b)?a:b);if(distance(s)<1.1){if(s.id==='music')armAudio();interact(s);}else message.textContent='请先走到物件旁边，再按 E。';}};
  function distance(s){return Math.hypot(obj.cat.position.x-s.to[0],obj.cat.position.z-s.to[1]);}
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));canvas.onblur=()=>keys.clear();
  function advance(dt){let dx=0,dz=0,amount=dt*3.8;
    if(keys.size){
      const forward=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown')),side=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
      dx=side*Math.cos(yaw)-forward*Math.sin(yaw);dz=-forward*Math.cos(yaw)-side*Math.sin(yaw);
    }else if(route.length){dx=route[0][0]-obj.cat.position.x;dz=route[0][1]-obj.cat.position.z;
      const dist=Math.hypot(dx,dz);if(dist<=amount){amount=dist;route.shift();}
    }
    const n=Math.hypot(dx,dz);if(n>.0001){dx=dx/n*amount;dz=dz/n*amount;
      if(clear(obj.cat.position.x+dx,obj.cat.position.z))obj.cat.position.x+=dx;
      if(clear(obj.cat.position.x,obj.cat.position.z+dz))obj.cat.position.z+=dz;
      obj.cat.rotation.y=Math.atan2(-dx,-dz);dirty=true;
    }
    obj.cat.position.y=.12+(n&&!reduce.matches?Math.abs(Math.sin(progressTime*13))*.045:0);
    if(!route.length&&pending){const s=pending;pending=null;interact(s);}
  }
  function queue(){if(!frame&&active&&!document.hidden)frame=requestAnimationFrame(loop);}
  function loop(now){frame=0;if(!active||document.hidden)return;
    if(now-last<(soft?70:26)){queue();return;}const dt=Math.min(.5,(now-last)/1000);last=now;progressTime+=dt;
    const steps=Math.max(1,Math.ceil(dt/.035));for(let i=0;i<steps;i++)advance(dt/steps);if(!reduce.matches)obj.tail.rotation.z=Math.sin(progressTime*2)*.20;
    if(!soft||dirty||keys.size||route.length){if(renderer)renderer.render(scene,camera);else soft.draw(night);dirty=false;}
    if(route.length||keys.size||(!reduce.matches&&!soft))queue();
  }
  new ResizeObserver(resize).observe(view);new IntersectionObserver(([entry])=>{active=entry.isIntersecting;if(!active){keys.clear();silence();}else{dirty=true;queue();}}).observe(home);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();silence();}else queue();});
  resize();
}

// CPU fallback projects the same scene geometry on devices without WebGL.
function softwareRenderer(original,scene,camera){
  let ctx=original.getContext('2d');if(!ctx){const note=document.createElement('p');note.textContent='可点击物件标签探索小屋，或从文章入口阅读。';original.after(note);}
  let w=0,h=0;const vec=new T.Vector3(),normal=new T.Vector3(),light=new T.Vector3(.4,.85,.55).normalize(),nm=new T.Matrix3(),mat=new T.Matrix4();
  return {resize(width,height){w=width;h=height;original.width=w;original.height=h;},draw(night){if(!ctx)return;scene.updateMatrixWorld();const faces=[];
    scene.traverseVisible(m=>{if(!m.isMesh)return;const geo=m.geometry,p=geo.attributes.position,idx=geo.index?.array,n=geo.attributes.normal;
      mat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(m.matrixWorld);nm.getNormalMatrix(m.matrixWorld);
      const xy=[];for(let j=0;j<p.count;j++){vec.fromBufferAttribute(p,j).applyMatrix4(mat);xy.push([(vec.x*.5+.5)*w,(.5-vec.y*.5)*h,vec.z]);}
      const rgb=m.material.color.clone().convertLinearToSRGB();const count=idx?idx.length:p.count;
      for(let i=0;i<count;i+=3){const a=idx?idx[i]:i,b=idx?idx[i+1]:i+1,c=idx?idx[i+2]:i+2,A=xy[a],B=xy[b],C=xy[c];
        if((B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0])>=0)continue;
        normal.fromBufferAttribute(n,a).applyNormalMatrix(nm);
        const lit=(.71+.29*Math.max(0,normal.dot(light)))*(night?.73:1);
        faces.push({A,B,C,z:A[2]+B[2]+C[2],color:`rgb(${Math.round(rgb.r*lit*255)},${Math.round(rgb.g*lit*255)},${Math.round(rgb.b*lit*255)})`});
      }
    });
    faces.sort((a,b)=>b.z-a.z);ctx.clearRect(0,0,w,h);ctx.lineWidth=.6;
    for(const {A,B,C,color} of faces){ctx.beginPath();ctx.moveTo(A[0],A[1]);ctx.lineTo(B[0],B[1]);ctx.lineTo(C[0],C[1]);ctx.closePath();ctx.fillStyle=ctx.strokeStyle=color;ctx.fill();ctx.stroke();}
  }};
}

