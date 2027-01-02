(function () {
"use strict";
const $=s=>document.querySelector(s),app=$("#app"),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),clone=o=>JSON.parse(JSON.stringify(o)),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),yen=n=>"¥"+Math.floor(n).toLocaleString("ja-JP");
const KEY="run_master_v1",SONGS=window.RUN_SONGS,CHARACTERS=window.RUN_CHARACTERS,DIFF=["NORMAL","HARD"],BG=[{id:"town",name:"街並み",price:0,sky:"#cce7f4",far:"#b4c6df",near:"#f3d2d1",ground:"#ba9d96"},{id:"park",name:"公園",price:500,sky:"#dceadc",far:"#b6cfb8",near:"#a6cda9",ground:"#b9a58b"},{id:"sunset",name:"夕暮れ",price:900,sky:"#f8d4b4",far:"#d7b2cb",near:"#e9aeb3",ground:"#c9a09a"}],ITEMS=[{id:"mini",name:"スタミナドリンクS",amount:20,price:100},{id:"large",name:"スタミナドリンクL",amount:100,price:450}],LOGIN=[100,150,100,200,150,250,500],CONTINUE_PRICE=100,SPEED=150,W=360,H=460,PLAYER_X=90,LEVEL_Y=[394,320,246,172];
const initial=()=>({name:"プロデューサー",char:"ayumu",money:0,stamina:100,last:Date.now(),level:1,xp:0,chars:{ayumu:{level:1,xp:0,plays:0,clears:0},chihaya:{level:1,xp:0,plays:0,clears:0}},unlocked:["ayumu","chihaya"],songs:["song1"],bgs:["town"],selectedBG:"town",items:{mini:0,large:0},best:{},plays:0,clears:0,loginDay:"",loginIndex:0,day:"",daily:{plays:0,clears:0,perfect:0,coin:0,claims:[]},gifts:[],ach:[],title:"",charts:{},songMeta:{},settings:{volume:.8,se:.5,flipControls:false},tutorial:false});
let data;try{data=Object.assign(initial(),JSON.parse(localStorage.getItem(KEY)||"{}"))}catch{data=initial()}
let screen="",run=null,editor=null,frame=0,officeTimer=0,officeActors=[],officePeriod="",officeIndex=0,music=null,musicURL="",musicKey="",demo=null,toastTimer=0,actx=null,editorAudio=null,editorTimer=0,officeFocus=0;
const maxStamina=()=>100+Math.floor(data.level/5),jstDate=()=>new Date(Date.now()+9*3600000),dayKey=()=>jstDate().toISOString().slice(0,10);
function period(){let h=jstDate().getUTCHours();return h>=6&&h<11?"morning":h>=11&&h<16?"day":h>=16&&h<19?"evening":"night"}
function sync(){let now=Date.now(),cap=maxStamina();if(data.stamina>=cap)data.last=now;else{let n=Math.max(0,Math.floor((now-data.last)/60000));if(n){data.stamina=Math.min(cap,data.stamina+n);data.last+=60000*n;if(data.stamina===cap)data.last=now}}if(data.day!==dayKey()){data.day=dayKey();data.daily={plays:0,clears:0,perfect:0,coin:0,claims:[]}}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(data))}catch(e){toast("保存容量が不足しています")}}
function toast(t){let el=$("#toast");el.textContent=t;el.style.display="block";clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.style.display="none",2200)}
function xpNeed(l,char=false){return Math.floor((char?65:100)+(l-1)*(char?18:25))}
function gainXP(player,char){data.xp+=player;let c=data.chars[data.char];c.xp+=char;let up=0;while(data.level<999&&data.xp>=xpNeed(data.level)){data.xp-=xpNeed(data.level);data.level++;data.stamina+=maxStamina();data.last=Date.now();up++}while(c.level<999&&c.xp>=xpNeed(c.level,true)){c.xp-=xpNeed(c.level,true);c.level++;if(c.level%5===0)data.items.mini++;else data.money+=30;if(c.level===10||c.level===50||c.level===100)data.gifts.push({name:"アイドル Lv."+c.level+" 達成",money:300})}return up}
function dailyTasks(){let rnd=Number(dayKey().replaceAll("-",""))%2;return [{id:"play",label:"楽曲を1回プレイ",v:data.daily.plays,n:1,m:50},{id:"clear",label:"楽曲を2回クリア",v:data.daily.clears,n:2,m:100},rnd?{id:"perfect",label:"PERFECTを25回獲得",v:data.daily.perfect,n:25,m:150}:{id:"coin",label:"ステージで30円を獲得",v:data.daily.coin,n:30,m:150}]}
function checkAch(){for(const a of achievements())if(a.ok&&!data.ach.includes(a.id)){data.ach.push(a.id);data.gifts.push({name:a.label,money:a.reward});}}
function achievements(){return [{id:"first",label:"初めてのライブ",ok:data.clears>=1,reward:100},{id:"ten",label:"10回クリア",ok:data.clears>=10,reward:500},{id:"million",label:"100万点",ok:Object.values(data.best).some(b=>b.score===1000000),reward:1000},{id:"level10",label:"プレイヤー Lv.10",ok:data.level>=10,reward:500},{id:"collector",label:"全背景解放",ok:data.bgs.length===BG.length,reward:500}]}
function login(){sync();if(data.loginDay!==dayKey()){let v=LOGIN[data.loginIndex%LOGIN.length];data.loginIndex=(data.loginIndex+1)%7;data.loginDay=dayKey();data.gifts.push({name:"ログインボーナス",money:v});save()}}
function renderHeader(title,back="office"){return '<header class="top"><button class="small secondary" data-go="'+back+'">‹ 戻る</button><h2>'+esc(title)+'</h2></header>'}
function stats(){sync();let cap=maxStamina();return '<div class="stats"><div class="stat"><span class="muted">Lv.</span> <b>'+data.level+'</b>　'+esc(data.name)+'<div class="progressBar"><i style="width:'+clamp(data.xp/xpNeed(data.level)*100,0,100)+'%"></i></div></div><div class="stat"><span class="muted">所持金</span> <b>'+yen(data.money)+'</b><br><span class="muted">スタミナ</span> <b id="stam">'+data.stamina+'/'+cap+'</b></div></div>'}
function stopDemo(){if(demo){const url=demo.src;demo.pause();demo.removeAttribute("src");demo.load();demo=null;if(url.startsWith("blob:"))URL.revokeObjectURL(url)}}
function stopMusic(){if(music){music.pause();music.src="";music=null}musicKey="";if(musicURL){URL.revokeObjectURL(musicURL);musicURL=""}}
function stopEditor(){if(editorAudio){editorAudio.pause();editorAudio=null}clearInterval(editorTimer)}
function mount(name,html){const keepDemo=screen==="map"&&name==="prepare",leavingDemo=(screen==="map"||screen==="prepare")&&!!demo&&!keepDemo;screen=name;app.dataset.screen=name;app.innerHTML=html;clearInterval(officeTimer);if(!keepDemo)stopDemo();if(leavingDemo&&!["game","result","editor"].includes(name)&&musicKey.startsWith("office:")&&music)music.play().catch(()=>{});if(name!=="game")cancelAnimationFrame(frame);if(name!=="editor")stopEditor();if(["game","result","editor"].includes(name))stopMusic();app.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>go(b.dataset.go));sync();save()}
function go(name){switch(name){case"title":title();break;case"office":office();break;case"idols":idols();break;case"depart":depart();break;case"songs":songMap();break;case"map":songMap();break;case"shop":shop();break;case"missions":missions();break;case"awards":awards();break;case"mail":mail();break;case"settings":settings();break;case"editor":openEditor();break;case"tutorial":songMap();break}}
const sheets=new Map();for(const c of CHARACTERS){let img=new Image();img.src=c.file;sheets.set(c.id,img)}
function sprite(ctx,id,anim,x,y,w,h,t=0){let c=CHARACTERS.find(z=>z.id===id)||CHARACTERS[0],im=sheets.get(c.id);let defs={idle:[0,6,5],run:[1,8,12],left:[2,8,12],wave:[3,4,6],jump:[4,5,8],fail:[5,8,8],joy:[6,6,7]};let [r,n,fps]=defs[anim]||defs.idle;if(im?.complete&&im.naturalWidth){let fw=im.naturalWidth/c.cols,fh=im.naturalHeight/c.rows;let col=Math.floor(t*fps)%n;let hh=h;ctx.drawImage(im,col*fw,r*fh,fw,fh,x,y+h-hh,w,hh)}else{ctx.fillStyle=c.color;ctx.beginPath();ctx.ellipse(x+w/2,y+h*.48,w*.32,h*.3,0,0,Math.PI*2);ctx.fill();ctx.fillStyle="#fff";ctx.font="bold 10px sans-serif";ctx.textAlign="center";ctx.fillText(c.name.slice(-2),x+w/2,y+h*.52)}}
function portrait(canvas,id,anim="idle"){
 const ctx=canvas.getContext("2d"),im=sheets.get(id);
 canvas.width=576;canvas.height=624;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
 function draw(){ctx.clearRect(0,0,canvas.width,canvas.height);sprite(ctx,id,anim,0,0,canvas.width,canvas.height,0)}
 draw();if(im&&!im.complete)im.addEventListener("load",()=>{if(canvas.isConnected)draw()},{once:true})
}
function title(){mount("title",'<section class="screen titleScreen"><h1 class="logo">RUN M@STER</h1><div class="subtitle">ライブ会場まで、走り出そう！</div><div class="menu"><button id="start">スタート</button><button class="secondary" data-go="settings">設定</button></div></section>');$("#start").onclick=()=>{login();office()}}
function playOfficeBGM(p){let key="office:"+window.RUN_OFFICE_BGM[p];if(musicKey===key){if(music?.paused)music.play().catch(()=>{});return;}stopMusic();musicKey=key;music=new Audio(window.RUN_OFFICE_BGM[p]);music.loop=true;music.volume=data.settings.volume;music.play().catch(()=>{})}
function drawOfficeRoom(canvas,period){
 const sky=({morning:["#f8d6b1","#c1dce7","#b09a91","#fff0ba"],day:["#e6f7f6","#b5d3d7","#a6c9cc","#dfedef"],evening:["#f7ac9e","#efd4a0","#a58b9b","#ffe3a4"],night:["#172746","#4d6481","#34455c","#f8d891"]})[period]||["#e6f7f6","#b5d3d7","#a6c9cc","#dfedef"];
 const cw=canvas.clientWidth||1000,ch=canvas.clientHeight||640;
 if(cw<1||ch<1)return;
 const W=1000,H=W*ch/cw,tall=H>820,ratio=Math.min(2,window.devicePixelRatio||1,2400/cw,1800/ch);
 canvas.width=Math.max(1,Math.round(cw*ratio));canvas.height=Math.max(1,Math.round(ch*ratio));
 const c=canvas.getContext('2d');if(!c)return;
 c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
 const eye=3.12,far=8.4,wallH=4.35;
 // Portrait moves the viewpoint forward for a readable vertical scene;
 // ultra-wide fields preserve the same proportions instead of stretching.
 const focal=tall?1240:Math.min(1000,H*1.80);
 const horizon=tall?H*.205:H*.235;
 const front=Math.min(-.15,eye*focal/(H-horizon)-6-.26);
 const P=(x,y,z)=>{const k=focal/(6+z);return [W/2+x*k,horizon+(eye-y)*k]};
 // Keep the existing furniture and camera, but widen the room shell only when
 // the foreground walking depth would otherwise end at a visible side wall.
 const footY=H*(tall?.87:.94),iz=eye*focal/(footY-horizon)-6;
 const roomX=Math.max(5.2,(W/2+12)*(6+iz)/focal+.38);
 function poly(points,fill,stroke=null,width=1){
  c.beginPath();points.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();
  if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
 }
 function line(points,color,width=1){c.beginPath();points.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.strokeStyle=color;c.lineWidth=width;c.stroke()}
 function face(x0,x1,y0,y1,z,fill,stroke=null,width=.8){poly([P(x0,y0,z),P(x1,y0,z),P(x1,y1,z),P(x0,y1,z)],fill,stroke,width)}
 function flat(x0,x1,z0,z1,y,fill,stroke=null){poly([P(x0,y,z0),P(x1,y,z0),P(x1,y,z1),P(x0,y,z1)],fill,stroke,.8)}
 function side(x,z0,z1,y0,y1,fill,stroke=null){poly([P(x,y0,z0),P(x,y0,z1),P(x,y1,z1),P(x,y1,z0)],fill,stroke,.8)}
 function box(x0,x1,z0,z1,y0,y1,frontColor,top,sideColor,edge='#757d76'){
  if(x1<=0)side(x1,z0,z1,y0,y1,sideColor,edge);
  if(x0>=0)side(x0,z0,z1,y0,y1,sideColor,edge);
  face(x0,x1,y0,y1,z0,frontColor,edge);flat(x0,x1,z0,z1,y1,top,edge);
 }
 function shadow(x0,x1,z0,z1){flat(x0-.13,x1+.13,z0-.17,z1+.08,.009,'#493e3728')}
 function dot(x,y,z,r,fill,stroke=null){const pt=P(x,y,z);c.beginPath();c.arc(...pt,r,0,2*Math.PI);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=.9;c.stroke()}}
 function label(text,x,y,z,size=15,color='#314653',align='center'){
  const at=P(x,y,z);c.font='700 '+(size*Math.min(1,focal/1000))+'px "Noto Sans CJK JP", system-ui, sans-serif';c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.fillText(text,at[0],at[1]);
 }
 function gradient(y0,y1,top,bottom){const g=c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,top);g.addColorStop(1,bottom);return g}
 // A gray-green office wall, brown floor tiles and white ceiling.
 c.fillStyle='#d7d7cc';c.fillRect(0,0,W,H);
 face(-roomX,roomX,0,wallH,far,gradient(0,H*.62,'#e6e7dc','#cbd0c1'));
 side(-roomX,front,far,0,wallH,gradient(0,H,'#d6d8cb','#b9c2b5'));side(roomX,front,far,0,wallH,gradient(0,H,'#c8d0c2','#aab7ab'));
 flat(-roomX,roomX,front,far,wallH,'#e9e9e1');
 for(let x=-roomX+.05;x<roomX;x+=1.7)line([P(x,wallH,front),P(x,wallH,far)],'#bdc3bb',1);
 for(let z=front+.7;z<far;z+=1.8)line([P(-roomX,wallH,z),P(roomX,wallH,z)],'#c4c8c0',1);
 // The narrow fluorescent lights in the reference, inset in the ceiling.
 for(const x of [-2.95,1.25]){
  flat(x,x+1.60,3.7,4.03,wallH-.014,'#8b9894','#8b9894');
  flat(x+.05,x+1.55,3.73,4.00,wallH-.024,'#f7f9ed');
  line([P(x+.10,wallH-.029,3.79),P(x+1.50,wallH-.029,3.79)],'#fff',2);
 }
 flat(-roomX,roomX,front,far,0,gradient(H*.45,H,'#ac795b','#a0694a'));
 const gridZ=front-Math.floor(front);
 for(let x=-roomX+.05;x<=roomX;x+=.93)line([P(x,.002,front),P(x,.002,far)],'#d6b49b',1.1);
 for(let z=front+gridZ;z<far;z+=.93)line([P(-roomX,.003,z),P(roomX,.003,z)],'#ddbea4',1.05);
 // Baseboards and teal-green posts help frame the functional interior.
 face(-roomX,roomX,0,.12,far-.015,'#7f8f83');
 side(-roomX,front,far,0,.12,'#77877c');side(roomX,front,far,0,.12,'#6e7e74');
 box(.28,.48,far-.28,far,0,wallH,'#86a7a2','#b8cfc7','#6a918e','#78938d');

 // Broad rear windows, frosted city light and partially closed white blinds.
 face(-4.83,.22,1.36,3.52,far-.025,'#829b9b','#75908e',1.3);
 face(-4.73,.12,1.44,3.44,far-.04,'#dce7e3');
 face(-4.68,.07,1.49,3.39,far-.05,gradient(H*.08,H*.55,sky[0],sky[1]));
 // Soft city silhouettes, not a detailed exterior scene.
 const city=[[-4.65,-4.02,2.08],[-4,-3.62,2.42],[-3.55,-2.95,2.2],[-2.87,-2.26,2.64],[-2.16,-1.65,2.09],[-1.55,-.9,2.36],[-.82,-.25,2.14]];
 for(const [a,b,h] of city){face(a,b,1.5,h,far-.06,sky[2]+'99');for(let y=1.66;y<h-.12;y+=.18)face(a+.08,b-.08,y,y+.045,far-.064,sky[3]+'88')}
 // Aluminum mullions, pale blind slats, cords and sill.
 for(const x of [-4.73,-3.55,-2.37,-1.19,.05])face(x,x+.055,1.42,3.46,far-.075,'#7f999b');
 face(-4.74,.11,2.42,2.49,far-.078,'#8fa7a5');
 for(let i=0;i<23;i++){const y=1.51+i*.081;face(-1.13,.05,y,y+.069,far-.09,i%2?'#e6ebe5':'#d5dfd9');line([P(-1.13,y,far-.095),P(.05,y,far-.095)],'#b6c8c3',.75)}
 for(let i=0;i<8;i++){const y=2.81+i*.073;face(-4.65,-1.20,y,y+.055,far-.09,'#e5eae0');line([P(-4.65,y,far-.095),P(-1.20,y,far-.095)],'#c3d0c7',.65)}
 line([P(-.57,3.31,far-.105),P(-.57,2.0,far-.105)],'#b0bfb7',1.1);
 dot(-.57,1.99,far-.108,2.1,'#aaa9a0');
 box(-4.88,.24,far-.32,far-.055,1.31,1.44,'#aab9b2','#edf1e5','#819d95');

 // Yellow tape signage is applied on the glass facing the street.
 // From INSIDE, reverse the full 765 graphic, including each stroke.
 const tapeCenter=P(-3.18,2.91,far-.105),tapeScale=focal/(6+far-.105);
 c.save();c.translate(...tapeCenter);c.scale(-tapeScale,tapeScale);
 const digits=[[[0,0],[.55,0],[.18,.74]],[[.52,0],[.08,0],[.02,.38],[.02,.74],[.53,.74],[.53,.38],[.02,.38]],[[.55,0],[.02,0],[.02,.36],[.53,.36],[.53,.74],[.02,.74]]];
 for(let d=0;d<3;d++){
  const pts=digits[d].map(([x,y])=>[x-1.03+d*.76,y-.37]);
  c.lineCap='square';c.lineJoin='miter';c.strokeStyle='#d8b63ccf';c.lineWidth=.095;
  for(let j=1;j<pts.length;j++){c.beginPath();c.moveTo(...pts[j-1]);c.lineTo(...pts[j]);c.stroke()}
 }
 c.restore();
  // Small older wall-mounted air conditioning unit above the window.
 box(-1.82,-.44,far-.26,far-.03,3.60,3.91,'#d6ded5','#f0f2e7','#a4b7ae','#a5b6ac');
 face(-1.73,-.53,3.64,3.74,far-.275,'#b3c4ba');
 for(let y=3.65;y<3.735;y+=.024)line([P(-1.70,y,far-.28),P(-.56,y,far-.28)],'#82988f',.7);
 dot(-.55,3.84,far-.28,1.3,'#78988b');
 // Discreet office plaque, analog clock, and paper schedule board.
 face(-.28,1.63,3.64,4.12,far-.12,'#7d8d83','#6a796e');
 face(-.20,1.55,3.71,4.04,far-.13,'#eaece1');
 label('765 PRODUCTION',.67,3.90,far-.14,12,'#315862');
 label('OFFICE',.67,3.76,far-.14,7,'#738d88');
 const cp=P(4.44,3.70,far-.1);c.fillStyle='#7a867d';c.beginPath();c.arc(...cp,18,0,2*Math.PI);c.fill();c.fillStyle='#edf0e5';c.beginPath();c.arc(...cp,15,0,2*Math.PI);c.fill();
 for(let i=0;i<12;i++){const a=i*Math.PI/6;line([[cp[0]+12*Math.sin(a),cp[1]+12*Math.cos(a)],[cp[0]+14*Math.sin(a),cp[1]+14*Math.cos(a)]],'#71837a',1)}
 line([cp,[cp[0]-5,cp[1]-7]],'#465952',2);line([cp,[cp[0]+9,cp[1]-3]],'#465952',1.5);
 // Whiteboard showing a compact hand-written weekly calendar, not a new feature.
 face(.57,1.67,1.75,3.28,far-.095,'#82978e','#6c837b');
 face(.63,1.61,1.84,3.19,far-.105,'#f0f1e7');
 label('予定表',1.12,3.02,far-.11,11,'#627d75');
 for(let y=2.04;y<2.91;y+=.17)line([P(.68,y,far-.12),P(1.56,y,far-.12)],'#bfcbc2',.65);
 for(let x=.68;x<1.57;x+=.176)line([P(x,1.96,far-.12),P(x,2.9,far-.12)],'#bfcbc2',.65);
 for(const [x,y,col] of [[.76,2.73,'#91b5c8'],[1.12,2.56,'#b1c6a0'],[1.30,2.39,'#dea989'],[.94,2.22,'#e1ce88'],[1.30,2.05,'#91b5c8']])face(x,x+.10,y,y+.075,far-.125,col);

 // Packed gray-green file shelves. Repeating real shelf dimensions and
 // varied ring binders give the slightly crowded 765 office feeling.
 const fileColors=['#e4e7df','#d4e6e1','#ece5c4','#557a9c','#f2f0e7','#6c9995','#a1b6c3','#597866','#bc9b70','#d0e0d9','#465d77','#e4e9e1'];
 function binder(x0,x1,y0,y1,z,i){
  const col=fileColors[(i+36)%fileColors.length],isBlue=i%3===0||i%5===0;
  box(x0,x1,z,z+.28,y0,y1,col,'#e1e4dc','#59716a','#7b9288');
  face(x0+.025,x1-.025,y1-.19,y1-.055,z-.007,isBlue?'#365e8a':'#f5f2de');
  face(x0+.026,x1-.026,y0+.10,y0+.24,z-.008,isBlue?'#cce1e7':'#91aaa4');
  if((x1-x0)>.10)dot((x0+x1)/2,y0+.07,z-.01,1.1,'#69726b');
 }
 function shelf(x0,x1,z0,z1,yTop,levels,index,closedBottom=false){
  shadow(x0,x1,z0,z1);
  box(x0,x1,z0,z1,.045,yTop,'#98aa9e','#d6ded1','#758b80','#60796e');
  const lower=closedBottom?.83:.16,top=yTop-.13,step=(top-lower)/levels;
  for(let k=0;k<levels;k++){
   const y=lower+k*step,hh=step-.075;
   const mid=(x0+x1)/2;
   box(x0+.02,x1-.02,z0-.035,z1,y,y+.048,'#b4c3b6','#d8ded4','#8d9f94');
   for(const [a,b,j] of [[x0+.10,mid-.05,0],[mid+.05,x1-.10,1]]){
    face(a,b,y+.045,y+hh,z0-.002,'#647a70');
    let x=a+.04,n=0;
    while(x<b-.12){
     const bw=Math.min(.10+((n+k+index+j)%3)*.033,b-.035-x);
     if(bw<.055)break;
     const bh=hh-.095-((n+k)%4===0?.075:0);
     binder(x,x+bw,y+.07,y+bh,z0-.015,(n+k*3+j*5+index));
     x+=bw+.014;n++;
    }
   }
   face(mid-.026,mid+.026,y,y+step,z0-.055,'#c3cec1');
  }
  if(closedBottom){
   for(const [a,b] of [[x0+.08,(x0+x1)/2-.025],[(x0+x1)/2+.025,x1-.08]]){
    face(a,b,.12,.78,z0-.04,'#c1cbc0','#859b8e');line([P((a+b)/2,.57,z0-.055),P((a+b)/2,.65,z0-.055)],'#637970',2.5);
   }
  }
  face(x0,x0+.078,.045,yTop,z0-.06,'#8aa095');face(x1-.078,x1,.045,yTop,z0-.06,'#8aa095');
  box(x0-.025,x1+.025,z0-.04,z1,yTop-.04,yTop+.055,'#aebeb1','#e3e8dc','#849b8e');
 }
 // Rear cabinet with two main bays and stacked stationery/storage trays.
 shelf(1.81,3.52,7.35,8.14,3.04,3,1,true);
 for(const [a,b,z,col] of [[1.95,2.40,7.56,'#bcab83'],[2.48,2.98,7.46,'#7a8ea3'],[3.03,3.47,7.57,'#a1afa6']]){
  box(a,b,z,z+.40,3.09,3.34,col,'#e5e2ce','#73897d');
  face(a+.07,b-.07,3.12,3.18,z-.006,'#f2f0db');
 }
 // Entrance door in the visible rear-right bay; no furniture blocks its face.
 box(3.68,4.96,far-.23,far-.01,.015,2.99,'#66766d','#aebcb0','#53635d');
 face(3.77,4.87,.085,2.90,far-.245,'#b5bdae','#465f58',1.3);
 face(3.83,4.81,1.47,2.75,far-.257,'#91b0b4','#617f81',1.3);
 for(let y=1.53;y<2.73;y+=.11)line([P(3.85,y,far-.264),P(4.79,y,far-.264)],'#c5d7d3',.8);
 face(3.86,4.78,.19,1.28,far-.257,'#a6b2a3','#8a9b90');
 face(3.94,4.69,2.99,3.28,far-.27,'#527b70','#315e55');
 label('EXIT',4.315,3.13,far-.28,11,'#f4f5de');
 dot(4.71,1.30,far-.28,3.2,'#555b50');
 // Filing drawer unit on the far side, low enough to show board and clock.
 box(.64,1.54,7.52,8.07,0,.96,'#a6b5ac','#e1e6dd','#81978f');
 for(let i=0;i<3;i++){const y=.10+i*.27;face(.71,1.47,y,y+.22,7.49,'#c4d0c4','#8da198');line([P(.96,y+.13,7.48),P(1.21,y+.13,7.48)],'#778c83',2.4)}
 // Two white desks, blue office chairs, PC monitors and paper clutter.
 const deskShift=tall?.08:0;
 function desk(x0,x1,z0,z1,variant){
  shadow(x0,x1,z0,z1);
  for(const x of [x0+.09,x1-.19])for(const z of [z0+.07,z1-.18])box(x,x+.10,z,z+.10,0,.86,'#899995','#e5e9e0','#657c77');
  const d0=x1-.75,d1=x1-.08;
  box(d0,d1,z0+.075,z1-.12,.035,.84,'#d0d6cc','#f3f4ea','#a4b2aa');
  for(let i=0;i<3;i++){const y=.095+i*.225;face(d0+.055,d1-.055,y,y+.19,z0+.052,'#e2e8db','#a2b4aa');line([P(d0+.19,y+.125,z0+.04),P(d1-.18,y+.125,z0+.04)],'#8ca095',2.7)}
  box(x0-.035,x1+.035,z0-.035,z1+.03,.83,.97,'#dbdfd1','#fafaf1','#aabdb4');
  // Dark monitor frame, pedestal, keyboard and a small blue-gray desktop.
  const mx=x0+.26,mw=Math.min(1.39,x1-x0-.50),mz=z1-.54;
  box(mx+.43,mx+mw-.36,mz-.17,mz+.19,.97,1.02,'#454e50','#6e7b7c','#303d3f');
  box(mx+mw*.45,mx+mw*.55,mz,mz+.12,1.02,1.30,'#4b5658','#85908c','#344244');
  box(mx,mx+mw,mz-.05,mz+.12,1.25,2.13,'#343f44','#758487','#253337');
  face(mx+.075,mx+mw-.075,1.33,2.06,mz-.061,gradient(H*.20,H*.58,'#1b303c','#3e5360'));
  face(mx+.115,mx+mw-.11,1.40,1.93,mz-.068,variant?'#2b4453':'#456a7b');
  if(!variant){
   for(let i=0;i<4;i++)face(mx+.18,mx+.76+(i%2)*.25,1.45+i*.10,1.48+i*.10,mz-.073,'#9fcbd2');
   face(mx+.125,mx+mw-.12,1.39,1.435,mz-.076,'#364f65');
  }
  for(const [x,y,col] of [[mx+.11,2.02,'#7bc3c6'],[mx+mw-.15,1.93,'#e9d180'],[mx+mw-.13,1.44,'#e19c97']])face(x,x+.14,y-.12,y+.02,mz-.081,col);
  const kbz=z0+.20;
  box(mx+.04,mx+mw-.03,kbz,kbz+.27,.97,1.019,'#465457','#6b7b7d','#324448');
  for(let x=mx+.12;x<mx+mw-.09;x+=.095)line([P(x,1.023,kbz+.035),P(x,1.023,kbz+.235)],'#36474a',.8);
  box(mx+mw+.09,mx+mw+.28,kbz+.03,kbz+.24,.97,1.045,'#425156','#7c8888','#2f3f42');
  // File rack, printed paperwork, mug and desktop stationery.
  const px=x1-.68;
  for(let i=0;i<3;i++)box(px,px+.49,z0+.18+i*.016,z0+.61,.976+i*.027,1.001+i*.027,'#d6dbd1','#f9faf0','#9caea4');
  for(let i=0;i<3;i++)line([P(px+.09,1.056,z0+.24+i*.09),P(px+.39,1.056,z0+.24+i*.09)],'#a1b1aa',.8);
  if(x1-x0>2.4){
   for(let i=0;i<4;i++)binder(x1-.70+i*.14,x1-.58+i*.14,1.0,1.56,z1-.47,i+4);
  }
  box(x0+.04,x0+.23,z0+.29,z0+.48,.97,1.21,'#f0e7ce','#f8f5e3','#bfc1aa');
  dot(x0+.135,1.215,z0+.385,5.1,'#806e55','#c1c1aa');
 }
 function chair(x,z){
  const b=.54;
  shadow(x-b,x+b,z-.42,z+.42);
  const hub=P(x,.21,z);
  for(const [dx,dz] of [[-.55,.10],[.55,.10],[-.37,-.36],[.37,-.36],[0,.53]]){
   line([hub,P(x+dx,.10,z+dz)],'#4e6463',3.3);dot(x+dx,.055,z+dz,3.2,'#5a6764');
  }
  box(x-.065,x+.065,z-.065,z+.065,.21,.58,'#7a9290','#c4d2c7','#506b6a');
  box(x-b,x+b,z-.38,z+.45,.55,.73,'#326d91','#608eb0','#2c5977','#416e83');
  // The backrest faces the viewer, as in the blue-chair reference.
  box(x-.40,x+.40,z-.37,z-.18,.74,1.39,'#31678a','#75a7be','#28516d','#3e687b');
  face(x-.31,x+.31,.88,1.29,z-.392,'#668da4','#48718b',1.1);
  face(x-.20,x+.20,1.00,1.13,z-.399,'#547c93');
  for(const dx of [-.55,.49])box(x+dx,x+dx+.075,z-.06,z+.35,.68,.93,'#536970','#95a4a3','#405257');
 }
 // Desk-area blue carpet squares (second reference), with the old terracotta
 // tile floor retained around the seating and entrance.
 flat(-3.25,2.73,4.15,7.17,.02,'#607e934b');
 for(let z=4.4;z<7.16;z+=.90)line([P(-3.25,.023,z),P(2.73,.023,z)],'#8b9c9e5e',1.0);
 desk(-3.15,.12,5.75+deskShift,7.09+deskShift,false);
 desk(.43,2.65,5.79+deskShift,6.95+deskShift,true);
 chair(-1.61,4.92+deskShift);chair(1.43,4.92+deskShift);
 // Paper cartons with tape seams and printed handling marks.
 function carton(x0,x1,z0,z1,y0,y1){
  box(x0,x1,z0,z1,y0,y1,'#b49666','#d2b88c','#95794f','#9b8259');
  const m=(x0+x1)/2;
  flat(m-.10,m+.10,z0,z1,y1+.005,'#decb9e');
  face(m-.10,m+.10,y1-.18,y1,z0-.009,'#d5bd8d');
  line([P(m,y0+.055,z0-.007),P(m,y1-.2,z0-.007)],'#a98d62',.9);
  const p=P(x0+.17,y0+.17,z0-.011);c.strokeStyle='#766e57';c.lineWidth=.8;c.strokeRect(p[0]-5,p[1]-4,11,8);
  line([[p[0]-2,p[1]+2],[p[0]-2,p[1]-2]],'#766e57',1);
  line([[p[0]+2,p[1]+2],[p[0]+2,p[1]-2]],'#766e57',1);
 }
 const boxZ=tall?3.47:3.68;
 shadow(.30,1.56,boxZ,boxZ+.91);
 carton(.37,1.38,boxZ,boxZ+.86,.015,.66);carton(.46,1.29,boxZ+.05,boxZ+.80,.67,1.22);
 carton(-.23,.34,boxZ+.20,boxZ+.84,.015,.46);

 // The low green-gray bookcase divider near the entry, a portable clothing
 // rack and a few wooden hangers (old office reference).
 const pz=tall?3.30:3.44;
 shelf(-4.88,-3.30,pz,pz+.74,1.90,3,6,false);
 // Frosted half-partition rising above the crowded low bookshelf.
 face(-4.80,-3.36,1.92,2.77,pz+.58,'#8ba5a0','#658a85');
 face(-4.71,-3.45,2.00,2.68,pz+.565,'#e1eae2');
 const charm=P(-3.53,2.06,pz+.16),charmR=focal/(6+pz+.16)*.16;
 c.fillStyle='#b74f36';c.beginPath();c.ellipse(charm[0],charm[1],charmR*.94,charmR*1.08,0,0,Math.PI*2);c.fill();
 c.fillStyle='#e7d7b5';c.beginPath();c.ellipse(charm[0],charm[1]-charmR*.15,charmR*.70,charmR*.53,0,0,Math.PI*2);c.fill();
 c.fillStyle='#57413a';for(const dx of [-.25,.25]){c.beginPath();c.arc(charm[0]+dx*charmR,charm[1]-charmR*.21,charmR*.11,0,2*Math.PI);c.fill()}
 line([[charm[0]-charmR*.25,charm[1]+charmR*.12],[charm[0]+charmR*.25,charm[1]+charmR*.12]],'#684c39',1);
 const rackZ=tall?4.15:4.04,rx=-2.82;
 for(const dx of [0,.99]){
  box(rx+dx-.04,rx+dx+.04,rackZ-.04,rackZ+.04,.15,2.60,'#8ca09e','#d9e3d9','#677d7a');
  box(rx+dx-.04,rx+dx+.04,rackZ-.38,rackZ+.38,.08,.15,'#859a96','#d6ded5','#637c76');
  for(const z of [rackZ-.30,rackZ+.30])dot(rx+dx,.045,z,3.0,'#445b58');
 }
 line([P(rx,2.62,rackZ),P(rx+.99,2.62,rackZ)],'#8ca29e',4.1);
 for(let j=0;j<3;j++){
  const x=rx+.20+j*.29,z=rackZ-.012;
  line([P(x,2.60,z),P(x+.04,2.52,z),P(x,2.45,z)],'#627b78',1.25);
  poly([P(x,2.45,z),P(x-.20,2.19,z),P(x+.20,2.19,z)],null,'#b0895e',2.25);
 }
 // Vintage moss-green waiting sofa with light cushions and dark wooden arms.
 const sz=tall?2.47:3.20,sx0=tall?1.63:2.01,sx1=tall?3.87:4.54,depth=1.18;
 shadow(sx0,sx1,sz,sz+depth);
 for(const x of [sx0+.13,sx1-.25])for(const z of [sz+.13,sz+depth-.18])box(x,x+.12,z,z+.09,0,.27,'#705d46','#ab9371','#4f4d3c');
 box(sx0+.07,sx1-.07,sz,sz+depth,.25,.53,'#607346','#758758','#425337','#52623c');
 box(sx0+.17,sx1-.17,sz+.08,sz+depth-.11,.53,.73,'#778a50','#9ea96c','#5a713d','#607646');
 // Seat cushion seams.
 line([P((sx0+sx1)/2,.735,sz+.13),P((sx0+sx1)/2,.735,sz+depth-.16)],'#5e7442',1.3);
 box(sx0+.10,sx1-.10,sz+depth-.31,sz+depth,.73,1.65,'#6f8150','#a2ad72','#53643e','#586d45');
 for(const dx of [0,1]){
  const x=sx0+.10+dx*(sx1-sx0-.20);
  box(dx?x-.19:x-.04,dx?x+.04:x+.19,sz,sz+depth,.53,1.01,'#594d39','#8d7d5b','#493c2d','#584b36');
  box(dx?x-.23:x-.07,dx?x+.07:x+.23,sz-.045,sz+depth+.035,1.00,1.085,'#c0b6a0','#e2d9c2','#9b9079','#8b826e');
 }
 // Soft pale cushions resting against the upholstered back.
 const sm=(sx0+sx1)/2;
 for(const [a,b,off] of [[sx0+.30,sm-.06,.03],[sm+.06,sx1-.31,.09]]){
  poly([P(a,.82,sz+depth-.38),P(b,.79,sz+depth-.38),P(b-.05,1.38+off,sz+depth-.43),P(a+.06,1.42+off,sz+depth-.43)],'#dddcc0','#a4a886',1.1);
  line([P(a+.04,.87,sz+depth-.41),P(a+.08,1.35+off,sz+depth-.46)],'#efecd2',1.15);
 }
 // A narrow low table and scattered magazines in front of the waiting sofa.
 const tz=tall?1.35:2.42,tx0=tall?1.60:1.91,tx1=tall?3.35:3.86;
 shadow(tx0,tx1,tz,tz+.82);
 for(const x of [tx0+.09,tx1-.17])for(const z of [tz+.09,tz+.69])box(x,x+.08,z,z+.08,0,.47,'#6f827a','#b7c0af','#4f645c');
 box(tx0,tx1,tz,tz+.82,.47,.59,'#b9b8a2','#e5e5d3','#919e88');
 for(let i=0;i<3;i++)box(tx0+.18+i*.026,tx0+.74+i*.026,tz+.25,tz+.62,.60+i*.021,.621+i*.021,i%2?'#a09e8b':'#c6be9c',i===2?'#6f9294':'#dcd6c2','#82978b');
 if(tx1-tx0>1.3){box(tx1-.38,tx1-.16,tz+.26,tz+.49,.59,.81,'#e5ddc7','#f8f4de','#b9b2a0');dot(tx1-.27,.82,tz+.375,4.8,'#806e57','#c9c8b0')}
 // Fixed floor-depth walking band in front of every piece of furniture.
 const ih=Math.min((tall?1.80:2.20)*focal/(6+iz),W*.46*624/576,H*.49),iw=ih*576/624;
 const left=iw/2+2,right=W-iw/2-2;
 const point=(a)=>({x:a[0],y:a[1]});
 return {width:W,height:H,idol:{x:(left+right)/2,y:footY,width:iw,height:ih,left,right,depth:iz},hotspots:{
  switch:point(P(-2.14,2.20,6.45+deskShift)),
  title:point(P(.67,3.90,far-.14)),
  city:point(P(4.30,1.86,far-.26))
 }};
}
const OFFICE_DIALOGUE={
 ayumu:{
  morning:["おはよう、プロデューサー！ 今日も張り切っていこうぜ！","朝から体を動かしたら、目が覚めてきたよ！"],
  day:["次のステージに向けて、ダンスの練習してくるよ！","プロデューサー、アタシのダンス、見ててくれよな！","ちょっと休憩したら、もうひと頑張りだ！"],
  evening:["今日もいい汗かいたな！ 次のライブが楽しみだよ。","夕方になると、もう一曲踊りたくなるんだよな！"],
  night:["今日もお疲れ、プロデューサー！ 明日もよろしくな！","無理しないで、ちゃんと休めよな。"]
 },
 chihaya:{
  morning:["おはようございます、プロデューサー。今日もよろしくお願いします。","今朝は少し早く来て、発声練習をしていたんです。"],
  day:["もっと心に届く歌を歌えるよう、練習を続けたいです。","プロデューサー、次のレッスンについて相談してもいいでしょうか。","少しずつ、自分の歌に自信を持てるようになってきました。"],
  evening:["今日の練習で、歌の新しい表現を見つけられました。","次のステージでも、精いっぱい歌いたいと思います。"],
  night:["今日もお疲れさまでした、プロデューサー。","明日も良い歌が歌えるよう、今日はゆっくり休みます。"]
 }
};
function officeDialogue(c,p,actor){
 const lines=OFFICE_DIALOGUE[c.id]?.[p]||["プロデューサー、今日もよろしくお願いします！"];
 const choices=lines.filter(line=>line!==actor.lastLine);
 const line=(choices.length?choices:lines)[Math.floor(Math.random()*(choices.length||lines.length))];
 actor.lastLine=line;return line;
}
function office(){
 sync();login();const p=period();
 if(officePeriod!==p||!officeActors.length){
   officePeriod=p;let ids=[...data.unlocked].filter(id=>CHARACTERS.some(c=>c.id===id));
   for(let i=ids.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
   ids=ids.slice(0,Math.min(ids.length,2+Math.floor(Math.random()*4)));
   officeActors=ids.map((id,i)=>({id,l:(i+.5)*100/ids.length,from:0,target:0,start:0,end:0,next:performance.now()+500+Math.random()*2900,anim:"idle",waveUntil:0,phase:Math.random()*5}));
 }
 const facilities=[["出発する","depart"],["アイドル名簿","idols"],["ショップ","shop"],["ミッション","missions"],["実績・称号","awards"],["プレゼント","mail"]];
 mount("office",'<section class="screen officeScreen">'+stats()+'<header class="officeBar"><button class="small secondary" data-go="title">タイトル</button><h2>事務所</h2><button class="small secondary" data-go="settings">設定</button></header><div class="officeScene"><canvas id="officeArt" aria-hidden="true"></canvas>'+officeActors.map((a,i)=>'<button class="officeActor" data-actor="'+i+'" aria-label="'+esc(CHARACTERS.find(c=>c.id===a.id).name)+'"><canvas width="384" height="416"></canvas></button>').join("")+'<div id="officeSpeech" class="officeSpeech" hidden></div></div><div class="officeFacilities">'+facilities.map(([label,dest],i)=>'<button class="furniture '+(i===officeFocus?"selected ":"")+(i===0?"primaryOffice":"")+'" data-go="'+dest+'">'+label+'</button>').join("")+'</div></section>');
 playOfficeBGM(p);
 const scene=$("#officeArt"),actorEls=[...app.querySelectorAll("[data-actor]")];let layout=null,lastSize="",speechActor=-1,speechUntil=0;
 actorEls.forEach((el,i)=>{el.onclick=()=>{let a=officeActors[i],c=CHARACTERS.find(x=>x.id===a.id),now=performance.now();a.waveUntil=now+1500;a.from=a.target=a.l;a.end=now;a.next=a.waveUntil+500+Math.random()*1800;speechActor=i;speechUntil=now+4200;const speech=$("#officeSpeech");speech.innerHTML=speechBubble(c,officeDialogue(c,p,a));speech.hidden=false}});
 function update(){
  if(period()!==p){office();return}const size=scene.clientWidth+"x"+scene.clientHeight;
  if(size!==lastSize){lastSize=size;layout=drawOfficeRoom(scene,p)}
  if(!layout)return;
  let now=performance.now(),n=officeActors.length;
  const width=Math.min(24,100/n*.83,layout.idol.width/layout.width*100*.66);
  sync();const stam=$("#stam");if(stam)stam.textContent=data.stamina+"/"+maxStamina();
  officeActors.forEach((a,i)=>{
   const el=actorEls[i],cv=el.querySelector("canvas"),ctx=cv.getContext("2d");
   if(now<a.waveUntil)a.anim="wave";
   else if(now<a.end){const u=clamp((now-a.start)/(a.end-a.start),0,1);a.l=a.from+(a.target-a.from)*u;a.anim=a.target>a.from?"run":"left"}
   else {if(a.end&&a.target)a.l=a.target;a.anim="idle";if(now>=a.next){let lo=i*100/n+width*.52,hi=(i+1)*100/n-width*.52;let target=lo+Math.random()*Math.max(0,hi-lo);a.from=a.l;a.target=target;a.start=now;a.end=now+650+Math.abs(target-a.l)*45+Math.random()*500;a.next=a.end+850+Math.random()*3300}}
   el.style.width=width+"%";el.style.left=a.l+"%";el.style.top=(layout.idol.y/layout.height*100-(i%2)*1.4)+"%";
   ctx.clearRect(0,0,cv.width,cv.height);ctx.imageSmoothingQuality="high";sprite(ctx,a.id,a.anim,0,0,cv.width,cv.height,now/1000+a.phase);
  });
  const speech=$("#officeSpeech");if(speech&&!speech.hidden){if(now>=speechUntil||speechActor<0)speech.hidden=true;else{const actor=actorEls[speechActor],parent=scene.parentElement;if(actor&&parent){const w=speech.offsetWidth,h=speech.offsetHeight,x=actor.offsetLeft+actor.offsetWidth*.24,y=actor.offsetTop-actor.offsetHeight-h*.68;speech.style.left=clamp(x,5,Math.max(5,parent.clientWidth-w-5))+"px";speech.style.top=clamp(y,5,Math.max(5,parent.clientHeight-h-5))+"px"}}}
 }
 update();officeTimer=setInterval(update,45);
}
function idolPrice(c){return Number.isFinite(c.unlockPrice)?Math.max(0,c.unlockPrice):500}
function unlockIdol(id){let c=CHARACTERS.find(x=>x.id===id);if(!c||data.unlocked.includes(id))return;let cost=idolPrice(c);if(data.money<cost){toast("所持金が不足しています");return}data.money-=cost;data.unlocked.push(id);data.chars[id]??={level:1,xp:0,plays:0,clears:0};save();toast(c.name+"を解放しました");idols()}
function idols(){
 mount("idols",'<section class="screen">'+renderHeader("アイドル名簿")+'<div class="body idolList">'+CHARACTERS.map(c=>{let s=data.chars[c.id],ok=data.unlocked.includes(c.id);return '<div class="panel idolCard"><canvas data-portrait="'+c.id+'"></canvas><div class="stack"><h3>'+esc(c.name)+' <span class="pill">'+(ok?"解放済み":"未解放")+'</span></h3><div class="muted">'+esc(c.profile)+'</div>'+(ok?'<div>Lv. '+(s?.level||1)+'</div>':'')+'<div class="row"><button class="small secondary" data-detail="'+c.id+'">プロフィール</button>'+(!ok?'<button class="small" data-idol-unlock="'+c.id+'" '+(data.money<idolPrice(c)?"disabled":"")+'>解放 '+yen(idolPrice(c))+'</button>':'')+'</div></div></div>'}).join("")+'</div></section>');
 app.querySelectorAll("[data-portrait]").forEach(x=>portrait(x,x.dataset.portrait));app.querySelectorAll("[data-detail]").forEach(x=>x.onclick=()=>detail(x.dataset.detail));app.querySelectorAll("[data-idol-unlock]").forEach(x=>x.onclick=()=>unlockIdol(x.dataset.idolUnlock));
}
function depart(){songMap()}
function detail(id){
 let c=CHARACTERS.find(x=>x.id===id),s=data.chars[id]||{level:1,xp:0,plays:0,clears:0},ok=data.unlocked.includes(id);
 mount("detail",'<section class="screen detailScreen">'+renderHeader(c.name,"idols")+'<div class="detailArt"><canvas id="detailPortrait"></canvas></div><div class="body"><div class="panel stack"><h2>'+esc(c.name)+'</h2><p>'+esc(c.profile)+'</p>'+(ok?'<p>Lv. '+s.level+'　EXP '+s.xp+'/'+xpNeed(s.level,true)+'</p><div class="progressBar"><i style="width:'+clamp(s.xp/xpNeed(s.level,true)*100,0,100)+'%"></i></div><p>プレイ '+s.plays+'回　クリア '+s.clears+'回</p>':'<span class="pill">未解放</span><button id="detailUnlock" '+(data.money<idolPrice(c)?"disabled":"")+'>解放 '+yen(idolPrice(c))+'</button>')+'</div></div></section>');
 portrait($("#detailPortrait"),id);if($("#detailUnlock"))$("#detailUnlock").onclick=()=>unlockIdol(id)
}
function songBy(id){if(id==="tutorial")return {id:"tutorial",title:"First Sparkle",bpm:165,duration:96.136349,offset:0,preview:28,audio:"assets/music/tutorial.wav"};let s=SONGS.find(z=>z.id===id);return {...s,...data.songMeta[id]}}
function isUnlocked(s){return data.songs.includes(s.id)||s.unlock===0||s.unlock==="clear3"&&data.clears>=3||s.id==="tutorial"}
function rank(score){return score===1000000?"S":score>=950000?"AA":score>=900000?"A":score>=800000?"B":score>=700000?"C":"D"}
function songs(tutorial=false){sync();let list=tutorial?[songBy("tutorial")]:SONGS.map(s=>songBy(s.id));mount("songs",'<section class="screen">'+renderHeader(tutorial?"チュートリアル":"楽曲選択","map")+stats()+'<div class="body">'+list.map((s,i)=>{let ok=isUnlocked(s);return '<div class="panel stack song"><div class="songrow"><div class="cardArt" style="background:linear-gradient(135deg,'+BG[i%3].sky+',#e9c5d9)">♫</div><div><h3>'+esc(s.title)+'</h3><div class="muted">BPM '+s.bpm+'　'+Math.floor(s.duration/60)+':'+String(Math.floor(s.duration%60)).padStart(2,"0")+'</div>'+(!ok?'<p class="muted">解放：'+(typeof s.unlock==="number"?yen(s.unlock):"3回クリア")+'</p>':'')+'</div></div><div class="row">'+(ok?DIFF.map(d=>'<button class="small '+(d==="NORMAL"?"blue":"")+'" data-song="'+s.id+'" data-diff="'+d+'">'+d+'</button>').join(""):typeof s.unlock==="number"?'<button class="small" data-unlock="'+s.id+'" '+(data.money<s.unlock?"disabled":"")+'>解放 '+yen(s.unlock)+'</button>':'<span class="pill">未解放</span>')+'</div><div class="muted">'+DIFF.map(d=>d+' '+(data.best[s.id+"_"+d]?.score?.toLocaleString()||"—")).join(" ／ ")+'</div></div>'}).join("")+'</div></section>');app.querySelectorAll("[data-song]").forEach(x=>x.onclick=()=>prepare(x.dataset.song,x.dataset.diff));app.querySelectorAll("[data-unlock]").forEach(x=>x.onclick=()=>{let s=songBy(x.dataset.unlock);if(data.money>=s.unlock){data.money-=s.unlock;data.songs.push(s.id);save();songs()}})}
function prepare(id,diff){
 let s=songBy(id),isT=id==="tutorial";sync();preparingSongId=id;
 const available=CHARACTERS.filter(c=>data.unlocked.includes(c.id));let chosen=available.some(c=>c.id===data.char)?data.char:available[0]?.id;
 mount("prepare",'<section class="screen">'+renderHeader("出発準備","map")+'<div class="body"><div class="panel stack prepSong"><h2>'+esc(s.title)+'</h2><p>'+diff+'　BPM '+s.bpm+'</p><p>消費スタミナ：'+(isT?0:10)+'　<span class="muted">現在 '+data.stamina+' / '+maxStamina()+'</span></p></div><div class="panel stack prepIdols"><h3>出発するアイドル</h3><div class="prepareIdolList" role="group" aria-label="使用するアイドル">'+available.map(c=>'<button type="button" class="prepareIdol '+(c.id===chosen?"is-selected":"")+'" data-prep-idol="'+esc(c.id)+'" aria-pressed="'+(c.id===chosen)+'" style="--idol-accent:'+({ayumu:"#e25a9b",chihaya:"#2743d2"}[c.id]||c.color||"#eeb5ca")+'"><canvas data-prep-portrait="'+esc(c.id)+'"></canvas><b>'+esc(c.name)+'</b><span class="muted">Lv. '+(data.chars[c.id]?.level||1)+'</span></button>').join("")+'</div></div><div class="panel stack"><label for="bgSelect">ステージ背景</label><select id="bgSelect">'+BG.filter(b=>data.bgs.includes(b.id)).map(b=>'<option value="'+b.id+'" '+(data.selectedBG===b.id?"selected":"")+'>'+esc(b.name)+'</option>').join("")+'</select><p class="muted">J / SPACE：ジャンプ　P：一時停止</p></div><button id="play" '+(!chosen||!isT&&data.stamina<10?"disabled":"")+'>'+(!isT&&data.stamina<10?"スタミナ不足":"出発！")+'</button></div></section>');
 app.querySelectorAll("[data-prep-portrait]").forEach(cv=>portrait(cv,cv.dataset.prepPortrait));
 const cards=[...app.querySelectorAll("[data-prep-idol]")];cards.forEach(b=>b.onclick=()=>{chosen=b.dataset.prepIdol;cards.forEach(c=>{let selected=c.dataset.prepIdol===chosen;c.classList.toggle("is-selected",selected);c.setAttribute("aria-pressed",String(selected))})});
 $("#play").onclick=()=>{if(!chosen)return;data.char=chosen;data.selectedBG=$("#bgSelect").value;save();startGame(s,diff,{tutorial:isT})}
}
function shop(){mount("shop",'<section class="screen">'+renderHeader("ショップ")+stats()+'<div class="body"><h3>スタミナ回復</h3>'+ITEMS.map(i=>'<div class="panel stack"><b>'+i.name+'</b><span class="muted">+'+i.amount+'　所持 '+data.items[i.id]+'個</span><div class="row"><button class="small" data-buy="'+i.id+'" '+(data.money<i.price?"disabled":"")+'>購入 '+yen(i.price)+'</button><button class="small green" data-use="'+i.id+'" '+(!data.items[i.id]?"disabled":"")+'>使用</button></div></div>').join("")+'<h3>ステージ背景</h3>'+BG.map(b=>'<div class="panel row spread"><b>'+b.name+'</b>'+(data.bgs.includes(b.id)?'<span class="pill">解放済み</span>':'<button class="small" data-bg="'+b.id+'" '+(data.money<b.price?"disabled":"")+'>'+yen(b.price)+'</button>')+'</div>').join("")+'</div></section>');app.querySelectorAll("[data-buy]").forEach(x=>x.onclick=()=>{let i=ITEMS.find(z=>z.id===x.dataset.buy);if(data.money>=i.price){data.money-=i.price;data.items[i.id]++;save();shop()}});app.querySelectorAll("[data-use]").forEach(x=>x.onclick=()=>{let i=ITEMS.find(z=>z.id===x.dataset.use);if(data.items[i.id]){data.items[i.id]--;data.stamina+=i.amount;data.last=Date.now();save();shop()}});app.querySelectorAll("[data-bg]").forEach(x=>x.onclick=()=>{let b=BG.find(z=>z.id===x.dataset.bg);if(data.money>=b.price){data.money-=b.price;data.bgs.push(b.id);checkAch();save();shop()}})}
function missions(){sync();mount("missions",'<section class="screen">'+renderHeader("デイリーミッション")+'<div class="body">'+dailyTasks().map(t=>'<div class="panel stack"><div class="row spread"><b>'+t.label+'</b><span>'+Math.min(t.v,t.n)+'/'+t.n+'</span></div><div class="progressBar"><i style="width:'+clamp(t.v/t.n*100,0,100)+'%"></i></div><button class="small green" data-claim="'+t.id+'" '+(t.v<t.n||data.daily.claims.includes(t.id)?"disabled":"")+'>'+(data.daily.claims.includes(t.id)?"受取済み":"受け取る "+yen(t.m))+'</button></div>').join("")+'</div></section>');app.querySelectorAll("[data-claim]").forEach(x=>x.onclick=()=>{let t=dailyTasks().find(z=>z.id===x.dataset.claim);if(t.v>=t.n&&!data.daily.claims.includes(t.id)){data.daily.claims.push(t.id);data.money+=t.m;save();missions()}})}
function awards(){mount("awards",'<section class="screen">'+renderHeader("実績・称号")+'<div class="body">'+achievements().map(a=>'<div class="panel row spread"><div><b>'+a.label+'</b><div class="muted">'+(data.ach.includes(a.id)?"達成済み":"未達成")+'</div></div><button class="small" data-title="'+a.id+'" '+(!data.ach.includes(a.id)?"disabled":"")+'>'+(data.title===a.id?"設定中":"称号に設定")+'</button></div>').join("")+'<h3>自己ベスト</h3><div class="panel stack">'+Object.entries(data.best).map(([k,v])=>'<div class="row spread"><span>'+esc(songBy(k.split("_")[0]).title)+' '+k.split("_")[1]+'</span><b>'+v.score.toLocaleString()+' '+rank(v.score)+'</b></div>').join("")+(Object.keys(data.best).length?"":"記録はまだありません")+'</div></div></section>');app.querySelectorAll("[data-title]").forEach(x=>x.onclick=()=>{data.title=x.dataset.title;save();awards()})}
function mail(){mount("mail",'<section class="screen">'+renderHeader("プレゼントボックス")+'<div class="body">'+(data.gifts.length?data.gifts.map((g,i)=>'<div class="panel row spread"><span>'+esc(g.name)+'<br><b>'+yen(g.money||0)+'</b></span><button class="small green" data-gift="'+i+'">受け取る</button></div>').join("")+'<button id="allGifts">一括受け取り</button>':'<div class="panel">プレゼントはありません</div>')+'</div></section>');app.querySelectorAll("[data-gift]").forEach(x=>x.onclick=()=>{let g=data.gifts.splice(+x.dataset.gift,1)[0];data.money+=g.money||0;save();mail()});if($("#allGifts"))$("#allGifts").onclick=()=>{data.money+=data.gifts.reduce((s,g)=>s+(g.money||0),0);data.gifts=[];save();mail()}}
function settings(){mount("settings",'<section class="screen">'+renderHeader("設定","title")+'<div class="body"><div class="panel stack"><label>プレイヤー名</label><input id="name" value="'+esc(data.name)+'"><label>BGM音量</label><input type="range" id="vol" min="0" max="1" step=".05" value="'+data.settings.volume+'"><label>効果音音量</label><input type="range" id="se" min="0" max="1" step=".05" value="'+data.settings.se+'"><button id="saveSettings">保存</button></div><button class="secondary" data-go="editor">制作向け：譜面エディタ</button><button class="secondary" data-go="office">事務所</button></div></section>');$("#saveSettings").onclick=()=>{data.name=$("#name").value.trim()||"プロデューサー";data.settings.volume=+$("#vol").value;data.settings.se=+$("#se").value;if(music)music.volume=data.settings.volume;save();toast("保存しました")}}

let mapFocus=0,mapPreviewToken=0,preparingSongId="";
const MAP_NODES=[{x:25,y:74},{x:70,y:58},{x:27,y:40},{x:73,y:24},{x:35,y:12},{x:80,y:85}];
function mapSongs(){return [...SONGS.map(s=>songBy(s.id)),songBy("tutorial")]}
function songMap(){
 sync();let all=mapSongs();
 mount("map",'<section class="screen mapScreen">'+renderHeader("楽曲マップ","office")+stats()+'<div class="songMap"><div class="mapPark"></div><div class="mapBlocks">'+Array.from({length:16},(_,i)=>'<i style="left:'+((i*37+8)%94)+'%;top:'+((i*19+15)%94)+'%;background:'+['#f2d8cb','#d1dfeb','#e9c9df','#f8e5b9'][i%4]+'"></i>').join("")+'</div><div class="mapPath"></div>'+all.map((s,i)=>{let p=MAP_NODES[i],ok=isUnlocked(s);return '<button class="mapNode '+(i===mapFocus?"selected ":"")+(!ok?"locked ":"")+(s.id==="tutorial"?"tutorialNode":"")+'" data-node="'+i+'" style="left:'+p.x+'%;top:'+p.y+'%"><span class="mapDot">'+(s.id==="tutorial"?"★":ok?"♪":"🔒")+'</span><span class="mapLabel">'+esc(s.id==="tutorial"?"チュートリアル":s.title)+'</span></button>'}).join("")+'<span class="mapStart">START</span><span class="mapGoal">LIVE</span><div id="mapPopup" class="mapPopup" hidden></div></div><p class="mapHint muted">エリアをタップ・クリック ／ WASD・Jで選択</p></section>');
 app.querySelectorAll("[data-node]").forEach(b=>b.onclick=()=>{mapFocus=+b.dataset.node;songDifficulty(all[mapFocus].id)});
}
function closeMapPopup(){mapPreviewToken++;stopDemo();if(screen==="map"){if(musicKey.startsWith("office:")&&music)music.play().catch(()=>{});else if(!music)playOfficeBGM(period())}let el=$("#mapPopup");if(el){el.hidden=true;el.innerHTML=""}}
function songDifficulty(id){
 if(screen!=="map")return;let s=songBy(id),ok=isUnlocked(s),isT=id==="tutorial",cost=isT?0:10,popup=$("#mapPopup"),map=$(".songMap");
 if(!popup)return;closeMapPopup();let token=mapPreviewToken;
 mapFocus=mapSongs().findIndex(x=>x.id===id);app.querySelectorAll("[data-node]").forEach((b,i)=>b.classList.toggle("selected",i===mapFocus));
 popup.innerHTML='<div class="mapPopupTitle"><strong>'+esc(isT?"チュートリアル":s.title)+'</strong><button class="small secondary" id="mapClose" aria-label="閉じる">×</button></div><div class="mapPopupMeta"><span>BPM '+s.bpm+' ／ '+Math.floor(s.duration/60)+':'+String(Math.floor(s.duration%60)).padStart(2,"0")+'</span></div>'+(ok?DIFF.map(d=>'<button class="mapDiff '+(d==="NORMAL"?"blue":"")+'" data-difficulty="'+d+'"><b>'+d+'</b><span>消費 '+cost+'</span><span>BEST '+(data.best[id+"_"+d]?.score?.toLocaleString()||"—")+'</span></button>').join(""):'<div class="mapLocked"><b>未解放</b><span>'+(typeof s.unlock==="number"?"解放料金 "+yen(s.unlock):"3回クリアで解放")+'</span>'+(typeof s.unlock==="number"?'<button class="small" id="mapUnlock" '+(data.money<s.unlock?"disabled":"")+'>解放する</button>':'')+'</div>');
 popup.hidden=false;
 const position=()=>{if(popup.hidden)return;const node=app.querySelector('[data-node="'+mapFocus+'"]');if(!node)return;const w=popup.offsetWidth,h=popup.offsetHeight,anchor=node.offsetTop;let y=anchor-node.offsetHeight/2-h-6;if(y<6)y=anchor+node.offsetHeight/2+6;popup.style.left=clamp(node.offsetLeft-w/2,6,Math.max(6,map.clientWidth-w-6))+"px";popup.style.top=clamp(y,6,Math.max(6,map.clientHeight-h-6))+"px"};
 position();requestAnimationFrame(position);$("#mapClose").onclick=closeMapPopup;
 const preview=async()=>{stopDemo();let my=++mapPreviewToken,url=await audioURL(s);if(!((screen==="map"&&!popup.hidden&&popup.isConnected)||(screen==="prepare"&&preparingSongId===s.id))||my!==mapPreviewToken){if(url.startsWith("blob:"))URL.revokeObjectURL(url);return}if(!url)return;if(musicKey.startsWith("office:")&&music)music.pause();let a=new Audio(url);demo=a;a.volume=data.settings.volume;a.loop=true;a.addEventListener("loadedmetadata",()=>{if(demo===a&&Number.isFinite(a.duration))a.currentTime=Math.min(s.preview||0,Math.max(0,a.duration-.1))},{once:true});a.play().catch(()=>{if(demo===a){stopDemo();if(screen==="map"||screen==="prepare"){if(musicKey.startsWith("office:")&&music)music.play().catch(()=>{});else playOfficeBGM(period())}}})};
 preview();
 app.querySelectorAll("[data-difficulty]").forEach(b=>b.onclick=()=>prepare(id,b.dataset.difficulty));
 if($("#mapUnlock"))$("#mapUnlock").onclick=()=>{if(data.money>=s.unlock){data.money-=s.unlock;data.songs.push(id);save();songMap();songDifficulty(id)}};
}
function moveMap(k){let old=MAP_NODES[mapFocus],dx=k==="a"?-1:k==="d"?1:0,dy=k==="w"?-1:k==="s"?1:0,best=-1,cost=Infinity;for(let i=0;i<MAP_NODES.length;i++){if(i===mapFocus)continue;let q=MAP_NODES[i],x=q.x-old.x,y=q.y-old.y,forward=x*dx+y*dy;if(forward<=0)continue;let perp=Math.abs(x*dy-y*dx),v=forward+perp*1.6;if(v<cost){cost=v;best=i}}if(best<0)best=(mapFocus+(k==="w"||k==="d"?1:-1)+MAP_NODES.length)%MAP_NODES.length;closeMapPopup();mapFocus=best;app.querySelectorAll("[data-node]").forEach((b,i)=>b.classList.toggle("selected",i===best))}
document.addEventListener("keydown",e=>{if(screen!=="map"||e.repeat||["INPUT","SELECT","TEXTAREA"].includes(e.target.tagName))return;let k=e.key.toLowerCase();if(["w","a","s","d"].includes(k)){e.preventDefault();moveMap(k)}else if(k==="j"){e.preventDefault();songDifficulty(mapSongs()[mapFocus].id)}})

// Audio: bundled files or original/authorized local audio imported through editor.
let dbPromise;function db(){return dbPromise??=new Promise((res,rej)=>{let q=indexedDB.open("run_master_audio",1);q.onupgradeneeded=()=>q.result.createObjectStore("audio");q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}
async function getBlob(id){try{let d=await db();return await new Promise(r=>{let q=d.transaction("audio").objectStore("audio").get(id);q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)})}catch{return null}}
async function putBlob(id,blob){let d=await db();await new Promise((r,j)=>{let t=d.transaction("audio","readwrite");t.objectStore("audio").put(blob,id);t.oncomplete=r;t.onerror=()=>j(t.error)})}
async function audioURL(s){let b=await getBlob(s.id);return b?URL.createObjectURL(b):s.audio||""}
function effect(kind){try{if(!actx||actx.state!=="running"||data.settings.se<=0)return;let o=actx.createOscillator(),gain=actx.createGain(),t=actx.currentTime;o.type=kind==="miss"?"triangle":"sine";o.frequency.setValueAtTime(kind==="miss"?165:450,t);o.frequency.exponentialRampToValueAtTime(kind==="miss"?75:720,t+.08);gain.gain.setValueAtTime(.06*data.settings.se,t);gain.gain.exponentialRampToValueAtTime(.0001,t+.1);o.connect(gain).connect(actx.destination);o.start();o.stop(t+.11);o.onended=()=>{o.disconnect();gain.disconnect()}}catch{}}
function defaultChart(s,diff,onsets=[]){let beat=60/s.bpm,duration=s.duration,events=[],floors=[{t:-2,end:duration+2,level:0}],step=diff==="HARD"?2:4,offset=s.offset||0;let i=0;for(let t=offset+beat*4;t<duration-4;t+=beat*step){if(t<1)continue;let at=t;if(onsets.length){let near=onsets.reduce((a,x)=>Math.abs(x-t)<Math.abs(a-t)?x:a,Infinity);if(Math.abs(near-t)<beat*.12)at=near}let type="jump";events.push({id:"e"+i,t:+at.toFixed(4),type,level:0});if(i%3===0)events.push({id:"c"+i,t:+(at+beat*1.5).toFixed(4),type:"coin",level:0,value:[1,5,10,50,100][i%5]});i++}
 // Secondary islands offer optional high routes; the lower route remains navigable.
 for(let t=offset+beat*12;t<duration-6;t+=beat*24){floors.push({t:t,end:Math.min(t+beat*8,duration-4),level:1});if(diff==="HARD"){floors.push({t:t+beat*3,end:t+beat*6,level:2});floors.push({t:t+beat*4.5,end:t+beat*5.5,level:3})}}
 if(diff==="HARD"&&duration>25){let holes=[];for(let at=offset+beat*32;at<duration-10;at+=beat*48){if(at>4)holes.push([at,at+beat*.42])}if(holes.length){floors.splice(0,1);let prev=-2;for(let [a,b] of holes){floors.push({t:prev,end:a,level:0});floors.push({t:a-beat*.7,end:b+beat*.8,level:1});prev=b;for(let j=events.length-1;j>=0;j--)if(events[j].t>=a-beat&&events[j].t<=b+beat)events.splice(j,1)}floors.push({t:prev,end:duration+2,level:0})}}
 return {version:1,bpm:s.bpm,duration,offset,events,floors,backgrounds:[{t:0,id:"selected"}]}}
// Older charts remain usable: former slide obstacles are now jump obstacles.
function jumpOnlyChart(chart){const result=clone(chart);result.events=result.events.map(e=>e.type==="slide"?{...e,type:"jump"}:e);return result}
function chartFor(s,d){if(s.id==="tutorial")return tutorialChart(s,d);let stored=data.charts[s.id+"_"+d]||window.RUN_CHARTS?.[s.id+"_"+d];return stored?jumpOnlyChart(stored):defaultChart(s,d)}
// A dedicated, ordered tutorial chart; real beat-grid events, not a random chart.
function tutorialChart(s,d){
 const beat=60/s.bpm,duration=s.duration,total=Math.floor(duration/beat),offset=s.offset||0;
 const at=n=>+(offset+n*beat).toFixed(4),starts=[0,.16,.29,.43,.60,.90,1].map(p=>Math.floor(total*p));
 const [intro,coins,upper,pits,mixed,finish]=starts,events=[],floors=[],gaps=[];
 const add=(n,type,level=0,value=5)=>{const t=at(n)-(type==="jump"?beat*.5:0);if(t>0&&t<duration-3)events.push({id:"tutorial_"+events.length,t:+t.toFixed(4),type,level,...(type==="coin"?{value}:{})})};
 const platform=(a,b,level)=>floors.push({t:at(a),end:at(b),level});
 const hole=(a,width=1.08)=>{if(at(a+width)<duration-4)gaps.push({t:at(a),end:at(a+width)})};
 // Learn the jump in isolation, with generous space between obstacles.
 for(let n=12;n<coins-3;n+=12)add(n,"jump");
 // Walk directly through coins; no mandatory jump.
 for(let n=coins+5;n<upper-3;n+=3)add(n,"coin",0,5);
 // An optional elevated route with a long landing window and coins on top.
 platform(upper+8,pits-6,1);
 for(let n=upper+13;n<pits-8;n+=4)add(n,"coin",1,10);
 add(upper+5,"coin",0,5);
 // A one-beat gap, then a second slightly wider gap. No platforms bridge them.
 hole(pits+10,1);hole(pits+25,1.12);
 add(pits+17,"coin",0,10);
 // Repeat the three skills with clear approaches and safe landing zones.
 add(mixed+6,"jump");add(mixed+10,"coin",0,10);
 platform(mixed+15,mixed+35,1);platform(mixed+23,mixed+31,2);
 for(let n=mixed+19;n<mixed+34;n+=5)add(n,"coin",1,10);
 for(let n=mixed+25;n<mixed+31;n+=3)add(n,"coin",2,50);
 hole(mixed+42,d==="HARD"?1.22:1.08);add(mixed+49,"coin",0,10);
 for(let n=mixed+55;n<finish-4;n+=d==="HARD"?6:10)add(n,"jump");
 let prev=-2;for(const gap of gaps.sort((a,b)=>a.t-b.t)){if(gap.t>prev){floors.push({t:prev,end:gap.t,level:0});prev=gap.end}}floors.push({t:prev,end:duration+2,level:0});
 const guide=[
  {t:0,text:"障害物はジャンプで避けよう！"},
  {t:at(coins),text:"コインは通り抜けるとゲットできるよ！"},
  {t:at(upper),text:"ジャンプで上のレーンに乗ってみよう！"},
  {t:at(pits),text:"穴に落ちるとゲームオーバー！ ジャンプで飛び越えよう！"},
  {t:at(mixed),text:"今までの練習を活かして走ろう！"},
  {t:at(finish),text:"ライブ会場はもうすぐ！ 最後まで走り抜けよう！"}
 ];
 return {version:1,bpm:s.bpm,duration,offset,events:events.sort((a,b)=>a.t-b.t),floors,gaps,guide,backgrounds:[{t:0,id:"selected"}]};
}
function updateTutorialGuide(r){
 if(!r.opt.tutorial)return;
 const el=$("#tutorialGuide");if(!el)return;
 const current=(r.chart.guide||[]).findLast(x=>x.t<=r.clock);
 if(current&&el.textContent!==current.text)el.textContent=current.text;
}
function drawTutorialGaps(ctx,r){
 if(!r.opt.tutorial)return;
 for(const gap of r.chart.gaps||[]){
  const x=PLAYER_X+(gap.t-r.clock)*SPEED,w=(gap.end-gap.t)*SPEED,y=LEVEL_Y[0];
  if(x+w<0||x>W)continue;
  const fill=ctx.createLinearGradient(0,y,0,H);fill.addColorStop(0,"#504653");fill.addColorStop(1,"#211d2d");ctx.fillStyle=fill;ctx.fillRect(x,y,w,H-y);
  ctx.fillStyle="#746575";ctx.fillRect(x,y,4,H-y);ctx.fillRect(x+w-4,y,4,H-y);
 }
}
function scoreOf(r){let counted=r.events.filter(e=>e.type==="jump").length;if(!counted)return 0;return Math.min(1000000,Math.round((r.perfect+r.good*.5)/counted*1000000))}
function gameHTML(s,diff){return '<section class="screen gameScreen"><div class="hud"><div class="row spread"><span class="muted">HP</span><div class="progressBar" style="flex:1"><i id="hp" style="width:100%"></i></div><b id="hpVal">100</b></div><div class="row spread"><b id="score" class="score">0000000</b><b id="combo">0 COMBO</b><span id="coins">¥0</span></div><div class="progressBar"><i id="progress" style="background:#e8a9c4;width:0"></i></div><div class="row spread muted"><span>'+esc(s.title)+'</span><span>'+diff+'</span></div></div><div class="gameFrame" id="gameFrame"><canvas id="field" width="'+W+'" height="'+H+'"></canvas><div id="judge" class="judge"></div>'+(s.id==="tutorial"?'<div class="tutorialGuide" id="tutorialGuide" role="status" aria-live="polite"></div>':'')+'</div><div class="controls" id="runControls" style="flex-direction:'+(data.settings.flipControls?"row-reverse":"row")+'"><button class="control" id="jump">JUMP</button><button class="control blue" id="pause" aria-label="一時停止">PAUSE</button></div></section>'}
async function throughBlack(r,change){
 if(run!==r)return false;
 const layer=document.createElement("div");layer.className="sceneDissolve";layer.setAttribute("aria-hidden","true");document.body.append(layer);
 const duration=matchMedia("(prefers-reduced-motion: reduce)").matches?70:240;
 async function fade(from,to){
  layer.style.opacity=String(from);
  if(typeof layer.animate!=="function"){layer.style.opacity=String(to);await new Promise(resolve=>setTimeout(resolve,duration));return}
  let anim=layer.animate([{opacity:from},{opacity:to}],{duration,easing:"ease-in-out",fill:"forwards"});
  try{await anim.finished}catch{}layer.style.opacity=String(to);anim.cancel()
 }
 try{await fade(0,1);if(run!==r)return false;change();await fade(1,0);return run===r}finally{layer.remove()}
}
// Priming occurs synchronously in the departure button's user gesture.
function primeRunAudio(r){
 try{if(navigator.audioSession)navigator.audioSession.type="playback"}catch{}
 try{
  if(!actx||actx.state==="closed"||actx.state==="interrupted")actx=new (window.AudioContext||window.webkitAudioContext)();
  const c=actx;c.resume().catch(()=>{});const source=c.createBufferSource();source.buffer=c.createBuffer(1,1,c.sampleRate);source.connect(c.destination);source.onended=()=>{try{source.disconnect()}catch{}};source.start();
 }catch{}
 try{
  const m=demo||new Audio();demo=null;r.media=m;r.mediaPhase="priming";
  r.oldMediaURL=m.src?.startsWith("blob:")?m.src:"";m.pause();m.loop=false;m.preload="auto";m.muted=true;m.volume=0;
  if(!m.getAttribute("src")&&r.s.audio)m.src=r.s.audio;
  if(m.getAttribute("src"))m.play().then(()=>{if(r.mediaPhase==="priming")m.pause()}).catch(()=>{});
 }catch{}
}
async function prepareRunMedia(r,blob){
 const m=r.media;if(!m)return false;
 r.mediaPhase="ready";m.pause();
 try{
  r.mediaURL=URL.createObjectURL(blob);m.src=r.mediaURL;m.loop=false;m.muted=false;m.volume=clamp(Number(data.settings.volume??.8),0,1);m.preload="auto";
  if(r.oldMediaURL){URL.revokeObjectURL(r.oldMediaURL);r.oldMediaURL=""}
  await new Promise(resolve=>{let done=()=>{clearTimeout(timer);m.removeEventListener("loadedmetadata",done);m.removeEventListener("error",done);resolve()};let timer=setTimeout(done,3500);m.addEventListener("loadedmetadata",done);m.addEventListener("error",done);m.load();if(m.readyState>=1)done()});
  return Number.isFinite(m.duration)&&m.duration>0&&!m.error
 }catch{return false}
}
function disposeRunMedia(r){
 if(!r)return;r.mediaPhase="closed";
 if(r.media){try{r.media.pause();r.media.removeAttribute("src");r.media.load()}catch{}r.media=null}
 for(const url of [r.mediaURL,r.oldMediaURL])if(url)URL.revokeObjectURL(url);
 r.mediaURL=r.oldMediaURL="";
}
function chargeRun(r){
 if(r.charged||r.opt.tutorial||r.opt.test)return true;
 sync();if(data.stamina<10){toast("スタミナ不足");return false}
 if(data.stamina>=maxStamina())data.last=Date.now();data.stamina-=10;data.plays++;data.daily.plays++;data.chars[data.char].plays++;r.charged=true;save();return true
}
async function startGame(s,diff,opt={}){
 sync();if(!opt.tutorial&&!opt.test&&data.stamina<10){toast("スタミナ不足");return}
 stopMusic();let chart=opt.chart?jumpOnlyChart(opt.chart):chartFor(s,diff),start=clamp(opt.start||0,0,Math.max(0,chart.duration-.1));
 let r=run={s,diff,chart,opt,clock:start,previous:start,base:performance.now(),anchor:start,paused:true,over:false,finished:false,hp:100,perfect:0,good:0,miss:0,combo:0,maxCombo:0,coins:0,inv:0,py:LEVEL_Y[0],level:0,ground:true,action:"run",actionStart:-999,actionEnd:-999,jumpY:0,startY:LEVEL_Y[0],velocity:0,events:chart.events.map(e=>({...e,done:e.t<start})),bg:data.selectedBG,lastJudge:-999,lastBeat:-1,audioBuffer:null,audioSource:null,audioGain:null,audioEnded:false,charged:false,counting:false,countOverlay:null,resetAudioOnResume:false,lastAudioClock:null,lastAudioWall:0};
 primeRunAudio(r);
 const controller=new AbortController();
 if(!await throughBlack(r,()=>{mount("loading",'<section class="screen loadingScreen"><div class="loadingCenter" id="loadStatus" role="status"><canvas id="loadingIdol" width="576" height="624" aria-hidden="true"></canvas><h2>Now loading<span class="loadingDots">...</span></h2></div><button class="small secondary" id="loadCancel">戻る</button></section>');
 const lc=$("#loadingIdol"),lctx=lc.getContext("2d"),loadStart=performance.now(),loadIdol=data.char;
 function animateLoad(t){if(run!==r||screen!=="loading"||!lc.isConnected)return;lctx.clearRect(0,0,lc.width,lc.height);lctx.imageSmoothingQuality="high";sprite(lctx,loadIdol,"run",0,0,lc.width,lc.height,(t-loadStart)/1000);requestAnimationFrame(animateLoad)}requestAnimationFrame(animateLoad);
 }))return;
 function leave(){if(run!==r)return;controller.abort();stopRunAudio(r);disposeRunMedia(r);run=null;if(opt.test)renderEditor();else{songMap();playOfficeBGM(period())}}
 $("#loadCancel").onclick=leave;
 let url="";
 try{
   url=await audioURL(s);if(!url)throw Error("No audio");
   const response=await fetch(url,{signal:controller.signal});if(!response.ok)throw Error("Audio HTTP "+response.status);
   const blob=await response.blob(),bytes=await blob.arrayBuffer();if(run!==r||screen!=="loading")return;
   if(!actx||actx.state==="closed")actx=new (window.AudioContext||window.webkitAudioContext)();r.audioBuffer=await actx.decodeAudioData(bytes);
   if(run!==r||screen!=="loading")return;r.mediaReady=await prepareRunMedia(r,blob);r.audioMode=r.mediaReady?"media":"web";
   if(run!==r||screen!=="loading")return;
   if(!opt.chart&&(opt.tutorial||!data.charts[s.id+"_"+diff])&&Math.abs(r.audioBuffer.duration-chart.duration)>1){
      const dur=r.audioBuffer.duration;chart=opt.tutorial?tutorialChart({...s,duration:dur},diff):defaultChart({...s,duration:dur},diff);r.chart=chart;r.events=chart.events.map(e=>({...e,done:e.t<start}));r.s={...s,duration:dur};
   }
   // Only mount the actual playfield after the complete track has been decoded.
   if(!await throughBlack(r,()=>{mount("game",gameHTML(s,diff));r.canvas=$("#field");r.ctx=r.canvas.getContext("2d");$("#jump").onpointerdown=e=>{e.preventDefault();input("jump")};$("#pause").onclick=()=>pauseRun();drawField(r,true)}))return;
   // Departure already unlocked the audio; no second Start button.
   if(await unlockRunAudio(r)){if(run===r&&screen==="game")countdown(3)}
   else if(run===r&&screen==="game"){r.counting=true;pauseRun("音声の再生許可が必要です。再開を押してください。")}

 }catch(err){
   if(run!==r||screen!=="loading")return;
   $("#loadStatus").innerHTML='<div class="panel stack"><h2>音源を読み込めませんでした</h2><button id="audioRetry">再試行</button></div>';
   $("#audioRetry").onclick=()=>{disposeRunMedia(r);startGame(s,diff,opt)};$("#loadCancel").onclick=leave;
 }finally{if(url.startsWith("blob:"))URL.revokeObjectURL(url)}
}
async function unlockRunAudio(r){
 if(run!==r||screen!=="game"||!r.audioBuffer)return false;
 if(r.audioMode==="media"&&r.mediaReady&&r.media){try{if(actx?.state!=="running")actx?.resume().catch(()=>{})}catch{}return true}
 try{if(navigator.audioSession&&navigator.audioSession.type!=="playback")navigator.audioSession.type="playback"}catch{}
 try{
  if(!actx||actx.state==="closed"||r.resetAudioOnResume||actx.state==="interrupted"){
   const old=actx;actx=new (window.AudioContext||window.webkitAudioContext)();r.resetAudioOnResume=false;
   if(old&&old!==actx&&old.state!=="closed")old.close().catch(()=>{});
  }
  if(actx.state!=="running"){
   let timer;
   try{await Promise.race([actx.resume(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("Audio resume timeout")),2500)})])}
   finally{clearTimeout(timer)}
  }
  if(run!==r||screen!=="game")return false;
  if(actx.state!=="running")throw Error("Audio suspended");
  return true;
 }catch{r.resetAudioOnResume=true;toast("音声が中断されています。もう一度タップしてください");return false}
}
function stopRunAudio(r){if(!r)return;r.playToken=(r.playToken||0)+1;r.mediaPlaying=false;r.mediaStarting=false;if(r.media)try{r.media.pause()}catch{};if(r.audioSource){const src=r.audioSource;r.audioSource=null;src.onended=null;try{src.stop()}catch{}try{src.disconnect()}catch{}}if(r.audioGain){try{r.audioGain.disconnect()}catch{}r.audioGain=null}}
function countdown(n){
 const r=run;if(!r||r.finished||r.over||screen!=="game")return;
 cancelAnimationFrame(frame);stopRunAudio(r);r.countOverlay?.remove();r.countOverlay=null;r.counting=true;r.paused=true;r.audioEnded=false;
 if(document.hidden||!r.audioBuffer){pauseRun("音声が中断されました。再開を押してください。");return}
 if(r.audioMode==="media"&&r.mediaReady&&r.media){
  try{const m=r.media;m.muted=false;m.volume=clamp(Number(data.settings.volume??.8),0,1);m.currentTime=clamp(r.clock,0,Math.max(0,m.duration-.001));r.countDeadline=performance.now()+n*1000;r.lastAudioClock=m.currentTime;r.lastAudioWall=performance.now();r.mediaStarting=false;showCountdown(r,n);return}catch{r.audioMode="web"}
 }
 if(!actx||actx.state!=="running"){pauseRun("音声が中断されました。再開を押してください。");return}
 // Schedule playback while processing the user's tap. The countdown uses the same
 // AudioContext clock as playback; no delayed setTimeout starts another source.
 r.anchor=r.clock;r.previous=r.clock;r.audioOffset=clamp(r.clock,0,Math.max(0,r.audioBuffer.duration-.001));r.audioTime=actx.currentTime+n;r.lastAudioClock=actx.currentTime;r.lastAudioWall=performance.now();
 try{
  const src=actx.createBufferSource(),gain=actx.createGain();src.buffer=r.audioBuffer;gain.gain.value=data.settings.volume;src.connect(gain);gain.connect(actx.destination);r.audioSource=src;r.audioGain=gain;
  src.onended=()=>{if(run===r&&r.audioSource===src)r.audioEnded=true};
  src.start(r.audioTime,r.audioOffset);
  if(!chargeRun(r)){pauseRun("スタミナ不足");return}
 }catch{pauseRun("音声の再生に失敗しました。再開を押してください。");return}
 showCountdown(r,n);
}
function showCountdown(r,n){
 const overlay=document.createElement("div");overlay.className="overlay";overlay.innerHTML='<div class="count">'+(n>0?n:"")+'</div>';$("#gameFrame").append(overlay);r.countOverlay=overlay;r.countNumber=n;
 drawField(r,true);updateHUD(r);frame=requestAnimationFrame(tick);
}
function clearCountdown(r){r.countOverlay?.remove();r.countOverlay=null;r.counting=false;r.paused=false}
function startPreparedMedia(r){
 if(r.mediaStarting)return;r.mediaStarting=true;const token=++r.playToken,m=r.media;
 let timer;const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("Media play timeout")),3000)});
 Promise.race([Promise.resolve().then(()=>m.play()),timeout]).then(()=>{
  if(run!==r||screen!=="game"||token!==r.playToken||!r.counting)return;
  if(!chargeRun(r)){pauseRun("スタミナ不足");return}
  r.mediaPlaying=true;r.mediaStarting=false;r.lastAudioClock=m.currentTime;r.lastAudioWall=performance.now();clearCountdown(r);frame=requestAnimationFrame(tick)
 }).catch(async()=>{
  if(run!==r||screen!=="game"||token!==r.playToken||!r.counting)return;
  m.pause();r.audioMode="web";r.mediaStarting=false;
  if(await unlockRunAudio(r)){if(run===r&&screen==="game"&&r.counting&&token===r.playToken)countdown(0)}
  else if(run===r&&screen==="game"&&r.counting&&token===r.playToken)pauseRun("音声の再生許可が必要です。再開を押してください。")
 }).finally(()=>clearTimeout(timer))
}
function pauseRun(reason=""){
 const r=run;if(!r||r.finished||r.over||(r.paused&&!r.counting))return;
 // Retain the last fully simulated frame, including position, judgement and HP.
 // Do not run physics forward to the audio position while pausing.
 r.paused=true;r.counting=false;stopRunAudio(r);cancelAnimationFrame(frame);r.countOverlay?.remove();r.countOverlay=null;
 drawField(r,true);updateHUD(r);
 const ov=document.createElement("div");ov.className="overlay";ov.innerHTML='<div class="panel"><h2>PAUSE</h2>'+(reason?'<p>'+esc(reason)+'</p>':'')+'<button id="resume">再開</button><button class="secondary" id="flipControls" aria-pressed="'+!!data.settings.flipControls+'">左右反転：'+(data.settings.flipControls?"ON":"OFF")+'</button><button class="secondary" id="quit">リタイア</button></div>';$("#gameFrame").append(ov);
 $("#resume").onclick=async()=>{let b=$("#resume");if(b.disabled)return;b.disabled=true;if(await unlockRunAudio(r)){if(run!==r||screen!=="game"||!ov.isConnected)return;ov.remove();countdown(3)}else if(b.isConnected)b.disabled=false};
 $("#flipControls").onclick=()=>{data.settings.flipControls=!data.settings.flipControls;save();const controls=$("#runControls"),button=$("#flipControls");controls.style.flexDirection=data.settings.flipControls?"row-reverse":"row";button.textContent="左右反転："+(data.settings.flipControls?"ON":"OFF");button.setAttribute("aria-pressed",String(data.settings.flipControls));};
 $("#quit").onclick=()=>{r.over=true;finish(false,true)}
}
function nowTime(r){if(r.audioMode==="media"&&r.mediaPlaying&&r.media)return r.media.currentTime;if(r.audioSource&&actx){return r.audioEnded?Math.min(r.chart.duration,r.audioBuffer.duration):r.anchor+Math.max(0,actx.currentTime-r.audioTime)}return r.clock}
function input(kind){let r=run;if(kind!=="jump"||screen!=="game"||!r||r.paused||r.over||r.finished)return;let t=nowTime(r),beat=60/r.chart.bpm;if(!r.ground||r.action==="jump")return;r.action="jump";r.actionStart=t;r.actionEnd=t+clamp(beat*2,.65,1.12);r.startY=r.py;r.jumpY=0;r.ground=false;r.velocity=0;effect("jump")}
function floorsAt(r,t){return r.chart.floors.filter(f=>t>=f.t&&t<=f.end).sort((a,b)=>b.level-a.level)}
function physics(r,dt){let t=r.clock,beat=60/r.chart.bpm,prevY=r.py,here=floorsAt(r,t);if(r.action==="jump"){let u=clamp((t-r.actionStart)/Math.max(.01,r.actionEnd-r.actionStart),0,1);let newY=r.startY-4*104*u*(1-u);r.py=newY;if(u>=.5){let hit=here.find(f=>prevY<=LEVEL_Y[f.level]+2&&newY>=LEVEL_Y[f.level]-2);if(hit){r.py=LEVEL_Y[hit.level];r.level=hit.level;r.ground=true;r.action="run"}}if(u>=1&&r.action==="jump"){r.action="run";r.velocity=0;r.ground=false}}else if(r.ground){let support=here.some(f=>f.level===r.level);if(!support){r.ground=false;r.velocity=0}}else{r.velocity+=650*dt;r.py+=r.velocity*dt;let hit=here.find(f=>prevY<=LEVEL_Y[f.level]+2&&r.py>=LEVEL_Y[f.level]);if(hit){r.py=LEVEL_Y[hit.level];r.level=hit.level;r.ground=true;r.action="run";r.velocity=0}}
if(r.py>(r.opt.tutorial?LEVEL_Y[0]+12:H+30)){gameOver("足場から落下");return}}
function judge(r,type){if(type==="PERFECT"){r.perfect++;r.combo++}else if(type==="GOOD"){r.good++;r.combo++}else if(type==="MISS"){r.miss++;r.combo=0;r.hp=Math.max(0,r.hp-10);r.inv=r.clock+1;effect("miss")}r.maxCombo=Math.max(r.maxCombo,r.combo);r.lastJudge=r.clock;let el=$("#judge");if(el){el.textContent=type;el.style.color=type==="MISS"?"#e66b83":type==="GOOD"?"#73a9ca":"#df8ab2";el.style.opacity="1"}if(r.hp<=0)gameOver("体力がなくなりました")}
function coinCenter(e){return LEVEL_Y[e.level||0]-(e.air?55:20)}
function collectCoin(r,e){
 e.done=true;e.collected=true;let value=Math.max(0,Math.floor(Number(e.value??1)||0));r.coins+=value;
 if(!r.opt.test&&!r.opt.tutorial){sync();data.money+=value;data.daily.coin+=value;save()}
 const el=$("#coins");if(el)el.textContent=yen(r.coins);effect("coin")
}
function evaluate(r){
 let beat=60/r.chart.bpm;
 for(let e of r.events){
  if(e.done)continue;
  const level=e.level||0,y=LEVEL_Y[level];
  if(e.type==="coin"){
   // Radius in stage units, including the width of the player's pickup area.
   const dx=Math.abs((e.t-r.clock)*SPEED);
   const dy=Math.abs((r.py-20)-coinCenter(e));
   // A character standing on another lane never collects this coin.
   if(dx<=31&&dy<=25&&(!r.ground||r.level===level)){collectCoin(r,e);continue}
   // Keep the item collectible until it has actually passed the player.
   if(r.clock>e.t+31/SPEED)e.done=true;
   continue;
  }
  const hitT=e.t+beat*.5;
  if(r.clock<hitT)continue;
  if(e.type!=="jump"){e.done=true;continue}
  if(r.clock<r.inv){e.done=true;judge(r,"PERFECT");continue}
  const otherLevel=r.ground&&r.level!==level&&Math.abs(r.py-y)>52;
  if(otherLevel){e.done=true;judge(r,"PERFECT");continue}
  const proper=r.py<y-23,otherAir=Math.abs(r.py-y)>64&&r.action!=="jump";
  if(proper||otherAir){
   e.done=true;
   const since=hitT-r.actionStart,near=since<=Math.max(.22,beat*.60)&&since>=-.10;
   judge(r,otherAir||near?"PERFECT":"GOOD");
  }else if(r.clock<hitT+.08){continue}
  else {e.done=true;judge(r,"MISS")}
  if(r.over)return;
 }
}
function tick(){
 const r=run;if(!r||r.over||r.finished||screen!=="game"||(r.paused&&!r.counting))return;
 if(document.hidden){pauseRun();return}
 const media=r.audioMode==="media"&&r.mediaReady&&r.media;
 if(media&&r.counting){
  const left=Math.ceil((r.countDeadline-performance.now())/1000);
  if(left>0){if(left!==r.countNumber&&r.countOverlay){r.countNumber=left;r.countOverlay.querySelector(".count").textContent=left}frame=requestAnimationFrame(tick);return}
  startPreparedMedia(r);return
 }
 if(!media&&(!actx||actx.state!=="running"||!r.audioSource)){r.resetAudioOnResume=true;pauseRun("音声が中断されました。再開を押してください。");return}
 if(media&&media.ended)r.audioEnded=true;
 if(media&&!r.audioEnded&&(!r.mediaPlaying||media.paused)){pauseRun("音声が中断されました。再開を押してください。");return}
 const audioNow=media?media.currentTime:actx.currentTime,wall=performance.now();
 if(audioNow>r.lastAudioClock){r.lastAudioClock=audioNow;r.lastAudioWall=wall}
 else if(!r.audioEnded&&wall-r.lastAudioWall>2500){r.resetAudioOnResume=true;pauseRun("音声を再接続します。再開を押してください。");return}
 if(r.counting){
  const left=Math.ceil(r.audioTime-actx.currentTime);
  if(left>0){if(left!==r.countNumber&&r.countOverlay){r.countNumber=left;r.countOverlay.querySelector(".count").textContent=left}frame=requestAnimationFrame(tick);return}
  clearCountdown(r)
 }
 let next=clamp(nowTime(r),r.clock,r.chart.duration);
 // Ordinary rendering delays must not send a resumed run straight back to pause.
 // Simulate short increments so coins and obstacles cannot be skipped by a slow frame.
 while(r.clock<next){let dt=Math.min(.05,next-r.clock);r.previous=r.clock;r.clock=Math.min(next,r.clock+dt);physics(r,dt);if(r.over)return;evaluate(r);if(r.over)return}
 drawField(r);updateHUD(r);
 if(r.audioEnded||r.clock>=r.chart.duration-.005){beginArrival(r);return}frame=requestAnimationFrame(tick)
}
function updateHUD(r){$("#hp").style.width=r.hp+"%";$("#hpVal").textContent=r.hp;$("#score").textContent=String(scoreOf(r)).padStart(7,"0");$("#combo").textContent=r.combo+" COMBO";$("#coins").textContent=yen(r.coins);$("#progress").style.width=(r.clock/r.chart.duration*100)+"%";if(r.clock-r.lastJudge>.65)$("#judge").style.opacity="0";$("#gameFrame").classList.remove("beat")}
function round(ctx,x,y,w,h,r=5){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
function cityLayer(ctx,time,color,far){
 const step=far?78:106,scroll=time*SPEED*(far?.30:.62),tile=Math.floor(scroll/step),shift=scroll-tile*step;
 for(let i=-2;i<Math.ceil(W/step)+2;i++){
  const id=tile+i,mod=((id%5)+5)%5,x=i*step-shift+(far?0:8),w=far?58+(mod%2)*9:70+(mod%3)*7,top=(far?128:205)+[0,30,13,42,22][mod],bottom=395;
  // Each building has its own silhouette, roof, facade, and windows.
  ctx.fillStyle=color;ctx.fillRect(x,top,w,bottom-top);
  ctx.fillStyle=far?"#dbe2ea":"#f5f0ed";ctx.fillRect(x-2,top-4,w+4,5);
  ctx.fillStyle=far?"#8295ad30":"#74627f22";ctx.fillRect(x+w-7,top+1,7,bottom-top-1);
  const cols=far?3:4,ww=far?8:10,gap=(w-12-cols*ww)/(cols-1);
  ctx.fillStyle=far?"#eaf1f5a8":"#fff5e5";
  for(let y=top+15;y+16<bottom-12;y+=far?24:29){for(let j=0;j<cols;j++){let wx=x+6+j*(ww+gap);ctx.fillRect(wx,y,ww,far?14:18);if(!far){ctx.fillStyle="#a9a6b54d";ctx.fillRect(wx,y+8,ww,1);ctx.fillStyle="#fff5e5"}}}
  if(!far){ctx.fillStyle="#8c8a9e";ctx.fillRect(x+w*.42,bottom-31,w*.2,31);ctx.fillStyle="#f2deca";ctx.fillRect(x+w*.46,bottom-27,w*.12,26)}
 }
}
function scene(ctx,b,time){
 ctx.fillStyle=b.sky;ctx.fillRect(0,0,W,H);ctx.fillStyle="#fff8";ctx.beginPath();ctx.arc(275,55,29,0,Math.PI*2);ctx.fill();
 cityLayer(ctx,time,b.far,true);cityLayer(ctx,time,b.near,false);
 ctx.fillStyle="#f7eee4";ctx.fillRect(0,395,W,65);ctx.fillStyle="#dfd8d1";ctx.fillRect(0,395,W,3);
}
// The venue belongs to the scrolling world; the camera stops with its centre at W/2.
const VENUE={half:124,doorTop:296,doorBottom:394,doorHalf:34};
function venueX(r,time){return W/2+(r.chart.duration-time)*SPEED}
function drawVenue(ctx,cx,doorOpen=0){
 if(cx+VENUE.half<0||cx-VENUE.half>W)return;
 ctx.save();ctx.translate(cx,0);
 const grad=(y1,y2,stops)=>{let v=ctx.createLinearGradient(0,y1,0,y2);for(let [p,c] of stops)v.addColorStop(p,c);return v};
 // Pale stone wings, full-height windows, and a gently arched glass atrium.
 ctx.fillStyle="#65748e38";ctx.beginPath();ctx.ellipse(0,394,126,12,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle=grad(220,394,[[0,"#f7eff5"],[1,"#c7d0df"]]);round(ctx,-124,218,248,176,13);ctx.fill();
 ctx.fillStyle="#f8f6f5";round(ctx,-127,211,254,14,6);ctx.fill();
 ctx.fillStyle="#adb9cf";ctx.fillRect(-124,231,248,3);
 for(const side of [-1,1]){
  const left=side<0?-113:85;
  ctx.fillStyle="#8096b5";round(ctx,left,242,28,101,5);ctx.fill();
  ctx.fillStyle=grad(242,343,[[0,"#c3e2ed"],[.55,"#a3bcd7"],[1,"#849dbb"]]);round(ctx,left+3,245,22,95,3);ctx.fill();
  ctx.strokeStyle="#f6f7fd";ctx.lineWidth=2;for(let y=267;y<340;y+=23){ctx.beginPath();ctx.moveTo(left+3,y);ctx.lineTo(left+25,y);ctx.stroke()}
  ctx.fillStyle="#e5d6e5";round(ctx,left,353,28,28,4);ctx.fill();
  ctx.fillStyle="#f8f2ee";ctx.fillRect(left+5,358,18,3);
 }
 ctx.fillStyle="#788aa5";ctx.beginPath();ctx.moveTo(-84,392);ctx.lineTo(-84,191);ctx.quadraticCurveTo(-78,151,0,145);ctx.quadraticCurveTo(78,151,84,191);ctx.lineTo(84,392);ctx.closePath();ctx.fill();
 ctx.fillStyle=grad(153,392,[[0,"#dcf0f4"],[.45,"#a9c9dc"],[1,"#8099b5"]]);ctx.beginPath();ctx.moveTo(-78,392);ctx.lineTo(-78,191);ctx.quadraticCurveTo(-73,158,0,153);ctx.quadraticCurveTo(73,158,78,191);ctx.lineTo(78,392);ctx.closePath();ctx.fill();
 // Reflections are attached to the facade, not to the camera.
 ctx.save();ctx.beginPath();ctx.moveTo(-78,392);ctx.lineTo(-78,191);ctx.quadraticCurveTo(-73,158,0,153);ctx.quadraticCurveTo(73,158,78,191);ctx.lineTo(78,392);ctx.closePath();ctx.clip();
 ctx.fillStyle="#ffffff29";ctx.beginPath();ctx.moveTo(-115,245);ctx.lineTo(-51,151);ctx.lineTo(-20,151);ctx.lineTo(-84,245);ctx.fill();ctx.beginPath();ctx.moveTo(8,260);ctx.lineTo(71,154);ctx.lineTo(101,154);ctx.lineTo(38,260);ctx.fill();
 ctx.strokeStyle="#eaf0f5";ctx.lineWidth=3;for(let x=-52;x<=52;x+=26){ctx.beginPath();ctx.moveTo(x,160);ctx.lineTo(x,392);ctx.stroke()}for(let y=201;y<=275;y+=37){ctx.beginPath();ctx.moveTo(-78,y);ctx.lineTo(78,y);ctx.stroke()}ctx.restore();
 ctx.strokeStyle="#faf5fa";ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(-90,192);ctx.quadraticCurveTo(-86,149,0,141);ctx.quadraticCurveTo(86,149,90,192);ctx.stroke();
 ctx.fillStyle="#e7d6e7";round(ctx,-81,205,162,8,4);ctx.fill();
 // Illuminated marquee, canopy, and the actual door opening.
 ctx.fillStyle="#647895";round(ctx,-69,226,138,39,10);ctx.fill();ctx.fillStyle="#f2e8f2";round(ctx,-66,229,132,33,8);ctx.fill();
 ctx.fillStyle="#485f7c";ctx.font="800 18px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("LIVE HALL",0,245);
 ctx.fillStyle="#b3a1bd";round(ctx,-85,276,170,8,4);ctx.fill();ctx.fillStyle="#f6e7ef";round(ctx,-88,270,176,9,5);ctx.fill();
 ctx.fillStyle="#fff4d6";for(let x=-72;x<=72;x+=24){ctx.beginPath();ctx.arc(x,279,2,0,Math.PI*2);ctx.fill()}
 ctx.fillStyle="#e8edf3";round(ctx,-40,289,80,105,5);ctx.fill();
 ctx.fillStyle=grad(296,394,[[0,"#283550"],[.7,"#394760"],[1,"#988da2"]]);ctx.fillRect(-34,296,68,98);
 ctx.fillStyle="#fff0cb";ctx.fillRect(-29,300,58,3);ctx.fillStyle="#b9b2c8";ctx.fillRect(-30,386,60,4);
 ctx.save();ctx.beginPath();ctx.rect(-34,296,68,98);ctx.clip();
 const doorShift=34*clamp(doorOpen,0,1);
 for(const side of [-1,1]){
  const dx=side<0?-34-doorShift:doorShift;
  ctx.fillStyle=grad(296,394,[[0,"#bed7e9"],[.55,"#91b1ce"],[1,"#6e89a9"]]);ctx.fillRect(dx,296,34,98);
  ctx.strokeStyle="#e5edf3";ctx.lineWidth=2;ctx.strokeRect(dx+1,297,32,96);ctx.fillStyle="#f7f0dd";ctx.fillRect(side<0?dx+27:dx+5,345,2,16)
 }
 ctx.restore();
 ctx.fillStyle="#f4eef1";ctx.fillRect(-41,389,82,5);
 ctx.restore()
}
function beginArrival(r){
 if(run!==r||r.finished||r.over||r.arriving)return;
 r.arriving=true;r.paused=true;r.arrival={progress:0,startY:r.py};r.clock=r.chart.duration;stopRunAudio(r);cancelAnimationFrame(frame);
 $("#pause").disabled=true;$("#jump").disabled=true;updateHUD(r);
 let elapsed=0,last=performance.now(),iris=null;
 function step(now){
  if(run!==r||screen!=="game"||r.finished){iris?.remove();return}
  elapsed+=clamp((now-last)/1000,0,.05);last=now;
  r.arrival.progress=clamp(elapsed/1.55,0,1);drawField(r,true);
  if(elapsed>=1.55){
   if(!iris){iris=document.createElement("div");iris.className="arrivalIris";iris.setAttribute("aria-hidden","true");document.body.append(iris)}
   const canvas=r.canvas.getBoundingClientRect(),cx=canvas.left+canvas.width/2,cy=canvas.top+((VENUE.doorTop+VENUE.doorBottom)/2/H)*canvas.height;
   const maxRadius=Math.hypot(Math.max(cx,innerWidth-cx),Math.max(cy,innerHeight-cy))+4,p=clamp((elapsed-1.55)/.78,0,1),rad=maxRadius*(1-p)*(1-p);
   iris.style.background=p>=1?"#000":"radial-gradient(circle at "+cx+"px "+cy+"px, transparent "+rad+"px, #000 "+(rad+2)+"px)";
   if(p>=1){finish(true);iris.remove();return}
  }
  frame=requestAnimationFrame(step)
 }
 frame=requestAnimationFrame(step)
}
function bgAt(r){let arr=(r.chart.backgrounds||[]).filter(z=>z.t<=r.clock).sort((a,b)=>a.t-b.t);let id=arr.at(-1)?.id;return BG.find(b=>b.id===(id==="selected"?r.bg:id||r.bg))||BG[0]}
function resizeField(r){
 const cv=r.canvas;if(!cv)return;
 const cw=cv.clientWidth||W,ch=cv.clientHeight||H,dpr=Math.min(3,window.devicePixelRatio||1);
 const bw=Math.min(2400,Math.max(W*2,Math.round(cw*dpr))),bh=Math.min(2400,Math.max(H*2,Math.round(ch*dpr)));
 if(cv.width!==bw||cv.height!==bh){cv.width=bw;cv.height=bh}
 r.ctx.setTransform(bw/W,0,0,bh/H,0,0);r.ctx.imageSmoothingEnabled=true;r.ctx.imageSmoothingQuality="high";
 r.displayScale={x:cw/W,y:ch/H};
}
function drawField(r,force=false){let ctx=r.ctx;if(!ctx)return;resizeField(r);let t=r.clock,b=bgAt(r),beat=60/r.chart.bpm;scene(ctx,b,t);drawTutorialGaps(ctx,r);updateTutorialGuide(r);const goalX=venueX(r,t);if(goalX-VENUE.half<W)drawVenue(ctx,goalX,r.arriving?clamp((r.arrival.progress-.20)/.38,0,1):0);for(let f of r.chart.floors){let x=PLAYER_X+(f.t-t)*SPEED,w=(f.end-f.t)*SPEED,y=LEVEL_Y[f.level];if(x+w<0||x>W)continue;ctx.fillStyle=b.ground;ctx.fillRect(x,y,Math.max(0,w),12);ctx.fillStyle="#f4d6b6";ctx.fillRect(x,y,Math.max(0,w),4);ctx.fillStyle="#a6847b";ctx.fillRect(x,y+9,Math.max(0,w),3)}if(r.arriving){
 const p=r.arrival.progress,walk=clamp(p/.72,0,1),depth=clamp((p-.72)/.28,0,1),land=clamp(p/.35,0,1),ax=PLAYER_X+(W/2-PLAYER_X)*walk,y=r.arrival.startY+(LEVEL_Y[0]-r.arrival.startY)*land-depth*25;
 const sx=r.displayScale?.x||1,sy=r.displayScale?.y||1,scale=Math.min(sx,sy)*(1-depth*.48),w=116*scale/sx,h=(116*208/192)*scale/sy;
 ctx.save();if(depth>0){ctx.beginPath();ctx.rect(W/2-VENUE.doorHalf,VENUE.doorTop,2*VENUE.doorHalf,VENUE.doorBottom-VENUE.doorTop);ctx.clip();ctx.globalAlpha=1-clamp((depth-.58)/.42,0,1)}
 if(p<1)sprite(ctx,data.char,"run",ax-w/2,y-h,w,h,t+p*1.55);ctx.restore()
 }else if(force||r.paused||t>=r.inv||Math.floor(t*12)%2===0){const sx=r.displayScale?.x||1,sy=r.displayScale?.y||1,scale=Math.min(sx,sy),w=116*scale/sx,h=(116*208/192)*scale/sy;sprite(ctx,data.char,r.action==="jump"?"jump":"run",Math.max(0,PLAYER_X-w/2),r.py-h,w,h,t)}for(let e of r.events){if(e.type==="coin"&&e.collected)continue;let hitT=e.type==="jump"?e.t+beat*.5:e.t,x=PLAYER_X+(hitT-t)*SPEED,y=LEVEL_Y[e.level||0];if(x<-30||x>W+40)continue;if(e.type==="coin"){ctx.fillStyle="#f2ca71";ctx.strokeStyle="#d4a746";ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,coinCenter(e),9,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle="#936a35";ctx.font="bold 10px sans-serif";ctx.textAlign="center";ctx.fillText("¥",x,coinCenter(e)+3)}else if(e.type==="jump"){ctx.fillStyle="#9586aa";round(ctx,x-13,y-28,26,28,3);ctx.fill();ctx.fillStyle="#e5ccd9";ctx.fillRect(x-10,y-24,20,4);ctx.fillStyle="#fff";ctx.fillRect(x-10,y-5,20,2)}}
}
function gameOver(reason){let r=run;if(r.over||r.finished)return;r.over=true;r.paused=true;stopRunAudio(r);cancelAnimationFrame(frame);drawField(r,true);let ov=document.createElement("div");ov.className="overlay";ov.innerHTML='<div class="panel"><h2>GAME OVER</h2><p>'+esc(reason)+'</p><p>コンティニュー '+yen(CONTINUE_PRICE)+'</p><p>所持金 '+yen(data.money)+'</p><button id="continue" '+(data.money<CONTINUE_PRICE||r.opt.test||r.opt.tutorial?"disabled":"")+'>コンティニュー</button><button id="giveup" class="secondary">あきらめる</button></div>';$("#gameFrame").append(ov);$("#giveup").onclick=()=>finish(false);$("#continue").onclick=async()=>{if(data.money<CONTINUE_PRICE||r.opt.test||r.opt.tutorial)return;let btn=$("#continue");btn.disabled=true;if(!await unlockRunAudio(r)){btn.disabled=false;return}data.money-=CONTINUE_PRICE;save();r.hp=100;r.inv=r.clock+1;r.paused=true;r.over=false;r.action="run";let support=floorsAt(r,r.clock)[0];if(!support){let f=r.chart.floors.filter(f=>f.t>=r.clock).sort((a,b)=>a.t-b.t)[0];if(f){r.clock=f.t+.01;support=f;r.events.forEach(e=>{if(e.t<r.clock&&!e.done){e.done=true;if(e.type!=="coin")r.miss++}})}}r.level=support?.level||0;r.py=LEVEL_Y[r.level];r.ground=true;r.velocity=0;ov.remove();updateHUD(r);countdown(3)}}
function resultPoseColumns(id,anim){let c=CHARACTERS.find(z=>z.id===id)||CHARACTERS[0],im=sheets.get(c.id),row=anim==="joy"?6:5,n=anim==="joy"?6:8,all=Array.from({length:n},(_,i)=>i);if(!im?.complete||!im.naturalWidth)return all;try{const sample=document.createElement("canvas");sample.width=24;sample.height=26;const cx=sample.getContext("2d",{willReadFrequently:true});const fw=im.naturalWidth/c.cols,fh=im.naturalHeight/c.rows;const cols=all.filter(i=>{cx.clearRect(0,0,24,26);cx.drawImage(im,i*fw,row*fh,fw,fh,0,0,24,26);let pixels=cx.getImageData(0,0,24,26).data;let count=0;for(let a=3;a<pixels.length;a+=4)if(pixels[a]>32)count++;return count>5});return cols.length?cols:all}catch{return all}}
function finish(ok,retire=false){let r=run;if(!r||r.finished)return;r.finished=true;r.paused=true;cancelAnimationFrame(frame);stopRunAudio(r);disposeRunMedia(r);r.audioBuffer=null;let score=scoreOf(r),old=data.best[r.s.id+"_"+r.diff]?.score||0,reward=r.opt.test||r.opt.tutorial?0:r.coins,up=0;if(ok&&!r.opt.test&&!r.opt.tutorial){sync();let first=!data.best[r.s.id+"_"+r.diff],bonus=Math.floor(30+score/10000)*(r.diff==="HARD"?2:1)+(first?100:0);reward+=bonus;data.money+=bonus;data.clears++;data.daily.clears++;data.daily.perfect+=r.perfect;data.chars[data.char].clears++;if(score>old||first)data.best[r.s.id+"_"+r.diff]={score,combo:r.maxCombo};up=gainXP(Math.floor(30+score/14000)*(r.diff==="HARD"?2:1),Math.floor(20+score/18000)*(r.diff==="HARD"?2:1));checkAch();save()}if(ok&&r.opt.tutorial){data.tutorial=true;save()}
let failureTime=r.clock,bg=bgAt(r);mount("result",'<section class="screen"><div class="resultScene" id="resultScene">'+(ok?'<div class="stage"></div>':'<canvas id="failBackground" width="360" height="245" style="position:absolute;inset:0;width:100%;height:100%;z-index:0"></canvas>')+'<canvas id="resultSprite" width="576" height="624" style="width:clamp(90px,25dvh,155px);height:auto;aspect-ratio:576/624;align-self:center;object-fit:contain"></canvas></div><div class="body awaitingPose" id="resultBody"><h2 id="resultTitle" style="text-align:center">'+(ok?"LIVE CLEAR!":retire?"RETIRED":"GAME OVER")+'</h2><div id="resultDetails" class="stack" hidden></div></div></section>');
if(!ok){let ctx=$("#failBackground").getContext("2d");ctx.save();ctx.scale(1,245/H);scene(ctx,bg,failureTime);drawVenue(ctx,venueX(r,failureTime));for(let f of r.chart.floors){let x=PLAYER_X+(f.t-failureTime)*SPEED;ctx.fillStyle=bg.ground;ctx.fillRect(x,LEVEL_Y[f.level],(f.end-f.t)*SPEED,12)}ctx.restore()}let cv=$("#resultSprite"),ctx=cv.getContext("2d"),created=performance.now(),poseAnim=ok?"joy":"fail",poseFps=ok?7:8,poseCols=resultPoseColumns(data.char,poseAnim),downFrame=data.char==="chihaya"?3:4,downCols=poseCols.filter(i=>i<=downFrame),heldCols=!ok&&downCols.length?downCols:poseCols,poseEnd=(heldCols.length-1+.1)/poseFps;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";function pose(t){if(screen!=="result"||!cv.isConnected)return;const elapsed=Math.min((t-created)/1000,poseEnd);ctx.clearRect(0,0,cv.width,cv.height);sprite(ctx,data.char,poseAnim,0,0,cv.width,cv.height,(heldCols[Math.min(heldCols.length-1,Math.floor(elapsed*poseFps))]+.1)/poseFps);if(elapsed<poseEnd)requestAnimationFrame(pose);else revealResult()}requestAnimationFrame(pose);
function revealResult(){setTimeout(()=>{if(screen!=="result"||!cv.isConnected)return;let el=$("#resultDetails");el.hidden=false;$("#resultBody").classList.remove("awaitingPose");el.innerHTML='<div class="panel resultValue" style="--delay:0ms;text-align:center"><div class="muted">'+esc(r.s.title)+'　'+r.diff+'</div><div class="row" style="justify-content:center;gap:8px;flex-wrap:nowrap"><div class="big">'+score.toLocaleString()+'</div><div class="big" style="color:#c96e9e">'+rank(score)+'</div></div></div><div class="panel resultValue" style="--delay:150ms"><div class="row spread"><span>PERFECT</span><b>'+r.perfect+'</b></div><div class="row spread"><span>GOOD</span><b>'+r.good+'</b></div><div class="row spread"><span>MISS</span><b>'+r.miss+'</b></div><div class="row spread"><span>MAX COMBO</span><b>'+r.maxCombo+'</b></div></div><div class="panel resultValue" style="--delay:300ms"><div class="row spread"><span>獲得金額</span><b>'+yen(reward)+'</b></div>'+(up?'<p>プレイヤーレベルアップ！ ＋'+up+'</p>':'')+'<p class="muted">'+(r.opt.test?"テストプレイ：報酬なし":r.opt.tutorial?"チュートリアル：報酬なし":"")+'</p></div><button id="nextResult" class="resultValue" style="--delay:420ms">'+(r.opt.test?"エディタへ":"次へ")+'</button>';$("#nextResult").onclick=()=>{run=null;if(r.opt.test)renderEditor();else if(r.opt.tutorial)songMap();else office()}},350)}}
document.addEventListener("keydown",e=>{if(e.repeat||["INPUT","TEXTAREA","SELECT"].includes(e.target.tagName))return;let k=e.key.toLowerCase();if(screen==="game"){if(k==="j"||k===" "){e.preventDefault();input("jump")}if(k==="p"||k==="escape")pauseRun()}else if(screen==="office"){let els=[...app.querySelectorAll(".furniture")];if(["w","a","s","d"].includes(k)){e.preventDefault();officeFocus=(officeFocus+(k==="a"?-1:k==="d"?1:k==="w"?-3:3)+els.length)%els.length;els.forEach((b,i)=>b.classList.toggle("selected",i===officeFocus))}if(k==="j")els[officeFocus]?.click()}});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&screen==="game"&&run&&(!run.paused||run.counting))pauseRun();sync();save()});
// Timeline editor. Audio stays local; chart JSON can be exported for deployment.
let editorUrl="";
function openEditor(){let s=songBy(SONGS[0].id);editor={song:s.id,diff:"NORMAL",chart:chartFor(s,"NORMAL"),cursor:0,zoom:110,tool:"jump",floorLen:4,coin:10,selected:null,snap:16,onsets:[]};renderEditor()}
function editorSong(){return songBy(editor.song)}
function editorKey(){return editor.song+"_"+editor.diff}
function editMetaRead(){let s=editorSong();let m={title:$("#eTitle").value.trim()||s.title,bpm:clamp(+$("#eBpm").value||s.bpm,30,350),duration:clamp(+$("#eLength").value||s.duration,5,900),offset:clamp(+$("#eOffset").value||0,-5,20),preview:Math.max(0,+$("#ePreview").value||0)};data.songMeta[s.id]={...data.songMeta[s.id],...m};Object.assign(editor.chart,{bpm:m.bpm,duration:m.duration,offset:m.offset});return m}
function editorSnap(t){let unit=60/editor.chart.bpm*4/editor.snap;return Math.max(0,Math.round((t-(editor.chart.offset||0))/unit)*unit+(editor.chart.offset||0))}
function findEvent(id){return editor.chart.events.find(e=>e.id===id)||editor.chart.floors.find(e=>e.id===id)||editor.chart.backgrounds.find(e=>e.eventId===id)}
function renderEditor(){stopEditor();let e=editor;if(!e){openEditor();return}let s=editorSong();mount("editor",'<section class="screen editorScreen">'+renderHeader("譜面エディタ","settings")+'<div class="body"><div class="panel stack"><div class="formrow"><div><label>楽曲</label><select id="eSong">'+SONGS.map(x=>'<option value="'+x.id+'" '+(e.song===x.id?"selected":"")+'>'+esc(songBy(x.id).title)+'</option>').join("")+'</select></div><div><label>難易度</label><select id="eDiff">'+DIFF.map(x=>'<option '+(e.diff===x?"selected":"")+'>'+x+'</option>').join("")+'</select></div></div><label>曲名</label><input id="eTitle" value="'+esc(s.title)+'"><div class="formrow"><div><label>BPM</label><input id="eBpm" type="number" min="30" max="350" value="'+e.chart.bpm+'"></div><div><label>長さ（秒）</label><input id="eLength" type="number" min="5" max="900" step=".1" value="'+e.chart.duration+'"></div><div><label>拍開始（秒）</label><input id="eOffset" type="number" step=".001" value="'+(e.chart.offset||0)+'"></div><div><label>試聴開始（秒）</label><input id="ePreview" type="number" min="0" step=".1" value="'+(s.preview||0)+'"></div></div><label>音源を読み込み（端末内保存）</label><input id="eAudio" type="file" accept="audio/*"><div class="row"><button class="small blue" id="analyze">音源解析</button><button class="small" id="generate">自動生成</button><button class="small secondary" id="saveChart">保存</button></div><span class="muted" id="analysisStatus">'+(e.onsets.length?e.onsets.length+"個のアクセント候補":"音源未設定時はBPMで生成")+'</span></div><div class="panel stack"><div class="row"><button class="small" id="editorPlay">▶ 再生</button><button class="small secondary" id="editorStop">停止</button><button class="small blue" id="testPlay">ここからテスト</button><span id="eClock" class="pill">'+e.cursor.toFixed(3)+'s</span></div><label>再生位置</label><input id="eSeek" type="range" min="0" max="'+e.chart.duration+'" step=".01" value="'+e.cursor+'"><div class="formrow"><div><label>ツール</label><select id="eTool">'+[["jump","ジャンプ障害物"],["coin","通貨"],["floor","足場"],["bg","背景変更"]].map(([v,n])=>'<option value="'+v+'" '+(e.tool===v?"selected":"")+'>'+n+'</option>').join("")+'</select></div><div><label>スナップ</label><select id="eSnap">'+[4,8,16,32,64].map(n=>'<option value="'+n+'" '+(e.snap===n?"selected":"")+'>'+n+'分音符</option>').join("")+'</select></div><div><label>足場の長さ（拍）</label><input id="eFloorLen" type="number" min=".25" step=".25" value="'+e.floorLen+'"></div><div><label>通貨額面</label><select id="eCoin">'+[1,5,10,50,100].map(n=>'<option '+(e.coin===n?"selected":"")+'>'+n+'</option>').join("")+'</select></div></div><label>背景変更先</label><select id="eBG">'+BG.map(b=>'<option value="'+b.id+'">'+b.name+'</option>').join("")+'</select><label>拡大率</label><input id="eZoom" type="range" min="30" max="240" value="'+e.zoom+'"><p class="muted">上段：レーン4 ／ 下段：レーン1。空白をクリックして配置。配置済みの項目をドラッグして時刻・段を変更。</p><div class="timelineWrap" id="eWrap"><div class="timeline" id="timeline"></div></div><div class="row"><button class="small secondary" id="removeEvent">選択項目削除</button><button class="small secondary" id="exportChart">JSON出力</button><label style="margin:0">JSON読込<input id="importChart" type="file" accept=".json,application/json" style="max-width:180px"></label></div><div class="muted" id="eventInfo"></div></div></div></section>');
$("#eSong").onchange=()=>{editor.song=$("#eSong").value;editor.chart=chartFor(editorSong(),editor.diff);editor.cursor=0;editor.selected=null;renderEditor()};$("#eDiff").onchange=()=>{e.diff=$("#eDiff").value;e.chart=chartFor(editorSong(),e.diff);e.cursor=0;e.selected=null;renderEditor()};$("#eAudio").onchange=async x=>{let file=x.target.files[0];if(!file)return;try{await putBlob(e.song,file);let ctx=new (window.AudioContext||window.webkitAudioContext)(),buf=await ctx.decodeAudioData(await file.arrayBuffer());$("#eLength").value=buf.duration.toFixed(3);editMetaRead();save();await ctx.close();toast("音源を保存しました");renderEditor()}catch(err){toast("音源読込失敗")}};
$("#analyze").onclick=async()=>{editMetaRead();let s=editorSong(),blob=await getBlob(s.id);try{let arr=blob?await blob.arrayBuffer():await fetch(s.audio).then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()});let ctx=new (window.AudioContext||window.webkitAudioContext)(),buf=await ctx.decodeAudioData(arr);let sample=buf.getChannelData(0),n=Math.floor(buf.sampleRate*.012),en=[],last=0;for(let i=0;i+n<sample.length;i+=n){let sum=0;for(let j=0;j<n;j+=3)sum+=sample[i+j]*sample[i+j];let v=Math.sqrt(sum/(n/3));if(v>Math.max(.025,last*1.55)&&(!en.length||i/buf.sampleRate-en.at(-1)>.09))en.push(i/buf.sampleRate);last=last*.78+v*.22}e.onsets=en;await ctx.close();$("#analysisStatus").textContent=en.length+"個のアクセント候補を検出";toast("解析完了")}catch{toast("音源ファイルを読み込んでください")}};
$("#generate").onclick=()=>{editMetaRead();if(!confirm("現在の編集内容を自動生成で置き換えますか？"))return;e.chart=defaultChart(editorSong(),e.diff,e.onsets);e.selected=null;drawTimeline()};$("#saveChart").onclick=()=>{editMetaRead();data.charts[editorKey()]=clone(e.chart);save();toast("譜面を保存しました")};$("#eSeek").oninput=()=>{e.cursor=+$("#eSeek").value;if(editorAudio)editorAudio.currentTime=e.cursor;cursorUpdate(true)};$("#eTool").onchange=()=>e.tool=$("#eTool").value;$("#eSnap").onchange=()=>e.snap=+$("#eSnap").value;$("#eFloorLen").onchange=()=>e.floorLen=clamp(+$("#eFloorLen").value||4,.25,100);$("#eCoin").onchange=()=>e.coin=+$("#eCoin").value;$("#eZoom").oninput=()=>{e.zoom=+$("#eZoom").value;drawTimeline()};$("#editorPlay").onclick=async()=>{stopEditor();let url=await audioURL(editorSong());if(url){editorAudio=new Audio(url);editorAudio.volume=data.settings.volume;editorAudio.currentTime=e.cursor;editorAudio.play().catch(()=>{editorAudio=null})}let base=performance.now(),from=e.cursor;editorTimer=setInterval(()=>{e.cursor=editorAudio&&!editorAudio.paused?editorAudio.currentTime:from+(performance.now()-base)/1000;if(e.cursor>=e.chart.duration){e.cursor=e.chart.duration;stopEditor()}cursorUpdate(true)},30)};$("#editorStop").onclick=()=>stopEditor();$("#testPlay").onclick=()=>{editMetaRead();stopEditor();startGame(editorSong(),e.diff,{test:true,start:e.cursor,chart:clone(e.chart)})};$("#removeEvent").onclick=()=>{let id=e.selected;if(!id)return;e.chart.events=e.chart.events.filter(x=>x.id!==id);e.chart.floors=e.chart.floors.filter(x=>x.id!==id);e.chart.backgrounds=e.chart.backgrounds.filter(x=>x.eventId!==id);e.selected=null;drawTimeline()};$("#exportChart").onclick=()=>{editMetaRead();let blob=new Blob([JSON.stringify({song:editorSong(),diff:e.diff,chart:e.chart},null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=e.song+"_"+e.diff+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};$("#importChart").onchange=async x=>{try{let j=JSON.parse(await x.target.files[0].text()),c=j.chart||j;if(!Array.isArray(c.events)||!Array.isArray(c.floors)||!(c.bpm>0)||!(c.duration>0))throw Error();e.chart=jumpOnlyChart(c);if(j.song&&j.song.id===e.song)data.songMeta[e.song]={...data.songMeta[e.song],...j.song};e.selected=null;renderEditor()}catch{toast("譜面JSONが無効です")}};drawTimeline()}
function uid(){return Math.random().toString(36).slice(2,10)+Date.now().toString(36)}
function drawTimeline(){let e=editor,tl=$("#timeline");if(!tl)return;let step=60/e.chart.bpm*e.zoom;tl.style.width=Math.max(360,e.chart.duration*e.zoom)+"px";tl.style.backgroundImage='repeating-linear-gradient(to right,#eadce9 0,#eadce9 1px,transparent 1px,transparent '+step+'px),repeating-linear-gradient(to bottom,#e7dae8 0,#e7dae8 1px,transparent 1px,transparent 40px)';let arr=[];for(let f of e.chart.floors){f.id??=uid();arr.push({id:f.id,t:f.t,level:f.level,type:"floor",len:f.end-f.t,text:"足場"})}for(let z of e.chart.events){z.id??=uid();arr.push({id:z.id,t:z.t,level:z.level||0,type:z.type,text:z.type==="coin"?"¥"+z.value:"JUMP"})}for(let b of e.chart.backgrounds||[]){b.eventId??=uid();arr.push({id:b.eventId,t:b.t,level:3,type:"bg",text:b.id})}tl.innerHTML=arr.map(o=>'<div class="event '+o.type+'" data-event="'+o.id+'" style="left:'+Math.max(0,o.t*e.zoom)+'px;top:'+((3-o.level)*40+(o.type==="floor"?22:3))+'px;height:'+(o.type==="floor"?15:19)+'px;width:'+Math.max(12,o.len?o.len*e.zoom:24)+'px;'+(e.selected===o.id?'outline:2px solid #9c689b;z-index:3;':'')+'">'+esc(o.text)+'</div>').join("")+'<div class="timeCursor" id="eCursor"></div>';tl.onclick=ev=>{if(ev.target.closest(".event"))return;let rect=tl.getBoundingClientRect(),t=editorSnap((ev.clientX-rect.left)/e.zoom),level=clamp(3-Math.floor((ev.clientY-rect.top)/40),0,3);if(t>e.chart.duration)return;let id=uid();if(e.tool==="floor")e.chart.floors.push({id,t,end:Math.min(e.chart.duration+1,t+e.floorLen*60/e.chart.bpm),level});else if(e.tool==="bg")e.chart.backgrounds.push({eventId:id,t,id:$("#eBG").value});else e.chart.events.push({id,t,level,type:e.tool,value:e.coin});e.selected=id;e.cursor=t;drawTimeline()};tl.querySelectorAll(".event").forEach(el=>{el.onpointerdown=ev=>{ev.stopPropagation();let id=el.dataset.event,obj=findEvent(id);e.selected=id;let old=obj.t,level=obj.level??3,oldEnd=obj.end,sx=ev.clientX,sy=ev.clientY,moved=false;el.setPointerCapture(ev.pointerId);el.onpointermove=m=>{if(Math.abs(m.clientX-sx)+Math.abs(m.clientY-sy)>4)moved=true;if(!moved)return;let nt=clamp(editorSnap(old+(m.clientX-sx)/e.zoom),0,e.chart.duration);obj.t=nt;if(oldEnd!==undefined)obj.end=nt+(oldEnd-old);if(obj.level!==undefined)obj.level=clamp(level-Math.round((m.clientY-sy)/40),0,3);el.style.left=nt*e.zoom+"px";el.style.top=((3-(obj.level??3))*40+(obj.end!==undefined?22:3))+"px"};el.onpointerup=()=>{e.cursor=clamp(obj.t,0,e.chart.duration);drawTimeline()};el.onpointercancel=()=>drawTimeline()}});let sel=findEvent(e.selected);$("#eventInfo").textContent=sel?"選択中： "+Number(sel.t).toFixed(3)+"秒 "+(sel.level===undefined?"背景":(sel.level+1)+"段目")+(sel.end!==undefined?" ～ "+sel.end.toFixed(3)+"秒":""):"配置項目 "+arr.length+"個";cursorUpdate(false)}
function cursorUpdate(scroll){let e=editor;if(!$("#eCursor"))return;$("#eCursor").style.left=e.cursor*e.zoom+"px";$("#eClock").textContent=e.cursor.toFixed(3)+"s";$("#eSeek").value=e.cursor;if(scroll){let wrap=$("#eWrap"),left=e.cursor*e.zoom;if(left>wrap.scrollLeft+wrap.clientWidth-30||left<wrap.scrollLeft)wrap.scrollLeft=Math.max(0,left-wrap.clientWidth*.3)}}
// Start greeting and daily login presentation.
function speechNameColor(hex){
 let m=/^#([0-9a-f]{6})$/i.exec(hex||"");if(!m)return "#222222";let n=parseInt(m[1],16),rgb=[(n>>16)&255,(n>>8)&255,n&255].map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});let lum=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];return (1.05/(lum+.05))>=((lum+.05)/.05)?"#ffffff":"#000000"
}
function speechBubble(c,message,extra=""){
 const colors={ayumu:"#e25a9b",chihaya:"#2743d2"},color=c.imageColor||colors[c.id]||c.color||"#eeb5ca";
 const safeColor=/^#[0-9a-f]{6}$/i.test(color)?color:"#eeb5ca";
 return '<div class="speechBubble" style="--speaker-color:'+safeColor+';--speaker-text:'+speechNameColor(safeColor)+'"><div class="speechName">'+esc(c.name)+'</div><div class="speechBody"><p>'+esc(message)+'</p>'+extra+'</div></div>'
}
function enterTitle(){
 sync();let first=!data.entered,oldDay=data.loginDay!==dayKey();data.entered=true;login();save();if(first&&!oldDay){office();return}
 const c=CHARACTERS.find(z=>z.id===data.char)||CHARACTERS[0],reward=oldDay?LOGIN[(data.loginIndex+6)%7]:0;
 const greeting=oldDay?"今日のログインボーナスはこちら！":first?(c.id==="chihaya"?"これからよろしくお願いします。":"これからよろしくな！"):(c.id==="chihaya"?"今日もよろしくお願いします。":"今日もよろしくな！");
 const extra=oldDay?'<div class="speechReward">'+yen(reward)+'</div><p class="muted">プレゼントボックスに届きました</p>':"";
 mount("welcome",'<section class="screen welcomeScreen"><div class="welcomeStage"><canvas id="welcomeSprite" width="576" height="624" aria-label="'+esc(c.name)+'"></canvas><div class="welcomeSpeech">'+speechBubble(c,greeting,extra)+'</div></div><div class="welcomeAction"><button id="welcomeNext">事務所へ</button></div></section>');
 let cv=$("#welcomeSprite"),ctx=cv.getContext("2d"),t0=performance.now();function anim(t){if(!cv.isConnected)return;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";ctx.clearRect(0,0,cv.width,cv.height);sprite(ctx,c.id,"wave",0,0,cv.width,cv.height,(t-t0)/1000);requestAnimationFrame(anim)}requestAnimationFrame(anim);$("#welcomeNext").onclick=office
}
const oldTitle=title;title=function(){oldTitle();$("#start").onclick=enterTitle};
setInterval(()=>{sync();save();let el=$("#stam");if(el)el.textContent=data.stamina+"/"+maxStamina()},10000);
title();

})();
