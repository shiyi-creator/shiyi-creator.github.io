import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Batch static furniture by material and parent, preserving interaction groups.
function batchRoom(group, exclude) {
  const batches=new Map();
  for(const child of [...group.children]){
    if(exclude.has(child))continue;
    if(child.isGroup){batchRoom(child,exclude);continue;}
    if(!child.isMesh)continue;
    const list=batches.get(child.material)||[];
    list.push(child);batches.set(child.material,list);
  }
  for(const [material,parts] of batches){
    if(parts.length<2)continue;
    const geometries=parts.map(part=>{
      part.updateMatrix();
      const geometry=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone();
      return geometry.applyMatrix4(part.matrix);
    });
    const joined=mergeGeometries(geometries);
    if(joined){
      const mesh=new T.Mesh(joined,material);
      mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
      for(const part of parts)group.remove(part);
    }
    for(const geo of geometries)geo.dispose();
  }
}
export function buildRoom(scene) {
  const materials=new Map(), geometries=new Map();
  function material(color){if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.86}));return materials.get(color);}
  function geometry(key,make){if(!geometries.has(key))geometries.set(key,make());return geometries.get(key);}
  const group=(parent=scene)=>{const g=new T.Group();parent.add(g);return g;};
  function shape(geo,color,x,y,z,parent=scene){const mesh=new T.Mesh(geo,material(color));mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
  const cube=geometry('box',()=>new T.BoxGeometry());
  const sphere=geometry('sphere',()=>new T.SphereGeometry(1,12,8));
  function box(x,y,z,w,h,d,col,parent=scene,r=0){
    if(r)return shape(geometry([w,h,d,r].join(','),()=>new RoundedBoxGeometry(w,h,d,1,r)),col,x,y,z,parent);
    const s=shape(cube,col,x,y,z,parent);s.scale.set(w,h,d);return s;
  }
  function ball(x,y,z,w,h,d,col,parent=scene){const s=shape(sphere,col,x,y,z,parent);s.scale.set(w,h,d);return s;}
  function tube(x,y,z,top,base,h,col,parent=scene,n=16){
    return shape(geometry(['c',top,base,h,n].join(','),()=>new T.CylinderGeometry(top,base,h,n)),col,x,y,z,parent);
  }
  const wood='#a56744',walnut='#74462f',oak='#d5a26d', cream='#f9e9cb',teal='#387e77',leaf='#467c53';
  const palette=['#d76b50','#527e85','#e8b568','#ece0be','#6f8d66','#956a66'];
  function book(x,y,z,w,h,d,c,parent=scene){
    box(x,y+h/2,z,w,h,d,c,parent);
    box(x,y+h*.72,z+d/2+.004,w*.64,.025,.009,'#e9d394',parent);
    box(x,y+h*.18,z+d/2+.004,w*.7,.018,.009,'#d4bb88',parent);
  }
  // A cutaway room on a dark rim, with alternating joints in the floorboards.
  box(0,-.40,0,8.85,.28,7.18,'#344e4a',scene,.10);
  box(0,-.19,0,8.75,.26,7.08,oak,scene,.07);
  const stains=['#d7ac7d','#dfb88a','#d3a574','#deb080','#e2b98c'];
  for(let row=0;row<14;row++){
    const cuts=row%2?[-4.3,-3.18,-1.03,1.12,3.27,4.3]:[-4.3,-2.15,0,2.15,4.3];
    for(let j=1;j<cuts.length;j++)box((cuts[j-1]+cuts[j])/2,-.028,-3.25+row*.50,cuts[j]-cuts[j-1]-.018,.075,.488,stains[(row*3+j)%5]);
  }
  box(0,1.9,-3.47,8.72,3.82,.16,'#a9c6b5');
  box(-4.32,1.9,0,.16,3.82,7.07,'#f4dbc2');
  box(0,3.83,-3.47,8.83,.12,.23,oak);box(-4.32,3.83,0,.23,.12,7.12,oak);
  box(0,.31,-3.35,8.6,.61,.10,'#759b88');box(-4.20,.31,0,.10,.61,6.98,'#d4ae8e');
  box(0,.64,-3.31,8.6,.07,.15,cream);box(-4.17,.64,0,.15,.07,7,cream);
  for(let x=-4;x<4.3;x+=.55)box(x,.3,-3.28,.035,.54,.03,'#8cae99');
  // Window and a miniature landscape behind the glazing.
  const windowGroup=group();windowGroup.position.set(.42,2.45,-3.28);
  box(0,0,0,3.15,2.03,.12,walnut,windowGroup);
  const sky=box(0,0,.075,2.95,1.84,.04,'#8dc9cb',windowGroup);
  const sun=ball(.80,.42,.13,.23,.23,.035,'#ffdf9d',windowGroup);
  for(const [x,y,r,c] of [[-.78,-.62,.60,'#659e91'],[.19,-.63,.48,'#76a89a'],[.88,-.70,.47,'#84ab92']]){
    ball(x,y,.12,r,.34,.04,c,windowGroup);
  }
  box(0,0,.19,.09,1.85,.10,cream,windowGroup);box(0,-.03,.19,2.96,.085,.10,cream,windowGroup);
  box(0,-1.02,.12,3.43,.12,.54,oak,windowGroup);
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){const curtain=box(side*(1.39-i*.09),.10,.24+i*.015,.16,1.96,.12,i%2?'#e4bb84':'#f9d8a1',windowGroup,.045);curtain.rotation.z=side*-.055;}
    box(side*1.31,-.26,.37,.43,.09,.09,'#a3704f',windowGroup);
  }
  box(0,1.09,.2,3.63,.065,.08,walnut,windowGroup);
  // Bookcase with brass library labels.
  const shelf=group();shelf.position.set(-2.62,0,-2.84);
  box(0,1.32,-.22,2.05,2.55,.13,'#905b3c',shelf);
  for(const x of [-1.02,1.02])box(x,1.33,0,.12,2.64,.78,oak,shelf);
  for(const y of [.13,.91,1.68,2.54])box(0,y,0,2.18,.12,.81,oak,shelf);
  for(let row=0;row<3;row++)for(let j=0;j<8;j++){
    const h=.36+((j*7+row*5)%9)*.033,x=-.85+j*.205;
    book(x,.20+row*.775,.08,.15+(j%2)*.03,h,.45,palette[(j+row*3)%6],shelf);
  }
  box(0,2.56,.421,.47,.075,.02,'#c9984b',shelf);
  // Woven rug, an armchair and a low round table.
  box(-.46,.04,.40,3.95,.045,2.67,'#b06349',scene,.025);
  box(-.46,.07,.40,3.70,.025,2.43,'#e4bd8d');
  box(-.46,.09,.40,3.56,.018,2.29,'#c17b5b');
  for(let j=-2;j<=2;j++){const motif=box(-.46+j*.53,.104,.40,.30,.012,.30,'#e6bc8a');motif.rotation.y=Math.PI/4;}
  for(let j=0;j<21;j++)for(const s of [-1,1])box(-2.29+j*.18,.043,.40+s*1.37,.035,.025,.12,cream);
  const chair=group();chair.position.set(-3.02,0,.53);chair.rotation.y=.55;
  for(const x of [-.62,.62])for(const z of [-.52,.52])tube(x,.23,z,.095,.075,.45,walnut,chair);
  box(0,.46,0,1.62,.44,1.43,teal,chair,.12);box(0,.72,.10,1.36,.22,1.08,'#71a199',chair,.095);
  box(0,1.08,-.58,1.57,1.15,.28,'#5a918a',chair,.13);
  for(const x of [-.76,.76])box(x,.87,0,.24,.52,1.37,teal,chair,.11);
  const pillow=box(.08,1.1,-.33,.59,.55,.24,'#edbc7e',chair,.09);pillow.rotation.z=.14;
  const table=group();table.position.set(-1.16,0,.16);
  tube(0,.62,0,.57,.58,.12,oak,table);for(const x of [-.34,.34])for(const z of [-.29,.29])tube(x,.29,z,.035,.065,.58,walnut,table);
  const notebook=box(-.12,.72,.03,.44,.065,.31,cream,table);notebook.rotation.y=.2;
  tube(.24,.78,-.11,.092,.07,.17,'#d37352',table);tube(.24,.871,-.11,.07,.07,.008,'#503829',table);
  // Record cabinet with a turntable, spindle, tonearm and grille.
  const player=group();player.position.set(2.97,0,-2.62);
  box(0,.64,0,1.68,.93,.84,wood,player,.06);
  for(const x of [-.63,.63])for(const z of [-.27,.27])tube(x,.16,z,.06,.047,.32,walnut,player);
  box(-.24,.61,.432,.94,.54,.025,'#785e45',player);
  for(let i=0;i<12;i++)box(-.66+i*.077,.61,.455,.025,.5,.018,'#b99162',player);
  for(const y of [.48,.74])ball(.53,y,.445,.075,.075,.035,'#d4b478',player);
  box(0,1.16,0,1.40,.13,.67,'#ead0a4',player,.035);
  const record=tube(-.15,1.246,0,.27,.27,.025,'#263c40',player,32);
  tube(-.15,1.266,0,.09,.09,.014,'#c88464',player);box(.25,1.27,-.06,.05,.05,.33,'#666251',player).rotation.y=.42;
  // Plants with individually tilted leaves, flowers only appear after watering.
  const pot=group();pot.position.set(3.18,0,.51);
  tube(0,.35,0,.42,.28,.66,'#bf7256',pot);tube(0,.67,0,.45,.44,.11,'#dc8a65',pot);
  tube(0,.73,0,.39,.39,.03,'#49372c',pot);const blossoms=group(pot);
  for(let i=0;i<9;i++){
    const a=i*2.4,r=.18+i%3*.07,y=.97+i%4*.14;
    const sprig=ball(Math.cos(a)*r,y,Math.sin(a)*r,.15,.45,.10,i%2?leaf:'#78a875',pot);
    sprig.rotation.z=-Math.cos(a)*.58;sprig.rotation.x=Math.sin(a)*.58;
    if(i%2===0)ball(Math.cos(a)*r,y+.34,Math.sin(a)*r,.12,.12,.12,'#f4b86c',blossoms);
  }
  // Framed print on the side wall, a floor lamp, and a desk beneath the window.
  box(-4.17,2.09,.64,.10,1.48,1.15,wood);box(-4.10,2.09,.64,.04,1.32,1.00,cream);
  ball(-4.06,2.38,.60,.03,.20,.20,'#d67f55');ball(-4.05,1.88,.6,.03,.18,.43,'#71978a');
  const lamp=group();lamp.position.set(-3.65,0,2.55);
  tube(0,.07,0,.25,.30,.12,walnut,lamp);tube(0,.92,0,.045,.045,1.72,'#95754c',lamp);
  tube(0,1.95,0,.26,.46,.53,'#f7d49d',lamp);ball(0,1.68,0,.095,.08,.095,'#ffdd97',lamp);
  box(.40,.93,-2.60,2.42,.12,.87,oak,scene,.045);
  for(const x of [-.67,1.46])for(const z of [-2.27,-2.93])box(x,.46,z,.085,.93,.085,wood);
  for(let j=0;j<3;j++)box(-.23+j*.03,1.02+j*.075,-2.62,.53,.07,.39,palette[j]);
  const cat=group();cat.position.set(.45,.13,1.65);cat.rotation.y=-2.58;
  ball(0,.40,.07,.25,.33,.33,'#ce8350',cat);ball(0,.62,-.16,.31,.29,.26,'#e5a567',cat);
  for(const s of [-1,1]){
    tube(s*.20,.87,-.14,0,.14,.27,'#c98150',cat,3).rotation.y=Math.PI/2;
    ball(s*.115,.65,-.389,.037,.047,.027,'#3a3831',cat);
    ball(s*.14,.17,-.11,.09,.10,.13,cream,cat);
  }
  ball(0,.57,-.396,.045,.032,.025,'#bc796d',cat);
  const tail=ball(.18,.48,.38,.076,.25,.08,'#c67d4b',cat);tail.rotation.x=.55;
  batchRoom(scene,new Set([cat,sun,sky,blossoms,record]));
  return {cat,tail,sun,sky,blossoms,record,bookcase:shelf,plant:pot,player,windowGroup};
}

