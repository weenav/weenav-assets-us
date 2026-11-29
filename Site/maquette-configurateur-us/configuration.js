
(function(){
  var COLOR_PRICE=1667, MODULE_KWH=5.43, MODULE_PRICE=3490;
  var COLORS=[
    {k:'rouge',n:'Carmine red',hex:'#8c1f24',ral:'ral-3002'}, {k:'blanc',n:'Signal white',hex:'#ebecea',ral:'ral-9003'},
    {k:'noir',n:'Jet black',hex:'#131516',ral:'ral-9005'}, {k:'bleu',n:'Cobalt blue',hex:'#212f51',ral:'ral-5013'},
    {k:'vert',n:'Olive green',hex:'#4f553e',ral:'ral-6003'}, {k:'perle',n:'Pearl night blue',hex:'#102c54',ral:'ral-5026'}];
  var PACKS=[{n:'XS',kwh:54.3},{n:'S',kwh:109},{n:'M',kwh:130},{n:'L',kwh:179},{n:'XL',kwh:212}];
  var RANGE={110:[[35,'1 hr 30 min'],[52,'2 hr 15 min'],[58,'2 hr 30 min'],[63,'2 hr 45 min'],[69,'3 hr']],
             150:[[23,'1 hr'],[40,'1 hr 45 min'],[40,'1 hr 45 min'],[52,'2 hr 15 min'],[52,'2 hr 15 min']],
             200:[[23,'55 min'],[35,'1 hr 30 min'],[40,'1 hr 30 min'],[46,'2 hr'],[52,'2 hr']]};
  var MOTORS={
    kronos:{name:'KRONOS',desc:'Outboard · 250 and 300 hp',tag:'',powers:[{hp:250,price:69900},{hp:300,price:79900}],delivery:'January 2027',weight:'On request',img:function(c){return 'img/kronos-'+c+'-300.webp'}},
    light:{name:'KRONOS Light',desc:'Outboard · 110, 150 and 200 hp · 527 lb',tag:'',powers:[{hp:110,price:33900},{hp:150,price:36900},{hp:200,price:39900}],delivery:'May 2027',weight:'527 lb',img:function(c){return 'img/kronos-light-'+c+'-200.webp'}}
  };
  var BOATS=[{k:'cc',n:'Center console',s:'22–30 ft',m:'kronos',p:300},{k:'bay',n:'Bay boat',s:'20–24 ft',m:'light',p:200},{k:'pontoon',n:'Pontoon',s:'20–26 ft',m:'light',p:150},{k:'rib',n:'RIB / tender',s:'18–26 ft',m:'light',p:110},{k:'other',n:'Something else',s:'Tell us',m:null}];
  var COUNTS=['Single','Twin','Triple','Quad'];
  var SCREENS={light:[{n:'9"',p:0},{n:'12"',p:2000},{n:'15"',p:3117},{n:'16"',p:4034}],kronos:[{n:'12"',p:0},{n:'15"',p:1117},{n:'16"',p:2034}]};
  var s={boat:'cc',motor:'kronos',power:1,count:0,color:'rouge',pack:0,screen:0,fast:true,term:180,down:.10,dual:false,batteries:true};

  var initialPower=new URLSearchParams(location.search).get('power');
  if(initialPower==='250')s.power=0;
  var player=null, previousChoices=null, staleViewer=false;
  var selectedColor=function(){return COLORS.find(c=>c.k===s.color)};
  var $=function(id){return document.getElementById(id)};
  var currency=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
  var usd=function(value){return currency.format(value)};
  function btn(html,on,fn,cls){var b=document.createElement('button');b.type='button';b.className='opt '+(cls||'');b.innerHTML=html;b.setAttribute('aria-pressed',on?'true':'false');b.addEventListener('click',fn);return b}
  function fill(id,items){var el=$(id);el.innerHTML='';items.forEach(function(b){el.appendChild(b)})}
  function chargeHours(kwh,kw){var h=kwh*0.8/kw;var hr=Math.floor(h),mn=Math.round((h-hr)*60/5)*5;if(mn===60){hr++;mn=0}return (hr?hr+' hr ':'')+(mn?mn+' min':'')}
  function M(){return MOTORS[s.motor]}
  function P(){return M().powers[s.power]}
  function n(){return s.count+1}

  function packPrice(i){return Math.round(PACKS[i].kwh/MODULE_KWH)*MODULE_PRICE}
  function totals(){
    var motor=P().price*n(), color=(s.color==='blanc'||s.color==='perle'?0:COLOR_PRICE)*n();
    var batt=0, screen=SCREENS[s.motor][s.screen].p, charge=0;
    // Batteries chiffrées pour le KRONOS comme pour le Light : 3 490 $ par module de 5,43 kWh, par moteur (Antoine, 29/11/2026).
    if(s.batteries)batt=packPrice(s.pack)*n();
    if(s.motor==='light'&&s.fast) charge=9900;
    return {motor:motor,color:color,batt:batt,screen:screen,charge:charge,total:motor+color+batt+screen+charge};
  }
  function numberWithin(id,lo,hi){
    var input=$(id),raw=input.value.trim(),value=Number(raw);
    if(raw!==''&&Number.isFinite(value)&&value>=lo&&value<=hi){input.dataset.validNumber=raw;return value;}
    return Number(input.dataset.validNumber || input.defaultValue);
  }
  function payment(total){var P0=total*(1-s.down),r=numberWithin('apr',0,20)/1200,k=s.term;return r? P0*r/(1-Math.pow(1+r,-k)) : P0/k}

  function render(preservePose){
    var m=M(),p=P();
    var group=document.activeElement && document.activeElement.parentElement;
    var index=group?Array.from(group.children).indexOf(document.activeElement):-1;
    var focusGroup=group && ['motorOpts','powerOpts','countOpts','swatches','supplyOpts','packOpts','chargeOpts','screenOpts','termSeg','downSeg'].includes(group.id)?group.id:null;
    if(s.motor==='light' && s.color==='perle')s.color='bleu';
    // Choix du type de bateau retiré de la maquette (Antoine, 29/11/2026).
    fill('motorOpts',Object.keys(MOTORS).map(function(k){var x=MOTORS[k];return btn('<b>'+x.name+'</b><small>'+x.desc+'</small>',s.motor===k,function(){if(s.motor===k){render(true);return} s.motor=k;s.pack=k==='light'?2:0;s.power=x.powers.length-1;s.screen=0;s.fast=k==='kronos';s.dual=false;render()})}));
    fill('powerOpts',m.powers.map(function(x,i){return btn('<b>'+x.hp+' hp</b><small>'+usd(x.price)+'</small>',s.power===i,function(){s.power=i;render(true)},'center')}));
    fill('countOpts',COUNTS.map(function(c,i){return btn('<b>'+c+'</b><small>'+(i+1)+' outboard'+(i?'s':'')+'</small>',s.count===i,function(){s.count=i;render(true)},'center')}));
    var sw=$('swatches');sw.innerHTML='';COLORS.filter(c=>s.motor==='kronos'||c.k!=='perle').forEach(function(c){var b=document.createElement('button');b.type='button';b.className='sw';b.style.background=c.hex;var label=s.motor==='kronos'?c.n+' · '+c.ral.toUpperCase().replace('-',' '):c.n;b.title=label;b.setAttribute('aria-label',label);b.setAttribute('aria-pressed',s.color===c.k?'true':'false');b.addEventListener('click',function(){s.color=c.k;render(true)});sw.appendChild(b)});
    var cn=COLORS.find(function(c){return c.k===s.color});
    $('colorName').textContent=cn.n+(s.motor==='kronos'?' · '+cn.ral.toUpperCase().replace('-',' '):'');$('colorPrice').textContent=s.color==='blanc'?'(included)':s.color==='perle'?'(quoted separately)':'(+'+usd(COLOR_PRICE)+' per motor)';

    var light=s.motor==='light';
    var includedBattery=light&&s.batteries;
    fill('supplyOpts',[
      btn('<b>With batteries</b><small>'+(light?'Choose a pack':'Sized for your boat')+'</small>',s.batteries,function(){setSupply(true)}),
      btn('<b>Motor only</b><small>Without batteries</small>',!s.batteries,function(){setSupply(false)})
    ]);
    $('motorSupply').textContent=s.batteries?'Choose motor only':'Add batteries to this build';
    $('restoreSupply').hidden=s.batteries;
    $('dualField').hidden=light;
    $('dualDisplay').checked=s.dual;
    $('transomIntro').textContent=light?'Choose the number of outboards for your estimate.':'Choose how many outboards to install on the transom.';
    $('countHint').textContent=n()>=3?'Multi-engine controls and rigging are quoted for your installation.':'';
    $('ccsEquipment').hidden=light;
    $('helmIntro').textContent=light?'Choose a Garmin display for your helm.':'Choose a flush-mounted Garmin GPSMAP display for the Weenav app.';
    $('helmDoris').textContent=light?'Helm controls':n()>1?'DORIS twin-lever control':'DORIS single-lever control';
    $('controlHint').textContent=light?'Control selection is confirmed with your installer.':n()>=3?'Custom controls and multi-engine rigging are quoted separately.':n()===2?'Two levers move together as the helm comes into view.':'The lever moves to full forward, then returns to neutral as the camera pulls back.';
    $('battIntro').textContent=!s.batteries?'Your build excludes the battery pack.':light?'Choose your battery pack. Estimates assume planing at about 25 mph (22 knots).':'Choose your ZYONIX battery pack. The smallest pack is included by default; range is confirmed for your boat and use.';
    $('packOpts').hidden=!s.batteries;$('kronosBatt').hidden=light||!s.batteries;
    if(light){fill('packOpts',PACKS.map(function(pk,i){var r=RANGE[p.hp][i];return btn('<b>Pack '+pk.n+'</b><small>'+pk.kwh+' kWh</small><small><strong>'+r[0]+' mi · '+r[1]+'</strong></small>'+(i===2?'<span class="tag green">Default</span>':''),s.pack===i,function(){s.pack=i;render()},'center')}))}
    // KRONOS : mêmes packs XS à XL, sans prix ni autonomie (sur devis). Le choix ne change pas l'image du lecteur.
    else if(s.batteries){fill('packOpts',PACKS.map(function(pk,i){return btn('<b>Pack '+pk.n+'</b><small>'+pk.kwh+' kWh</small><small>'+usd(packPrice(i))+(n()>1?' per motor':'')+'</small>',s.pack===i,function(){s.pack=i;render(true)},'center')}))}
    $('rangeHint').textContent=includedBattery?'Estimated range at planing speed. At slow speed (no-wake zones) you run much longer. Depends on boat, load and sea state.':'';

    fill('screenOpts',SCREENS[s.motor].map(function(x,i){return btn('<b>'+(s.motor==='kronos'?['GPSMAP 1223','GPSMAP 1523xsv','GPSMAP 1623xsv'][i]+' · ':'')+x.n+'</b><small>'+(x.p?'+'+usd(x.p):'Included')+'</small>',s.screen===i,function(){s.screen=i;render(true)},'center')}));
    var kwh=includedBattery?PACKS[s.pack].kwh:null;
    if(light){fill('chargeOpts',[btn('<b>Standard · 11.5 kW</b><small>240 V / 48 A · Included</small><small>'+(kwh?chargeHours(kwh,11.5)+' from 10 to 90%':'')+'</small>',!s.fast,function(){s.fast=false;render()}),btn('<b>Fast · 19.2 kW</b><small>240 V / 80 A · +$9,900</small><small>'+(kwh?chargeHours(kwh,19.2)+' from 10 to 90%':'')+'</small>',s.fast,function(){s.fast=true;render()})])}
    else{fill('chargeOpts',[])}
    $('chargeIntro').textContent=light?'Choose an onboard AC charger for your plan.':'Watch the CCS2 connector mate with the mounted outboard. The cable stays connected to the dock through the final view.';
    $('chargeCallout').textContent=light?(includedBattery?'Estimated 10–90% charge time at 9.6 kW: '+chargeHours(kwh,9.6)+'. Actual power depends on the dock, charger and battery.':'Charge time depends on the battery you install.'):'Dockside illustration with CCS2. Connector availability for your market and available power at your dock are confirmed with your installation.';
    var t=totals(),pay=payment(t.total);
    fill('termSeg',[[120,'10 yr'],[180,'15 yr'],[240,'20 yr']].map(function(o){var b=document.createElement('button');b.type='button';b.textContent=o[1];b.setAttribute('aria-pressed',s.term===o[0]?'true':'false');b.onclick=function(){s.term=o[0];render()};return b}));
    fill('downSeg',[[.10,'10%'],[.20,'20%'],[.30,'30%']].map(function(o){var b=document.createElement('button');b.type='button';b.textContent=o[1];b.setAttribute('aria-pressed',s.down===o[0]?'true':'false');b.onclick=function(){s.down=o[0];render()};return b}));
    var unpriced=[];
    if(s.color==='perle')unpriced.push('pearl finish');
    if(!light&&s.dual)unpriced.push('second Garmin');
    if(!light&&n()>=3)unpriced.push('multi-engine rigging');
    $('budgetPayment').innerHTML=usd(pay)+'<small>/mo</small>';
    $('budgetTerms').textContent=(s.term/12)+' years · '+Math.round(100*s.down)+'% down · '+numberWithin('apr',0,20).toFixed(2)+'% example APR';
    $('budgetScope').textContent=usd(t.total)+' '+(s.batteries?'with batteries included (Pack '+PACKS[s.pack].n+')':'motor only, without batteries')+'. '+(unpriced.length?'Quoted separately: '+unpriced.join(', ')+'.':'Before tax and installation.');
    $('monthly').innerHTML=usd(pay)+'<small>/mo</small>';
    $('cashLine').textContent=usd(t.total)+' equipment subtotal · '+usd(t.total*s.down)+' down · '+(s.term/12)+' years';
    var principal=t.total*(1-s.down);
    $('financeBalance').textContent=usd(principal)+' financed · '+usd(pay*s.term-principal)+' estimated interest over '+s.term+' payments.';
    var rows=[[m.name+' '+p.hp+' hp'+(n()>1?' × '+n():''),t.motor]];
    if(t.color || s.color==='perle')rows.push(['Color: '+cn.n,t.color||'To be quoted']);
    rows.push(!s.batteries?['Battery','Excluded']:light?['Battery · Pack '+PACKS[s.pack].n+(n()>1?' × '+n():''),t.batt]:['Battery · ZYONIX Pack '+PACKS[s.pack].n+' · '+PACKS[s.pack].kwh+' kWh'+(n()>1?' × '+n():''),t.batt]);
    rows.push(['Primary helm display '+SCREENS[s.motor][s.screen].n,t.screen||'Included']);
    if(!light&&s.dual)rows.push(['Second Garmin '+SCREENS.kronos[s.screen].n,'Quoted separately']);
    if(!light && n()>=3)rows.push(['Multi-engine controls & rigging','Quoted separately']);
    if(!light)rows.push(['Onboard AC charger · 19.2 kW','Included']);
    rows.push([light?'AC charger · '+(s.fast?'19.2':'11.5')+' kW':'Charging setup · CCS2 shown',light?(t.charge||'Included'):'Confirm with project']);
    $('priceRows').innerHTML=rows.map(function(r){return '<li><span>'+r[0]+'</span><span>'+(typeof r[1]==='number'?usd(r[1]):r[1])+'</span></li>'}).join('');

    var hours=numberWithin('hours',10,2000),gph=numberWithin('gph',1,60),gas=numberWithin('gas',1,10),elec=numberWithin('elec',.05,1);
    var gal=hours*gph*n(), year=gal*gas-gal*7.5*elec+900*n(), loan=year*s.term/12;
    $('kGal').textContent=Math.round(gal).toLocaleString('en-US');$('kYear').textContent=usd(year);$('kLoan').textContent=usd(loan);
    var net=pay-year/12;$('netMonthly').textContent=usd(net)+'/mo';
    $('netHint').textContent='(payment '+usd(pay)+' − savings '+usd(year/12)+')';

    var si=$('stageImg');
    if(light){var path=m.img(s.color),img=(window.WEENAV_STATIC_ASSET&&window.WEENAV_STATIC_ASSET(path))||path;if(si.getAttribute('src')!==img)si.src=img;si.alt='KRONOS Light 200 product photograph, '+cn.n;}
    $('stageName').textContent=m.name+' '+p.hp;
    $('stageSub').textContent=cn.n+' · '+COUNTS[s.count];
    $('installedIntro').textContent=light?'Your selected KRONOS Light equipment.':'Everything Weenav supplies, shown installed. The boat is for illustration only and is not part of the offer.';
    var summary=[['Motor',m.name+' '+p.hp+' · '+COUNTS[s.count]],['Finish',cn.n],['Battery',!s.batteries?'Motor only, no batteries':light?'Pack '+PACKS[s.pack].n:'ZYONIX Pack '+PACKS[s.pack].n+' · '+PACKS[s.pack].kwh+' kWh'],['Helm',light?'Garmin '+SCREENS.light[s.screen].n:(s.dual?'2 × ':'')+screenLabel()+' · '+(n()>1?'Twin':'Single')+' DORIS'],['Charging',light?(s.fast?'19.2':'11.5')+' kW AC':'19.2 kW onboard AC · CCS2 shown']];
    if(!light && n()>=3)summary.push(['Rigging','Custom controls & installation quoted separately']);
    $('installedList').replaceChildren(...summary.map(function(row){var li=document.createElement('li'),key=document.createElement('span'),value=document.createElement('strong');key.textContent=row[0];value.textContent=row[1];li.append(key,value);return li;}));
    renderView(light,preservePose===true);
    if(photoIndex)loadFinalPhoto();
    $('equipmentTotal').textContent=usd(t.total);
    if(focusGroup){var replacement=$(focusGroup).children[index];if(replacement)replacement.focus({preventScroll:true})}
  }
  ['apr','hours','gph','gas','elec'].forEach(function(id){
    var field=$(id);
    field.addEventListener('input',render);
    field.addEventListener('blur',function(){
      var raw=field.value.trim(),value=Number(raw);
      if(!raw||!Number.isFinite(value))field.value=field.dataset.validNumber||field.defaultValue;
      else field.value=String(Math.min(Number(field.max),Math.max(Number(field.min),value)));
      render();
    });
  });
  $('quoteForm').addEventListener('submit',function(e){
    e.preventDefault();
    if(!this.reportValidity())return;
    var lines=['WEENAV · US build request', 'Estimated payment on priced equipment: '+usd(payment(totals().total))+'/mo',...Array.from($('installedList').children,li=>Array.from(li.children,e=>e.textContent).join(': ')),
      '',...Array.from($('priceRows').children,li=>Array.from(li.children,e=>e.textContent).join(': ')),
      'Illustrative equipment subtotal: '+usd(totals().total),
      $('budgetScope').textContent,
      'Down payment: '+Math.round(100*s.down)+'% | Term: '+s.term+' months | Example APR: '+numberWithin('apr',0,20)+'%',
      'Illustrative annual energy & maintenance difference: '+$('kYear').textContent,'',
      'Name: '+$('fFirst').value+' '+$('fLast').value,'Email: '+$('fEmail').value,'Phone: '+$('fPhone').value,'ZIP: '+$('fZip').value,
      'Boat: '+$('fBoat').value,'Purchase timing: '+$('fWhen').value,'Sea-trial inquiry: '+($('fTrial').checked?'yes':'no'),
      'Dealer or builder: '+($('fDealer').checked?'yes':'no'),'','Local planning estimate. Taxes, installation and final pricing require confirmation.'];
    var url=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}));
    var link=document.createElement('a');link.href=url;link.download='Weenav-build-'+P().hp+'.txt';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    $('sent').style.display='block';
  });
  $('notesToggle').addEventListener('click',function(){var off=document.body.classList.toggle('no-notes');this.setAttribute('aria-pressed',off?'false':'true');this.textContent=off?'Show notes':'Hide notes';if(player)requestAnimationFrame(()=>player.resize())});

  // Photo HD du récapitulatif : index.json n'est chargé qu'à l'approche de la fin du parcours.
  var photoIndex=null, photoIndexLoading=false, PHOTOS=window.WEENAV_KRONOS_PHOTOS||'../../Photos_finales_KRONOS/';
  function loadFinalPhoto(){
    if(s.motor!=='kronos'){$('finalFrame').hidden=true;return;}
    if(!photoIndex){
      if(!photoIndexLoading){photoIndexLoading=true;fetch(PHOTOS+'index.json').then(function(r){return r.json()}).then(function(d){photoIndex=d.photos;loadFinalPhoto()}).catch(function(){photoIndexLoading=false})}
      return;
    }
    var ral=Number(selectedColor().ral.slice(4)),diag=[12,15,16][s.screen];
    var hit=photoIndex.find(function(x){return x.puissance_ch===P().hp&&x.moteurs===n()&&x.ral===ral&&x.diagonale_pouces===diag&&x.ecrans===(s.dual?2:1)&&x.batteries_ZYONIX===s.batteries});
    if(!hit){$('finalFrame').hidden=true;return;}
    var src=PHOTOS+hit.photo,img=$('finalPhoto');
    if(img.getAttribute('src')!==src){img.src=src;img.alt=P().hp+' hp KRONOS, '+COUNTS[s.count].toLowerCase()+', '+selectedColor().n+', '+(s.dual?'two ':'')+diag+'-inch Garmin'+(s.dual?' displays':' display')+(s.batteries?', ZYONIX batteries':', no batteries');}
    $('finalFrame').hidden=false;
  }
  // Vue finale nette : les images du lecteur font 900 × 1200 px et deviennent floues une fois agrandies.
  // Quand la dernière image (665) est affichée et immobile, on superpose la photo HD de la même configuration,
  // alignée sur le bateau peint dans le canvas (boîtes englobantes), sur un fond reprenant le dégradé du canvas.
  // Depuis le correctif Retina (frames 600 à 665 en 1800 × 2400), la superposition n'est plus nécessaire : HD_OVERLAY=false.
  var HD_OVERLAY=false, HD_FRAME=665, hdTimer=0, hdKey='', alphaBoxes={};
  function hideHD(){clearTimeout(hdTimer);hdKey='';$('stageHD').classList.remove('on');}
  function finalHD(frame){
    if(!HD_OVERLAY||frame!==HD_FRAME||s.motor!=='kronos'){hideHD();return;}
    clearTimeout(hdTimer);hdTimer=setTimeout(drawHD,260);
  }
  function box(data,w,h,test){var x0=w,y0=h,x1=-1,y1=-1;for(var y=0;y<h;y+=2)for(var x=0;x<w;x+=2){if(test(data,(y*w+x)*4,y)){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}return x1<0?null:[x0,y0,x1,y1]}
  function drawHD(){
    var c=$('motorCanvas'),src=$('finalPhoto').getAttribute('src');
    if(Number(c.dataset.frame)!==HD_FRAME||!src||$('finalFrame').hidden)return;
    var key=src+'@'+c.width+'x'+c.height;if(key===hdKey)return;
    var img=new Image();img.src=src;
    img.decode().then(function(){
      if(Number(c.dataset.frame)!==HD_FRAME)return;
      var W=c.width,H=c.height,cx=c.getContext('2d'),d;
      try{d=cx.getImageData(0,0,W,H).data}catch(e){return}
      var cb=box(d,W,H,function(D,k,y){var r=(y*W+3)*4;return Math.abs(D[k]-D[r])+Math.abs(D[k+1]-D[r+1])+Math.abs(D[k+2]-D[r+2])>40});
      var pb=alphaBoxes[src];
      if(!pb){var t=document.createElement('canvas');t.width=img.naturalWidth;t.height=img.naturalHeight;var tx=t.getContext('2d');tx.drawImage(img,0,0);pb=alphaBoxes[src]=box(tx.getImageData(0,0,t.width,t.height).data,t.width,t.height,function(D,k){return D[k+3]>40})}
      if(!cb||!pb)return;
      var sx=(cb[2]-cb[0])/(pb[2]-pb[0]),sy=(cb[3]-cb[1])/(pb[3]-pb[1]);
      if(Math.abs(sx-sy)/sx>.06)return; // cadrages trop différents : on garde l'image du lecteur
      var k=(sx+sy)/2,ox=cb[0]-pb[0]*k,oy=cb[1]-pb[1]*k;
      var o=$('stageHD');o.width=W;o.height=H;var ox2=o.getContext('2d');
      for(var y=0;y<H;y+=4){var q=(y*W+3)*4;ox2.fillStyle='rgb('+d[q]+','+d[q+1]+','+d[q+2]+')';ox2.fillRect(0,y,W,4)}
      ox2.imageSmoothingQuality='high';ox2.drawImage(img,ox,oy,img.naturalWidth*k,img.naturalHeight*k);
      hdKey=key;o.classList.add('on');
    }).catch(function(){});
  }
  window.addEventListener('resize',hideHD);
  function screenLabel(){return ['GPSMAP 1223 · 12″','GPSMAP 1523xsv · 15″','GPSMAP 1623xsv · 16″'][s.screen]}
  var anchors=['choose-motor','transom','battery','charging','helm','installed'];
  var names=['Motor','Transom','Battery bay','Charging','Helm','Your system'];
  var frames=[80,149,255,370,526,645,665];
  var destinations=[80,179,276,415,552,665];
  var progress=[0,.23,1.22,2.26,3.30,4.35,4.65];
  var panelIndex=-1, heldSupplyFrame=null, heldSupplyPanel=null;
  function setSupply(value){
    var displayed=Number($('motorCanvas').dataset.frame);
    heldSupplyFrame=player&&Number.isFinite(displayed)?displayed:null;heldSupplyPanel=panelIndex;
    s.batteries=value;render(true);
  }
  function stops(){
    var start=Math.max(0,window.scrollY+$('build').getBoundingClientRect().top-document.querySelector('.build-nav').offsetHeight);
    var available=Math.max(1,$('build').offsetHeight-document.querySelector('.deck-dock').offsetHeight);
    return frames.map(function(frame,i){return {frame:frame,top:start+available*progress[i]/progress[6]}});
  }
  function phaseOf(frame){
    var phase=0;while(phase<5 && frame>=frames[phase+1])phase++;return phase;
  }
  function activate(i){
    if(panelIndex!==i){
      var old=panelIndex<0?null:$(anchors[panelIndex]);
      var transfer=old&&old.contains(document.activeElement);
      panelIndex=i;
      anchors.forEach(function(id,j){var p=$(id);p.hidden=j!==i;p.inert=j!==i;});
      $('panelScroll').scrollTop=0;
      if(transfer)$('title-'+anchors[i]).focus({preventScroll:true});
    }
    $('viewTitle').textContent=names[i];$('viewCounter').textContent=(i+1)+' / 6';
  }
  function painted(state){
    if(s.motor==='light')return;
    $('motorCanvas').dataset.frame=String(state.frame);
    if(heldSupplyFrame!==state.frame)heldSupplyFrame=null;
    // Le panneau suit le chapitre réellement peint par le lecteur (state.chapterIndex), pas la position de scroll.
    var phase=Number.isInteger(state.chapterIndex)?state.chapterIndex:phaseOf(state.frame);
    if(heldSupplyFrame===state.frame)phase=heldSupplyPanel;
    activate(phase);
    if(phase>=4)loadFinalPhoto();
    finalHD(state.frame);
    var note=state.representationNote||'';$('viewNote').textContent=note;$('viewNote').hidden=!note;
  }
  function lightScroll(){
    if(s.motor!=='light')return;
    var y=window.scrollY,points=stops(),i=0;
    while(i<5&&y+1>=points[i+1].top)i++;
    activate(i);
  }
  function renderView(light,preservePose){
    $('motorCanvas').hidden=light;$('stageImg').hidden=!light;
    if(light){
      if(player){player.destroy();player=null}
      previousChoices=null;lightScroll();
      $('viewNote').textContent=P().hp===200?'Product photo':'KRONOS Light 200 shown for this finish.';$('viewNote').hidden=false;return;
    }
    var options={power:P().hp,motors:n(),screen:['standard','gpsmap15','gpsmap16'][s.screen],dual:s.dual,batteries:s.batteries,color:selectedColor().ral};
    if(!player && !staleViewer){
      try{
        player=WeenavKronos.mount({canvas:$('motorCanvas'),track:$('build'),baseURL:(window.WEENAV_KRONOS_ROOT||'../')+'configurateur-bis/maquettes/medias/',locale:'en',stageFit:'panorama',initial:options,getScrollStops:stops,onPaint:painted,
          onError:function(){ $('viewNote').textContent='This image could not be loaded.';$('viewNote').hidden=false;}});
      }catch(e){staleViewer=true;$('viewNote').textContent='The installation images could not be loaded.';$('viewNote').hidden=false;}
    }else if(player && (preservePose||JSON.stringify(options)!==previousChoices)){
      player.setOptions(options);
    }
    previousChoices=JSON.stringify(options);
  }
  function jump(index,frame){
    var target=frame||destinations[index];
    if(s.motor==='kronos'&&player){heldSupplyFrame=index===2&&!s.batteries?target:null;heldSupplyPanel=index;player.seekFrame(target);return;}
    var points=stops();
    window.scrollTo({top:points[index===5?6:index].top,behavior:'instant'});activate(index);
  }
  function openDialog(id){
    var d=$(id);
    if(!d||d.open)return;
    var existing=document.querySelector('dialog[open]');
    if(existing)existing.close();
    d.showModal();
  }
  $('motorSupply').addEventListener('click',function(){setSupply(!s.batteries)});
  $('restoreSupply').addEventListener('click',function(){
    setSupply(true);$('countOpts').querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  });
  $('dualDisplay').addEventListener('change',function(){s.dual=this.checked;render(true)});
  $('showConnection').addEventListener('click',function(){jump(3,436)});
  document.querySelectorAll('a[href^="#"]').forEach(function(link){
    link.addEventListener('click',function(e){
      var id=this.getAttribute('href').slice(1),i=anchors.indexOf(id);
      if(i!==-1){e.preventDefault();jump(i);}
      else if(id==='quote'||id==='summary'||id==='trial'){e.preventDefault();openDialog(id==='trial'?'quote':id);}
    });
  });
  document.querySelectorAll('[data-open]').forEach(function(b){b.addEventListener('click',function(){openDialog(this.dataset.open)})});
  document.querySelectorAll('[data-close]').forEach(function(b){b.addEventListener('click',function(){$(this.dataset.close).close()})});
  window.addEventListener('scroll',lightScroll,{passive:true});
  window.addEventListener('resize',lightScroll);
  function deepLink(){
    var id=location.hash.slice(1),i=anchors.indexOf(id);
    if(i>=0){jump(i);return;}
    if(['summary','quote','trial'].includes(id)){jump(5);openDialog(id==='trial'?'quote':id);}
  }
  $('menuToggle').addEventListener('click',function(){var open=$('siteMenu').classList.toggle('open');this.setAttribute('aria-expanded',open?'true':'false')});
  activate(0);render();
  if(location.hash&&location.hash!=='#build')requestAnimationFrame(deepLink);
  window.addEventListener('hashchange',deepLink);
})();

// Voyant temporaire de la page de test (Weenav, 29/11/2026) : avancement du « film assemblé ».
(function(){
  if(!window.WEENAV_SHOW_BAKE)return;
  var el=document.createElement('div');
  el.style.cssText='position:fixed;right:12px;bottom:12px;z-index:50;background:#132f55;color:#fff;font:600 12px Montserrat,Arial,sans-serif;padding:6px 10px;border-radius:8px;opacity:.9;pointer-events:none';
  document.body.appendChild(el);
  var last=-1,still=0,group='';
  setInterval(function(){
    var b=window.__kronosBake&&window.__kronosBake(); if(!b){el.textContent='Smooth mode: starting…';return}
    if(b.groupe!==group){group=b.groupe;still=0;last=-1}
    still=b.prets===last?still+1:0; last=b.prets;
    var total=/\/false$/.test(b.groupe)?490:586;
    el.textContent=(still>=3&&b.prets>0)?'Smooth mode: ready':'Smooth mode: preparing… '+Math.min(99,Math.round(100*b.prets/total))+' %';
  },700);
})();
