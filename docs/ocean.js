(() => {
  'use strict';
  const header = document.querySelector('#header');
  if (!header || document.querySelector('#ocean-intro') || !/^\/(?:index\.html)?$/.test(location.pathname)) return;
  const intro = document.createElement('section');
  intro.id = 'ocean-intro';
  intro.setAttribute('aria-label','海洋手记');
  intro.innerHTML = `<div class="ocean-stage">
    <div class="ocean-photo" aria-hidden="true"><img src="/surface.webp" fetchpriority="high" alt=""></div>
    <div class="ocean-water" aria-hidden="true"><canvas class="ocean-art"></canvas></div>
    <div class="ocean-shade" aria-hidden="true"></div>
    <nav class="ocean-top" aria-label="博客导航"><a class="ocean-brand" href="/"><i class="ocean-mark" aria-hidden="true"></i><span></span></a><div class="ocean-menu"><a href="#header">文章</a><a href="/tag.html">搜索</a><a href="/rss.xml">RSS</a></div></nav>
    <div class="ocean-copy"><h1></h1><p></p></div>
    <div class="ocean-foot"><a class="ocean-dive" href="#header"><i aria-hidden="true"></i><span>向下潜入 · 阅读手记</span></a><div class="ocean-meter" aria-hidden="true"><span>0</span> m</div></div></div>`;
  intro.querySelector('h1').textContent = document.title;
  intro.querySelector('.ocean-brand span').textContent = document.title;
  intro.querySelector('.ocean-copy p').textContent = document.querySelector('meta[name=description]')?.content || '';
  const listTitle = document.createElement('h2');
  listTitle.textContent = '最新手记';
  header.querySelector('.title-left')?.append(listTitle);
  header.before(intro);
  document.body.classList.add('ocean-home');

  const stage = intro.firstElementChild;
  const photo = intro.querySelector('img');
  const water = intro.querySelector('.ocean-water');
  const copy = intro.querySelector('.ocean-copy');
  const meter = intro.querySelector('.ocean-meter span');
  const canvas = intro.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n, lo=0, hi=1) => Math.min(hi, Math.max(lo,n));
  let width, height, scale, active = true, frame = 0, last = -100, elapsed = 0;
  let progress = 0, pointerX = 0, pointerY = 0, gazeX = 0, gazeY = 0;
  let seed = 53;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const plankton = Array.from({length:110},()=>({x:random()*32-16,y:random()*16,z:2+random()*23,size:.006+random()*.022}));
  const rays = Array.from({length:17},()=>({x:random()*1.25-.15,offset:random()*2,span:.015+random()*.1}));
  // A triangulated manta wing and body. The same world-space mesh is used at three distances.
  const mesh = [], faces = [], rows = 20, cols = 12;
  for (let i=0;i<=rows;i++) {
    const u=i/rows*2-1, wing=Math.abs(u);
    const front = -.93+.52*wing+1.1*wing*wing;
    const back = .84+.30*Math.sin(wing*Math.PI)-.13*wing;
    for (let j=0;j<=cols;j++) {
      const v=j/cols;
      mesh.push({x:2.5*u, y:.32*Math.exp(-15*u*u)*Math.sin(Math.PI*v)+.10*(1-wing)*Math.sin(Math.PI*v),z:front+(back-front)*v,wing,v});
      if(i && j){const k=i*(cols+1)+j; faces.push([k-cols-2,k-cols-1,k],[k-cols-2,k,k-1]);}
    }
  }
  function project(x,y,z) {
    const zoom = Math.min(height*1.20,width*1.23);
    return [width*.5+(x-gazeX*.38)*zoom/z,height*.50-(y-gazeY*.22)*zoom/z,z];
  }
  function drawManta(cx,cy,cz,size,phase,time) {
    const flap=time*1.05+phase, yaw=-.58+.13*Math.sin(time*.19+phase), roll=-.28+.14*Math.sin(flap*.64);
    const ca=Math.cos(yaw),sa=Math.sin(yaw),cr=Math.cos(roll),sr=Math.sin(roll);
    function world(x,y,z) {
      const rx=x*cr-y*sr, ry=x*sr+y*cr;
      return project(cx+size*(rx*ca+z*sa),cy+size*(ry+.32*z),cz+size*(-rx*sa+z*ca));
    }
    const points = mesh.map(p=>world(p.x,p.y + .64*p.wing*p.wing*Math.sin(flap-1.7*p.wing-.45*p.v),p.z));
    const tail=world(0,0,.76),tip=world(.15*Math.sin(flap),-.18,3);
    ctx.strokeStyle='rgba(7,40,54,.85)';ctx.lineWidth=Math.max(1,height*size/cz*.022);
    ctx.beginPath();ctx.moveTo(tail[0],tail[1]);ctx.quadraticCurveTo((tip[0]+tail[0])/2,tip[1]+5,tip[0],tip[1]);ctx.stroke();
    const sorted = faces.map(ids=>({ids,z:points[ids[0]][2]+points[ids[1]][2]+points[ids[2]][2]})).sort((a,b)=>b.z-a.z);
    ctx.lineWidth=.65;
    for(const {ids:[a,b,c]} of sorted){
      const p=mesh[b], light=clamp(.18+.41*(1-p.v)+.24*Math.cos(flap-1.5*p.wing)*p.wing+.21*Math.exp(-18*p.x*p.x));
      const haze=clamp((cz-6)/36);
      ctx.fillStyle=ctx.strokeStyle=`rgb(${Math.round(7+light*22+haze*8)},${Math.round(38+light*48+haze*22)},${Math.round(54+light*46+haze*18)})`;
      ctx.beginPath();ctx.moveTo(points[a][0],points[a][1]);ctx.lineTo(points[b][0],points[b][1]);ctx.lineTo(points[c][0],points[c][1]);ctx.closePath();ctx.fill();ctx.stroke();
    }
  }
  function underwater(time,depth) {
    if(!ctx)return;
    ctx.clearRect(0,0,width,height);
    // Shafts fan out from the water surface. Their spread changes with camera depth.
    ctx.save();ctx.globalCompositeOperation='screen';
    for(const ray of rays){
      const x=(ray.x+Math.sin(time*.14+ray.offset)*.022)*width;
      const end=x+(ray.x-.73)*height*.68, spread=width*ray.span;
      const light=ctx.createLinearGradient(0,0,0,height*.97);
      light.addColorStop(0,'rgba(183,246,234,.13)');light.addColorStop(1,'rgba(80,177,198,0)');
      ctx.fillStyle=light;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+spread*.35,0);ctx.lineTo(end+spread,height);ctx.lineTo(end,height);ctx.fill();
    }
    ctx.restore();
    const dive=clamp((depth-.15)/.85);
    drawManta(-3.6+Math.sin(time*.16),2.6-dive*2.3,14-dive*2,.86,2,time);
    drawManta(2.6+.5*Math.cos(time*.14),2.4-dive*3,10-dive*2,1.1,.3,time);
    drawManta(.15+.70*Math.sin(time*.16),.65+(dive-.5)*2.7,7.9-dive*2,1.03,3,time);
    for(const p of plankton){
      const y=((p.y+time*.13+dive*3.5)%16)-8;
      const pos=project(p.x+.06*Math.sin(time+p.z),y,p.z);
      const r=clamp(p.size*height/p.z,.55,5);
      ctx.beginPath();ctx.arc(pos[0],pos[1],r,0,Math.PI*2);
      ctx.strokeStyle=`rgba(199,246,246,${.12+.24/p.z})`;ctx.stroke();
      ctx.fillStyle='rgba(200,252,245,.22)';ctx.fillRect(pos[0]-r*.35,pos[1]-r*.7,r*.58,r*.36);
    }
    const shade=ctx.createLinearGradient(0,0,0,height);
    shade.addColorStop(0,'rgba(1,17,38,0)');shade.addColorStop(1,`rgba(1,17,38,${.12+dive*.28})`);
    ctx.fillStyle=shade;ctx.fillRect(0,0,width,height);
  }
  function draw(now) {
    frame=0;
    if(!active||document.hidden)return;
    const still=motion.matches;
    if(now-last<32&&!still){queue();return;}
    if(!still)elapsed+=Math.min(.08,(now-last)/1000);
    last=now;
    gazeX+=(pointerX-gazeX)*.08;gazeY+=(pointerY-gazeY)*.08;
    const t=still?0:elapsed;
    photo.style.transform=`translate3d(${gazeX*4}px,${-progress*height*.14+Math.sin(t*.23)*1.6}px,0) scale(${1.07+progress*.19})`;
    copy.style.transform=`translateY(${-progress*height*.18}px)`;
    copy.style.opacity=String(clamp(1-progress*2.2));
    meter.textContent=String(Math.round(progress*30));
    const line=112-clamp(progress/.74)*128;
    const edge=[];
    for(let i=0;i<=48;i++){
      const x=i/48;
      const y=line+1.55*Math.sin(x*11+t*.72)+.7*Math.sin(x*24-t*.61)+.25*Math.sin(x*57+t*1.4);
      edge.push(`${(x*100).toFixed(2)}% ${y.toFixed(2)}%`);
    }
    water.style.clipPath=`polygon(${edge.join(',')},100% 100%,0% 100%)`;
    if(line<102)underwater(t,progress);
    if(!still)queue();
  }
  function queue(){if(!frame&&active&&!document.hidden)frame=requestAnimationFrame(draw);}
  function update(){const distance=intro.offsetHeight-stage.offsetHeight;progress=distance>0?clamp(-intro.getBoundingClientRect().top/distance):0;queue();}
  function resize(){width=stage.clientWidth;height=stage.clientHeight;scale=Math.min(1.5,devicePixelRatio||1);canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);ctx?.setTransform(scale,0,0,scale,0,0);update();}
  stage.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){pointerX=e.clientX/width*2-1;pointerY=e.clientY/height*2-1;}});
  stage.addEventListener('pointerleave',()=>{pointerX=0;pointerY=0;});
  window.addEventListener('scroll',update,{passive:true});window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',queue);motion.addEventListener('change',resize);
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{active=entry.isIntersecting;queue();}).observe(intro);
  resize();
})();
