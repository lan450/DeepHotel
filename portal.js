'use strict';
(() => {
 const byId = id => document.getElementById(id);
 const canvas=byId('canvas'), enter=byId('enter'), cover=byId('cover');
 const save=byId('save'), status=byId('status'), bar=byId('load');
 const config=typeof GODOT_CONFIG==='object' && GODOT_CONFIG ? GODOT_CONFIG : {};
 const options={executable:'hotel',mainPack:'hotel.pck',...config,canvas,canvasResizePolicy:0};
 const touch=matchMedia('(any-pointer:coarse)').matches;
 if(!document.createElement('canvas').getContext('webgl2')){status.textContent='请使用支持 WebGL 2 的浏览器，或在安卓设备上安装应用。';enter.hidden=true;byId('window').remove();return;}
 const screenButton=byId('fullscreen'), note=byId('screenNote');
 const root=document.documentElement;
 const isFull=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
 let hud=null, noteTimer;
 function positionButton(){
  if(!cover.hidden||!hud)return;
  screenButton.hidden=hud.resting;
  const box=canvas.getBoundingClientRect();
  const scale=box.width/canvas.width;
  const x=box.right-hud.right*scale;
  const y=box.top+hud.top*box.height/canvas.height;
  screenButton.style.right=Math.max(6,innerWidth-x-22)+'px';
  screenButton.style.top=Math.max(4,y-22)+'px';
 }
 window.pelagosHUD=(right,top,resting)=>{
  hud={right,top,resting};
  positionButton();
 };
 function syncScreen(){
  const active=isFull();
  screenButton.setAttribute('aria-pressed',String(active));
  screenButton.title=active?'退出全屏':'进入全屏';
  screenButton.setAttribute('aria-label',screenButton.title);
  requestAnimationFrame(()=>{resize();positionButton()});
 }
 function guide(text){
  note.textContent=text;
  note.hidden=false;
  clearTimeout(noteTimer);
  noteTimer=setTimeout(()=>{note.hidden=true},4500);
 }
 screenButton.addEventListener('click',async()=>{
  note.hidden=true;
  try{
   if(isFull()){
    await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
   }else if(document.fullscreenEnabled && root.requestFullscreen){
    await root.requestFullscreen({navigationUI:'hide'});
   }else if(document.webkitFullscreenEnabled && root.webkitRequestFullscreen){
    await root.webkitRequestFullscreen();
   }else{
    guide('此浏览器不支持全屏。可从浏览器菜单添加到主屏幕，再从图标打开。');
   }
  }catch{
   guide('浏览器未允许全屏，请在系统浏览器中打开后重试。');
  }
  syncScreen();
  if(cover.hidden)canvas.focus({preventScroll:true});
 });
 for(const type of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(type,syncScreen);
 syncScreen();
 function resize(){
  const width=canvas.clientWidth, height=canvas.clientHeight;
  if(!width || !height)return;
  const scale=Math.min(devicePixelRatio || 1, Math.sqrt((touch?1100000:2500000)/(width*height)));
  const w=Math.round(width*scale), h=Math.round(height*scale);
  if(canvas.width!==w)canvas.width=w;
  if(canvas.height!==h)canvas.height=h;
  positionButton();
 }
 resize();
 window.addEventListener('resize',resize);
 window.visualViewport?.addEventListener('resize',resize);
 if(typeof Engine==='undefined'){
  status.textContent='大堂程序暂时无法载入，请检查网络后刷新。';
  enter.textContent='重新加载';
  enter.onclick=()=>location.reload();
  enter.disabled=false;
  return;
 }
 const engine=new Engine(options);
 enter.disabled=false;
 const seat=byId("window");
 let byWindow=false; seat.onclick=()=>{if(!enter.disabled){byWindow=true;enter.click()}};
 enter.onclick=async()=>{
   history.replaceState(null,"",location.pathname+(byWindow?"?window=1":""));
   seat.hidden=true;
  enter.disabled=save.disabled=true;
  enter.textContent='正在进入';
  bar.hidden=false;
  bar.removeAttribute('value');
  status.textContent='正在准备大堂…';
  try{
   resize();
   await engine.startGame({
    ...options,
    onProgress(current,total){
     if(!total)return;
     bar.value=Math.min(current/total,1);
     status.textContent=current>=total?'正在布置大堂…':'载入中 · '+Math.floor(bar.value*100)+'%';
    },
    onExit(){location.reload();}
   });
   resize();
   cover.hidden=true;
   positionButton();
   canvas.focus();
  }catch(error){
   console.error(error);
   bar.hidden=true;
   status.textContent='载入失败，请检查网络及 WebGL 2 支持。';
   enter.textContent='重新加载';
   enter.disabled=false;
   enter.onclick=()=>location.reload();
  }
 };
 if(!('serviceWorker' in navigator) || !window.isSecureContext)return;
 const worker=navigator.serviceWorker;
 worker.register('./sw.js',{scope:'./'}).then(()=>worker.ready).then(reg=>{
  const active=reg.active;
  let saved=false;
  const size=Object.values(options.fileSizes||{}).reduce((a,b)=>a+Number(b),0);
  function show(){
   save.textContent=saved?'删除本机离线副本':'保存到本机，供离线使用'+(size?'（约 '+Math.ceil(size/1048576)+' MB）':'');
   save.hidden=false;
  }
  worker.addEventListener('message',({data})=>{
   if(data?.app!=='pelagos')return;
   if(data.event==='progress'){
    status.textContent='正在保存到本机 · '+data.done+' / '+data.total;
    return;
   }
   saved=data.saved;
   if(data.event==='status'){show();return;}
   status.textContent=data.event==='error'?'未能完成，请检查网络和本机可用空间。':saved?'已保存在本机，可离线进入。':'已删除本机离线副本。';
   save.disabled=enter.disabled=false;
   show();
  });
  active.postMessage('status');
  save.onclick=()=>{
   enter.disabled=save.disabled=true;
   status.textContent=saved?'正在移除…':'正在准备离线副本…';
   active.postMessage(saved?'remove':'save');
  };
 }).catch(error=>console.warn('Offline mode unavailable',error));
})();
