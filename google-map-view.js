/* Google-only map surface. Without a browser key, show attributed Google links. */
(function(){
  let loader;const maps=new Map(),sequences=new Map();
  async function load(){
    if(window.google?.maps?.Map)return;
    if(!loader)loader=(async()=>{const r=await fetch('/api/google-places/map-config');const c=await r.json();if(!c.browserKey)throw Error('Google地図の表示にはブラウザー用キーの設定が必要です。施設の選択と予定作成は利用できます。');await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Google地図の読み込みが時間切れになりました。再読み込みで再試行できます。')),15000);window.tripflowGoogleReady=()=>{clearTimeout(timer);resolve();};const script=document.createElement('script');script.src='https://maps.googleapis.com/maps/api/js?'+new URLSearchParams({key:c.browserKey,callback:'tripflowGoogleReady',language:'ja',loading:'async'});script.onerror=()=>{clearTimeout(timer);reject(Error('Google地図を読み込めませんでした。'));};document.head.append(script);});})();
    return loader;
  }
  window.GoogleMapView={async render(id,points){
    const el=document.getElementById(id),token=(sequences.get(id)||0)+1;sequences.set(id,token);el.hidden=false;
    let shell=maps.get(id);if(!shell){el.innerHTML='<div class="google-map-canvas"></div><p class="geocode-note" role="status"></p><div class="google-map-links"></div>';shell={canvas:el.querySelector('.google-map-canvas'),status:el.querySelector('[role="status"]'),links:el.querySelector('.google-map-links'),markers:[]};maps.set(id,shell);}
    shell.status.textContent='';shell.links.replaceChildren();
    for(const p of points){const a=document.createElement('a');a.textContent=p.name;a.target='_blank';a.rel='noopener noreferrer';a.href=p.googlePlaceId?GooglePlaceLinks.url(p.googlePlaceId,p.name):'https://www.google.com/maps/search/?'+new URLSearchParams({api:'1',query:p.name});shell.links.append(a);}
    try{await load();if(sequences.get(id)!==token)return;
      if(!shell.map)shell.map=new google.maps.Map(shell.canvas,{center:{lat:36.2,lng:138.2},zoom:5,streetViewControl:false,mapTypeControl:false});
      shell.canvas.hidden=false;shell.markers.forEach(m=>m.setMap(null));shell.markers=[];const bounds=new google.maps.LatLngBounds();
      for(const p of points.filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng))){const position={lat:p.lat,lng:p.lng};shell.markers.push(new google.maps.Marker({map:shell.map,position,title:p.name}));bounds.extend(position);}
      if(shell.markers.length===1){shell.map.setCenter(bounds.getCenter());shell.map.setZoom(14);}else if(shell.markers.length)shell.map.fitBounds(bounds,32);
    }catch(e){if(sequences.get(id)!==token)return;shell.canvas.hidden=true;shell.status.textContent=e.message;}
  }};
})();
