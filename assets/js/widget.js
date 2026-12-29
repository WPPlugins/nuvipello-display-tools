/* global LBAB_CONFIG */
(function () {
  'use strict';
  var root = document.getElementById('lbab-root');
  if (!root) return;
  // Avoid a theme's transformed wrappers changing viewport-fixed positioning.
  if (root.parentElement !== document.body) document.body.appendChild(root);
  ['lbab-reading-guide', 'lbab-reading-mask', 'lbab-magnifier'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el && el.parentElement !== document.body) document.body.appendChild(el);
  });

  var trigger = document.getElementById('lbab-trigger');
  var panel = document.getElementById('lbab-panel');
  var scaleOutput = document.getElementById('lbab-scale-output');
  var preview = document.getElementById('lbab-preview-text');
  var guide = document.getElementById('lbab-reading-guide');
  var mask = document.getElementById('lbab-reading-mask');
  var maskTop = mask ? mask.querySelector('.lbab-mask-top') : null;
  var maskBottom = mask ? mask.querySelector('.lbab-mask-bottom') : null;
  var magnifier = document.getElementById('lbab-magnifier');
  var speechStatus = document.getElementById('lbab-speech-status');
  var speechPause = document.getElementById('lbab-speech-pause');
  var speechStop = document.getElementById('lbab-speech-stop');
  var speechPrev = document.getElementById('lbab-speech-prev');
  var speechNext = document.getElementById('lbab-speech-next');
  var presetStatus = document.getElementById('lbab-preset-status');
  var config = window.LBAB_CONFIG || {};
  var edge = 12;
  var posKey = ((config.lab?'dtp_lab_':'')+'lbab-position-v1'); // Read the existing position from v0.1.0.
  var desktopPosKey=posKey, mobilePosKey=posKey+'-mobile';
  var mobileQuery=window.matchMedia('(max-width: 700px), (max-width: 950px) and (max-height: 500px) and (pointer: coarse)');
  var mobileUI=mobileQuery.matches, mobileNav=null, mobileFooter=null, mobileLayout=null, mobileModeButtons=[], mobileRouteButtons=[];
  var mobileKey=(config.lab?'dtp_lab_':'')+'lbab-mobile-layout-v1';
  var mobileOptions=read(mobileKey)||{};
  var mobileMode=['compact','half','full'].includes(mobileOptions.mode)?mobileOptions.mode:'full';
  var mobileLocked=mobileOptions.locked===true, mobileSnap=mobileOptions.snap===true;
  root.toggleAttribute('data-dt-mobile',mobileUI);root.dataset.dtMobileMode=mobileMode;
  if(mobileUI)posKey=mobilePosKey;
  var prefKey = ((config.lab?'dtp_lab_':'')+'lbab-preferences-v1'); // Retain existing visitor preferences.
  var drag = null, lastDragEnd = 0, x = 0, y = 0;
  var savedOpenPosition = null;
  var dockKey = (config.lab?'dtp_lab_':'')+'lbab-dock-v1';
  var dockChoices=['top','bottom','left','right','floating'];
  var dock=read(dockKey); var freshDock=dockChoices.indexOf(dock)<0; if(freshDock)dock='bottom';
  var dockReady=false;
  var dockStateKey=(config.lab?'dtp_lab_':'')+'lbab-dock-state-v2';
  var dockSaved=read(dockStateKey)||{}, bottomCorner=dockSaved.bottomCorner===true||(freshDock&&!Object.keys(dockSaved).length), dockPinned=dockSaved.pinned!==false, dockRecall=dockSaved.recall===true, dockWasOpen=dockSaved.open===true, dockCompact=dockSaved.compact!==false;
  var dockPointerTime=0;
  var resizeKey=(config.lab?'dtp_lab_':'')+'lbab-workspace-sizes-v1';
  var fitKey=(config.lab?'dtp_lab_':'')+'lbab-workspace-autofit-v1', fitStore=read(fitKey)||{}, autoFitButton=null;
  if(typeof fitStore!=='object'||Array.isArray(fitStore))fitStore={};
  var sizeStore=read(resizeKey), workspaceSizes={}, resizeHandle=null, resizeSession=null, widthHandles=[];
  // 0.9.48 RC2: keep the width grips inside the viewport when a top/bottom dock reaches the screen edge (same look, pointer and keyboard).
  function placeWidthHandles(){
    if(!widthHandles||!widthHandles.length||!panel)return;
    var r=panel.getBoundingClientRect(),vw=document.documentElement.clientWidth||window.innerWidth;
    widthHandles.forEach(function(b){
      if(b.hidden){
        b.style.removeProperty(b.dataset.edge);
        return;
      }var room=b.dataset.edge==='left'?r.left:vw-r.right;
      b.style.setProperty(b.dataset.edge,(-Math.min(22,Math.max(0,Math.floor(room)-2)))+'px');
    });
  }
  if(sizeStore&&typeof sizeStore==='object')dockChoices.forEach(function(d){
    var s=sizeStore[d];if(s&&typeof s==='object'){
      var clean={};['w','h'].forEach(function(k){if(valid(s[k])&&s[k]>=80&&s[k]<=4000)clean[k]=s[k];});
      if((d==='left'||d==='right')&&s.widthMigrated===1)clean.widthMigrated=1;
      if(Object.keys(clean).length)workspaceSizes[d]=clean;
    }
  });
  function sideMinimum(d){return d==='left'||d==='right'?460:400;}
  // A side dock must leave enough room for its content, even when it overlays the page.
  function sideWidth(value,v,d){
    var min=Math.min(sideMinimum(d),Math.max(1,v.w-12));
    var max=Math.max(min,Math.min(v.w-24,v.w-240,v.w*.76));
    return Math.round(clamp(value,min,max));
  }
  function migrateSideWidth(d){
    var s=workspaceSizes[d];
    if(mobileUI||panel.hidden||workspaceFull||!s||s.widthMigrated===1||!valid(s.w)||s.w>=sideMinimum(d))return;
    s.w=sideMinimum(d);s.widthMigrated=1;write(resizeKey,workspaceSizes);
  }
  function sizingDirection(){return root.dataset.dock||'floating';}
  function effectiveFit(d){
    return fitStore[d]===true||(d==='floating'&&fitStore[d]!==false&&!valid((workspaceSizes[d]||{}).h));
  }
  function syncWorkspaceSizing(direction){
    var d=direction||sizingDirection(), v=viewport(), s=workspaceSizes[d]||{};
    var side=d==='left'||d==='right', floating=d==='floating';
    if(side&&panel.dataset.inlineView==='expanded')migrateSideWidth(d);
    root.style.removeProperty('--lbab-user-width');root.style.removeProperty('--lbab-user-height');
    var fit=effectiveFit(d);
    root.toggleAttribute('data-workspace-autofit',!workspaceFull&&!side&&fit);
    if(autoFitButton){
      autoFitButton.disabled=side;
      autoFitButton.setAttribute('aria-pressed',String(!side&&fit));
    }
    if(!workspaceFull&&panel.dataset.inlineView==='expanded'){
      if(valid(s.w))root.style.setProperty('--lbab-user-width',(side?sideWidth(s.w,v,d):Math.round(clamp(s.w,Math.min(sideMinimum(d),v.w-24),Math.max(1,v.w-24))))+'px');
      if((!side)&&!fit&&valid(s.h))root.style.setProperty('--lbab-user-height',Math.round(clamp(s.h,Math.min(220,v.h-24),Math.max(1,v.h-(d==='top'?adminOffset:0)-24)))+'px');
    }
    if(resizeHandle){
      resizeHandle.hidden=panel.hidden||workspaceFull||panel.dataset.inlineView!=='expanded'||v.w<621||v.h<360;
      if(resizeHandle.dataset.resizeDirection!==d||!resizeHandle.firstChild)resizeHandle.replaceChildren(wsText('span','lbab-resize-symbol',floating?'↖':side?'↔':'↕'),wsText('span','lbab-resize-label',w('wsResizeShort','Resize')));
      widthHandles.forEach(function(b){
        b.hidden=resizeHandle.hidden||side||floating;
      });
      placeWidthHandles();
      resizeHandle.dataset.resizeDirection=d;
      resizeHandle.style.setProperty('cursor',floating?'nesw-resize':side?'ew-resize':'ns-resize','important');
    }
  }
  function resizeValues(d, initial, dx, dy){
    var v=viewport(), old=workspaceSizes[d]||{}, s=Object.assign({},old);
    delete fitStore[d];
    write(fitKey,fitStore);
    if(d==='left'||d==='right')s.w=sideWidth(initial.w+dx*(d==='left'?1:-1),v,d);
    if(d==='floating')s.w=Math.round(clamp(initial.w-dx,Math.min(sideMinimum(d),v.w-24),Math.max(1,v.w-24)));
    if((d==='top'||d==='bottom')&&initial.edge)s.w=Math.round(clamp(initial.w+dx*(initial.edge==='left'?-2:2),Math.min(sideMinimum(d),v.w-24),v.w-24));
    if(!initial.edge&&(d==='top'||d==='bottom'||d==='floating'))s.h=Math.round(clamp(initial.h+dy*(d==='top'||d==='floating'&&(initial.direction||panel.dataset.direction)==='down'?1:-1),Math.min(220,v.h-24),Math.max(1,v.h-(d==='top'?adminOffset:0)-24)));
    workspaceSizes[d]=s;placePanel();placeWidthHandles();
  }
  function resetPanelDimensions(){
    var d=sizingDirection(),s=workspaceSizes[d];
    if(s){delete s.w;delete s.h;if(!Object.keys(s).length)delete workspaceSizes[d];}
    write(resizeKey,workspaceSizes);placePanel();
  }
  function resetWorkspaceSize(){
    var d=sizingDirection();
    delete fitStore[d];
    write(fitKey,fitStore);
    resetPanelDimensions();
  }
  function initWorkspaceResize(){
    resizeHandle=wsButton('↔','lbab-workspace-resize');
    resizeHandle.setAttribute('aria-label',w('wsResize','Resize workspace'));
    resizeHandle.dataset.resizeLabel=w('wsResizeShort','Resize');
    resizeHandle.title=w('wsResizeHelp','Drag to resize. Arrow keys adjust size. Home or double-click restores the default.');
    resizeHandle.setAttribute('aria-describedby','lbab-resize-help');
    var help=wsText('span','lbab-inline-live',resizeHandle.title);help.id='lbab-resize-help';
    resizeHandle.hidden=true;panel.append(resizeHandle,help);
    resizeHandle.addEventListener('pointerdown',function(e){
      if(e.button!==0||resizeHandle.hidden)return;
      var r=panel.getBoundingClientRect();
      resizeSession={
        id:e.pointerId,
        d:sizingDirection(),
        direction:panel.dataset.direction,
        x:e.clientX,
        y:e.clientY,
        w:r.width,
        h:r.height
      };
      root.dataset.resizing=sizingDirection();try{resizeHandle.setPointerCapture(e.pointerId);}catch(err){}
      resizeHandle.focus({preventScroll:true});e.preventDefault();
    });
    // The floating panel moves with its resize handle. Window capture keeps a drag alive
    // even if the browser retargets the pointer while its containing box moves.
    function finish(e){
      if(!resizeSession||e&&e.pointerId!==resizeSession.id)return;
      resizeSession=null;
      delete root.dataset.resizing;
      write(resizeKey,workspaceSizes);
    }
    window.addEventListener('pointermove',function(e){
      var s=resizeSession;if(!s||e.pointerId!==s.id)return;
      if(e.pointerType==='mouse'&&e.buttons===0){finish(e);return;}
      resizeValues(s.d,s,e.clientX-s.x,e.clientY-s.y);e.preventDefault();
    },{capture:true,passive:false});
    ['pointerup','pointercancel'].forEach(function(n){window.addEventListener(n,finish,true);});
    window.addEventListener('blur',function(){finish();});
    ['left','right'].forEach(function(edge){
      var b=wsButton('','lbab-width-grip');
      b.dataset.edge=edge;
      b.hidden=true;
      b.title=w('wsResizeWidth','Drag to resize width');
      b.setAttribute('aria-label',b.title+' — '+edge);
      panel.append(b);
      widthHandles.push(b);
      b.addEventListener('pointerdown',function(e){
        if(e.button!==0||b.hidden)return;
        var r=panel.getBoundingClientRect();
        resizeSession={
          id:e.pointerId,
          d:sizingDirection(),
          edge:edge,
          x:e.clientX,
          y:e.clientY,
          w:r.width,
          h:r.height
        };
        root.dataset.resizing='width';
        try{
          b.setPointerCapture(e.pointerId);
        }catch(err){}b.focus({
          preventScroll:true
        });
        e.preventDefault();
      });
      b.addEventListener('dblclick',resetWorkspaceSize);
      b.addEventListener('keydown',function(e){
        if(e.key==='Home'){
          resetWorkspaceSize();
          e.preventDefault();
          return;
        }if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
        var r=panel.getBoundingClientRect();
        resizeValues(sizingDirection(),{
          w:r.width,
          h:r.height,
          edge:edge
        },e.key==='ArrowLeft'?-24:24,0);
        write(resizeKey,workspaceSizes);
        e.preventDefault();
      });
    });
    resizeHandle.addEventListener('dblclick',resetWorkspaceSize);
    resizeHandle.addEventListener('keydown',function(e){
      if(e.key==='Home'){e.preventDefault();resetWorkspaceSize();return;}
      var d=sizingDirection(),r=panel.getBoundingClientRect(), step=e.shiftKey?80:24;
      var dx=e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0,dy=e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0;
      if(!dx&&!dy||['left','right'].includes(d)&&!dx||['top','bottom'].includes(d)&&!dy)return;
      e.preventDefault();resizeValues(d,{w:r.width,h:r.height},dx,dy);write(resizeKey,workspaceSizes);
    });
  }
  var dockLayout=null, dockFrame=0, dockFixed=[], dockObserver=null, dockMutations=null, dockRefresh=false, dockFailed=false;
  function saveDockState(){
    if(mobileUI)return;
    write(dockStateKey,{
      pinned:dockPinned,
      recall:dockRecall,
      open:!panel.hidden,
      compact:dockCompact,
      bottomCorner:bottomCorner
    });
  }
  function edgeTab(){
    if(!dockReady)return;
    root.removeAttribute('data-tab-offset');
    root.toggleAttribute('data-bottom-corner',bottomCorner);
    root.removeAttribute('data-edge-tab'); // Always return to the branded movable launcher.
    // The same visible brand is used in every closed state; include it in the accessible name.
    var label=trigger.querySelector('.lbab-trigger-label');
    trigger.setAttribute('aria-label',(label?label.textContent.trim()+' — ':'')+(root.hasAttribute('data-edge-tab')?(i18n.dockOpenEdge||'Open display and reading preferences from this edge.'):(i18n.dockOpenBalloon||'Open display and reading preferences. Drag to move.')));
  }
  function syncCompact(){
    root.dataset.dockCompact=dockCompact?'true':'false';
    var b=document.getElementById('lbab-dock-size');
    if(b){
      b.setAttribute('aria-pressed',String(!dockCompact));
      b.textContent=dockCompact?(i18n.dockExpand||'More controls'):(i18n.dockCompact||'Compact bar');
    }
  }
  function syncPin(){
    var b=document.getElementById('lbab-dock-pin');
    if(b){
      b.setAttribute('aria-pressed',String(dockPinned));
      b.title=dockPinned?(i18n.dockPinned||'The bar stays open until you hide it.'):(i18n.dockPin||'The bar hides when you click elsewhere on the page.');
      b.disabled=dock==='floating';
      b.setAttribute('aria-label',i18n.inlinePin||'Keep open');
    }
  }
  function syncDockButtons(){
    var sel=panel.querySelector('.lbab-smart-dock-select');
    if(sel)sel.value=dock;
    var bs=panel.querySelectorAll('[data-dock-choice]');
    for(var i=0;i<bs.length;i++)bs[i].setAttribute('aria-pressed',String(bs[i].getAttribute('data-dock-choice')===dock));
  }
  // Track only styles owned by this module. Never replace page markup or remove site controls.
  function dockSet(list,el,key,value){
    var old=el.style.getPropertyValue(key),priority=el.style.getPropertyPriority(key);
    el.style.setProperty(key,value,'important');
    list.push({el:el,key:key,old:old,priority:priority,applied:el.style.getPropertyValue(key)});
  }
  function dockRestore(list){
    for(var i=list.length-1;i>=0;i--){
      var a=list[i];
      if(a.el.style.getPropertyValue(a.key)===a.applied&&a.el.style.getPropertyPriority(a.key)==='important'){
        if(a.old)a.el.style.setProperty(a.key,a.old,a.priority);
        else a.el.style.removeProperty(a.key);
      }
    }list.length=0;
  }
  var adminOffset=-1;
  function syncAdminBar(){
    // WordPress admin bar: keep a top dock below it. Fixed on desktop and tablet; scrolls away on small phones.
    var bar=document.getElementById('wpadminbar'),h=0;
    if(bar&&document.body.classList.contains('admin-bar')){
      var cs=getComputedStyle(bar);
      if(cs.display!=='none'&&cs.visibility!=='hidden'){
        var r=bar.getBoundingClientRect();
        h=cs.position==='fixed'?Math.max(0,r.bottom):Math.max(0,Math.min(r.bottom,r.height));
      }
    }
    h=Math.round(h);
    if(h!==adminOffset){
      adminOffset=h;
      root.style.setProperty('--lbab-adminbar',h+'px');
      if(typeof queueDock==='function'&&!panel.hidden)dockRefresh=true,queueDock();
    }
    return h;
  }
  function releaseDock(){
    if(dockFrame){cancelAnimationFrame(dockFrame);dockFrame=0;}
    if(dockLayout){dockRestore(dockLayout.styles);dockLayout=null;}
    dockRestore(dockFixed);root.removeAttribute('data-reserved');root.removeAttribute('data-dock-overlay');
  }
  function overlap(a,b){return a.right>b.left+1&&a.left<b.right-1&&a.bottom>b.top+1&&a.top<b.bottom-1;}
  function dockFixedElements(direction,amount){
    dockRestore(dockFixed);
    var pr=panel.getBoundingClientRect(), v=viewport(), all=document.body.querySelectorAll('*'), limit=Math.min(all.length,3500);
    // Bounded scan: only visible, viewport-anchored fixed/sticky elements, not nested fixed layers.
    for(var i=0;i<limit;i++){
      var el=all[i];
      if(root.contains(el)||el.closest('#wpadminbar,.dtr,[role="dialog"],[aria-modal="true"],#lbab-reading-guide,#lbab-reading-mask,#lbab-magnifier'))continue;
      var cs=getComputedStyle(el);if(cs.position!=='fixed'&&cs.position!=='sticky')continue;
      if(cs.display==='none'||cs.visibility==='hidden'||cs.transform!=='none')continue;
      var par=el.parentElement, nested=false;
      while(par&&par!==document.body){
        var ps=getComputedStyle(par);
        if(ps.position==='fixed'||ps.position==='sticky'||ps.transform!=='none'||ps.filter!=='none'){
          nested=true;
          break;
        }par=par.parentElement;
      }
      if(nested)continue;
      var r=el.getBoundingClientRect();if(!r.width||!r.height)continue;
      var val=parseFloat(cs.getPropertyValue(direction));
      if(cs.position==='sticky'){
        if(Number.isFinite(val)&&val>=0&&val<amount)dockSet(dockFixed,el,direction,(val+amount)+'px');
        continue;
      }
      if(!overlap(r,pr))continue;
      if(!Number.isFinite(val)||val<0)continue;
      var side=direction==='left'||direction==='right', span=side?r.width:r.height;
      // Full-width headers/footers on side docks: keep their other edge and shrink width only when needed.
      if(side&&r.width>=v.w*.75&&r.width-amount>=240){
        dockSet(dockFixed,el,'width',(r.width-amount)+'px');
        dockSet(dockFixed,el,'box-sizing','border-box');
      }else if(side&&span+amount>v.w-20||!side&&span+amount>v.h-20)continue;
      dockSet(dockFixed,el,direction,(val+amount)+'px');
    }
  }
  function reserveDock(){
    dockFrame=0;
    if(mobileUI||panel.hidden||dock==='floating'||!root.hasAttribute('data-dock')){releaseDock();return;}
    var direction=root.dataset.dock, r=panel.getBoundingClientRect(), v=viewport();
    if((direction==='left'||direction==='right')&&(v.w<980||v.h<500||v.w-r.width<240||dockFailed)){
      releaseDock();
      root.dataset.dockOverlay='true';
      var notice=document.getElementById('lbab-dock-layout-status');
      if(notice){
        notice.hidden=false;
        notice.textContent=i18n.dockOverlay||'Panel overlays the page to keep your chosen position.';
      }return;
    }
    root.removeAttribute('data-dock-overlay');
    var amount=Math.ceil((direction==='top'?r.bottom-syncAdminBar():direction==='bottom'?v.h-r.top:direction==='left'?r.right:v.w-r.left)+6);
    if(amount<=0||!Number.isFinite(amount))return;
    if(dockLayout&&dockLayout.edge===direction&&dockLayout.amount===amount&&!dockRefresh)return;
    dockRefresh=false;
    releaseDock();
    var html=document.documentElement, body=document.body, before=html.scrollWidth;
    var styles=[], padding='padding-'+direction, scroll='scroll-padding-'+direction;
    var b=parseFloat(getComputedStyle(body).getPropertyValue(padding))||0;
    var h=parseFloat(getComputedStyle(html).getPropertyValue(scroll))||0;
    dockSet(styles,body,padding,(b+amount)+'px');
    dockSet(styles,html,scroll,(h+amount)+'px');
    if(direction==='left'||direction==='right'){
      // Preserve the requested edge. Use an overlay if the theme cannot reflow.
      if(html.scrollWidth>Math.max(before,v.w)+2){
        dockRestore(styles);
        dockFailed=true;
        root.dataset.dockOverlay='true';
        var notice=document.getElementById('lbab-dock-layout-status');
        if(notice){
          notice.hidden=false;
          notice.textContent=i18n.dockOverlay||'Panel overlays the page to keep your chosen position.';
        }placeEquityNotice();
        syncEffects();
        return;
      }
    }
    dockLayout={edge:direction,amount:amount,styles:styles};
    root.dataset.reserved=direction;
    var msg=document.getElementById('lbab-dock-layout-status');
    if(msg){
      msg.hidden=direction===dock;
      msg.textContent=i18n.dockFallback||'Using a horizontal dock to keep the page usable.';
    }
    dockFixedElements(direction,amount);
    placeEquityNotice();syncEffects();
  }
  function queueDock(){if(!dockFrame)dockFrame=requestAnimationFrame(reserveDock);}
  function dockFocusProtect(e){
    if(panel.hidden&&root.hasAttribute('data-edge-tab')&&!root.contains(e.target)&&e.target.getBoundingClientRect){
      root.removeAttribute('data-tab-offset');
      if(overlap(e.target.getBoundingClientRect(),trigger.getBoundingClientRect())){
        var a=e.target.getBoundingClientRect(),v=viewport(),dir=root.dataset.edgeTab;
        root.dataset.tabOffset=(dir==='top'||dir==='bottom'?(a.left+a.right)/2>v.w/2:(a.top+a.bottom)/2>v.h/2)?'start':'end';
      }
      return;
    }
    if(Date.now()-dockPointerTime<700||!dockReady||panel.hidden||dock==='floating'||root.contains(e.target)||!e.target.getBoundingClientRect)return;
    // The bar never closes because of focus or a click. Scroll padding normally keeps focus visible;
    // for anything still covered, bring it into view instead of hiding the bar.
    requestAnimationFrame(function(){
      if(panel.hidden||root.contains(document.activeElement))return;
      var t=document.activeElement;
      if(!t||t===document.body||t===document.documentElement||!t.getBoundingClientRect||!t.scrollIntoView)return;
      if(overlap(t.getBoundingClientRect(),panel.getBoundingClientRect())){
        try{t.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});}catch(err){}
        requestAnimationFrame(function(){
          if(panel.hidden||document.activeElement!==t||t===document.body)return;
          var a=t.getBoundingClientRect(),b=panel.getBoundingClientRect();
          // Safety exception only when the actual keyboard-focused element remains fully covered.
          if(a.width>0&&a.height>0&&a.left>=b.left&&a.right<=b.right&&a.top>=b.top&&a.bottom<=b.bottom){
            closePanel(false);
            equityNotice(i18n.inlineFocus||'Bar hidden to show the focused control. Use the edge tab to reopen.',true);
          }
        });
      }
    });
  }

  function edgeDock(px,py){
    var v=viewport(), distances=[['top',py],['bottom',v.h-py],['left',px],['right',v.w-px]];
    distances.sort(function(a,b){
      return a[1]-b[1]
    });
    return distances[0][1]<90?distances[0][0]:null;
  }
  function chooseDock(d){
    if(mobileUI||dockChoices.indexOf(d)<0)return;
    if(workspaceFull){
      workspaceFull=false;
      fullSync(false);
    }releaseDock();
    dockFailed=false;
    if(inlineNav)inlineNav.scrollTop=0;
    dock=d;
    dockRecall=d!=='floating'&&dockRecall;
    write(dockKey,d);
    syncDockButtons();
    syncPin();
    edgeTab();
    if(!panel.hidden)placePanel();
    saveDockState();
  }
  function clearDockHint(){root.removeAttribute('data-dock-preview');}
  function dockHint(d){if(d)root.setAttribute('data-dock-preview',d);else clearDockHint();}
  var storedText = new Map(), queued = false;
  try {
    window.localStorage.removeItem(((config.lab?'dtp_lab_':'')+'lbab-language-v1'));
    
  } catch (err) {
    /* Storage is optional. */
  }

  function read(key) {
    try { return JSON.parse(window.localStorage.getItem(key)); } catch (err) { return null; }
  }
  function write(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
      
    } catch (err) {
      return false;
      /* Storage is optional or full. */
    }
  }
  function forget(key) {
    try { window.localStorage.removeItem(key); } catch (err) { /* Storage is optional. */ }
  }
  function clamp(value, low, high) { return Math.min(high, Math.max(low, value)); }
  function valid(value) { return typeof value === 'number' && Number.isFinite(value); }
  function viewport() {
    return { w: document.documentElement.clientWidth || window.innerWidth,
      h: window.innerHeight || document.documentElement.clientHeight };
  }
  function dimensions() {
    return { w: trigger.offsetWidth || (mobileUI?56:174), h: trigger.offsetHeight || (mobileUI?56:64) };
  }
  function setPosition(nextX, nextY, persist) {
    var v = viewport(), b = dimensions();
    x = clamp(nextX, edge, Math.max(edge, v.w - b.w - edge));
    y = clamp(nextY, edge, Math.max(edge, v.h - b.h - edge));
    root.style.left = Math.round(x) + 'px';
    root.style.top = Math.round(y) + 'px';
    if (persist) write(posKey, { x: Math.round(x), y: Math.round(y) });
    if (!panel.hidden) {
      if (savedOpenPosition) savedOpenPosition = {x:x, y:y};
      placePanel();
    }
  }
  function defaultPosition(side) {
    var v = viewport(), b = dimensions();
    if(mobileUI){setPosition(v.w-b.w-16,v.h-b.h-16,true);return;}
    setPosition(side === 'left' ? 16 : v.w - b.w - 16, v.h - b.h - 90, true);
  }
  var stored = read(posKey);
  if (stored && valid(stored.x) && valid(stored.y)) setPosition(stored.x, stored.y, false);
  else defaultPosition(config.side === 'left' ? 'left' : 'right');

  // Floating mode: keep the earlier vertical placement relative to the trigger.
  // Original dragged position remains saved; only the open state may move it.
  function placePanel() {
    syncAdminBar();
    if(mobileUI){
      root.removeAttribute('data-dock');
      releaseDock();
      syncDrawerNavigation();
      panel.style.left='';
      panel.style.top='';
      panel.style.maxHeight='';
      if(resizeHandle)resizeHandle.hidden=true;
      widthHandles.forEach(function(b){
        b.hidden=true;
      });
      return;
    }
    if(workspaceFull&&!panel.hidden){
      root.removeAttribute('data-dock');
      syncDrawerNavigation();
      releaseDock();
      panel.style.left='';
      panel.style.top='';
      panel.style.maxHeight='';
      syncWorkspaceSizing();
      fullSync(true);
      return;
    }
    if(dockReady && dock!=='floating'){
      var actual=dock;
      root.setAttribute('data-dock',actual);
      syncDrawerNavigation();syncWorkspaceSizing(actual);
      panel.style.left='';panel.style.top='';panel.style.maxHeight='';queueDock();
      return;
    }
    root.removeAttribute('data-dock');syncDrawerNavigation();releaseDock();syncWorkspaceSizing('floating');
    var v = viewport(), b = dimensions(), gap = 10;
    var usable = Math.max(1, v.h - 2 * edge);
    panel.style.maxHeight = usable + 'px';
    var pw = panel.offsetWidth;
    panel.toggleAttribute('data-dt458-wide',pw>=720);
    var below = v.h - edge - (y + b.h + gap);
    var above = y - edge - gap;
    // Height with a full viewport allowance is the natural panel height,
    // capped at the viewport. Smaller screens scroll inside the panel body.
    var needed = Math.min(panel.scrollHeight || usable, usable);
    var preferBelow = (y + b.h / 2) <= v.h / 2;
    var resizingFloating=resizeSession&&resizeSession.d==='floating';
    var down = resizingFloating?resizeSession.direction==='down':preferBelow;
    if (!resizingFloating && down && below < needed && above >= needed) down = false;
    else if (!resizingFloating && !down && above < needed && below >= needed) down = true;
    else if (!resizingFloating && below < needed && above < needed) {
      // The bubble moves, rather than clipping the panel to a tiny strip.
      down = preferBelow;
      var newY = down ? edge : v.h - edge - b.h;
      if (Math.abs(y - newY) > 0.5) {
        x = clamp(x, edge, Math.max(edge, v.w - b.w - edge));
        y = newY;
        root.style.left = Math.round(x) + 'px';
        root.style.top = Math.round(y) + 'px';
      }
    }
    var space = Math.max(1, down ? v.h - edge - (y + b.h + gap) : y - edge - gap);
    panel.style.maxHeight = Math.floor(space) + 'px';
    var ph = panel.offsetHeight;
    // Right-aligned to the bubble; viewport-clamped on narrower phones.
    var px = clamp(x + b.w - pw, edge, Math.max(edge, v.w - pw - edge));
    var py = down ? y + b.h + gap : y - gap - ph;
    panel.style.left = Math.round(px) + 'px';
    panel.style.top = Math.round(clamp(py, edge, Math.max(edge, v.h - ph - edge))) + 'px';
    panel.dataset.direction = down ? 'down' : 'up';
  }
  function openPanel(noFocus) {
    if (!panel.hidden) return;
    dismissSelection();
    savedOpenPosition = {x:x, y:y};
    panel.hidden = false;
    root.removeAttribute('data-edge-tab');
    if(workspaceFull){
      renderRoute(false);
      fullSync(true);
    }
    if (guide) guide.hidden = true;
    if (mask) mask.hidden = true;
    hideMagnifier();
    root.classList.add('lbab-is-open');
    trigger.inert = true;
    trigger.setAttribute('aria-hidden','true');
    // Retain the launcher dimensions for floating placement, but never paint it.
    ['visibility','opacity','pointer-events'].forEach(function(k,i){
      trigger.style.setProperty(k,['hidden','0','none'][i],'important');
    });
    // Keep the current inline route and scroll position on reopen.
    trigger.setAttribute('aria-expanded', 'true');
    placePanel();
    if(dockReady){equityColour();saveDockState();syncPin();syncEffects();}
    if(!noFocus){try { panel.focus({ preventScroll: true }); } catch (e) { panel.focus(); }}
    mobileSheetModal(true);
    placeWidthHandles();
    setTimeout(function(){
      mobileSheetModal(!panel.hidden);
      placeWidthHandles();
    },350);
  }
  function closePanel(restoreFocus) {
    if (panel.hidden) return;
    mobileSheetModal(false);
    panel.hidden = true;
    dt47Close(false);
    if(mobileLayout)dt458CloseMenu(false);
    closeMovePicker(false);cancelMoveDrag();
    if(resizeSession){resizeSession=null;write(resizeKey,workspaceSizes);}
    fullSync(false);
    if(dockReady&&!mobileUI) dockRecall=!restoreFocus&&dock!=='floating';
    // Explicit close restores the movable balloon; automatic hide may recall the edge.
    releaseDock();root.removeAttribute('data-dock'); clearDockHint();
    if(speechMap && speechMap.dictionary && speaking) stopSpeech('');
    if (savedOpenPosition) {
      var previous = savedOpenPosition;
      savedOpenPosition = null;
      setPosition(previous.x, previous.y, false);
    }
    hideGuide();
    if (mask) mask.hidden = !prefs.mask || !maskReady;
    root.classList.remove('lbab-is-open');
    trigger.inert = false;
    trigger.removeAttribute('aria-hidden');
    ['visibility','opacity','pointer-events'].forEach(function(k){trigger.style.removeProperty(k);});
    if(dockReady){
      edgeTab();
      equityColour();
      saveDockState();
      syncEffects();
      if(!restoreFocus&&document.activeElement)dockFocusProtect({
        target:document.activeElement
      });
    }
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }
  // 0.9.48 RC1: when the mobile panel covers the screen, keep keyboard and screen reader focus inside it.
  // Only page content present when the sheet opens is made inert; Display Tools' own body-level UI is left alone.
  var sheetInert=[], sheetObserver=null;
  function sheetOwn(el){
    return el===root||el.matches('script,style,link,template,noscript')||/^(lbab-|dt-|dtp-|dtr-)/.test(el.id||'')||/(^|\s)(dtr|dtp|lbab)([-_\s]|$)/.test(typeof el.className==='string'?el.className:'')||el.getAttribute('role')==='dialog'&&el.getAttribute('aria-modal')==='true';
  }
  function sheetProtect(el){
    if(el.nodeType!==1||el.inert||sheetOwn(el))return;
    el.inert=true;
    sheetInert.push(el);
  }
  function mobileSheetModal(on){
    var full=false;
    if(on&&!panel.hidden&&mobileUI&&!workspaceFull){
      var r=panel.getBoundingClientRect();
      full=r.height>=window.innerHeight*0.9&&r.width>=window.innerWidth*0.9;
    }
    if(!full){
      if(sheetObserver){sheetObserver.disconnect();sheetObserver=null;}
      if(sheetInert.length){sheetInert.forEach(function(el){if(el.inert)el.inert=false;});sheetInert=[];}
      if(!workspaceFull&&panel.getAttribute('aria-modal')==='true')panel.setAttribute('aria-modal','false');
      return;
    }
    Array.from(document.body.children).forEach(sheetProtect);
    // Page content added while the sheet is open is protected too; Display Tools and Pro dialogs are left alone.
    if(!sheetObserver&&window.MutationObserver){
      sheetObserver=new MutationObserver(function(list){
        list.forEach(function(m){
          Array.from(m.addedNodes).forEach(sheetProtect);
        });
      });
      sheetObserver.observe(document.body,{
        childList:true
      });
    }
    panel.setAttribute('aria-modal','true');
  }

  // Pointer capture supports mouse, pen and touchscreen without moving on scroll.
  trigger.addEventListener('pointerdown', function (event) {
    if (event.button !== 0 || drag || root.hasAttribute('data-edge-tab') || (mobileUI&&mobileLocked)) return;
    drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY,
      x: x, y: y, moved: false };
    trigger.setPointerCapture(event.pointerId);
  });
  trigger.addEventListener('pointermove', function (event) {
    if (!drag || event.pointerId !== drag.id) return;
    var dx = event.clientX - drag.startX, dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 8) {
      drag.moved = true;
      trigger.classList.add('lbab-dragging');
    }
    if (drag.moved) {
      setPosition(drag.x + dx, drag.y + dy, false);
      if(!mobileUI)dockHint(edgeDock(event.clientX,event.clientY));
      event.preventDefault();
    }
  });
  function finishDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    if (drag.moved) {
      if(mobileUI&&mobileSnap&&event.type==='pointerup'){
        var v=viewport(),b=dimensions();
        setPosition(x+b.w/2<v.w/2?edge:v.w-b.w-edge,y,true);
      }else setPosition(x, y, true);
      if(!mobileUI&&event.type==='pointerup'){var d=edgeDock(event.clientX,event.clientY);if(d)chooseDock(d);}
      // Suppress the synthesized click after a mouse/touch drag.
      lastDragEnd = Date.now();
    }
    drag = null; clearDockHint();
    trigger.classList.remove('lbab-dragging');
    if (trigger.hasPointerCapture(event.pointerId)) trigger.releasePointerCapture(event.pointerId);
  }
  trigger.addEventListener('pointerup', finishDrag);
  trigger.addEventListener('pointercancel', finishDrag);
  trigger.addEventListener('lostpointercapture',finishDrag);
  trigger.addEventListener('keydown',function(e){
    if(!mobileUI||mobileLocked||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='Home'){
      defaultPosition(config.side==='left'?'left':'right');
      return;
    }setPosition(x+(e.key==='ArrowLeft'?-24:e.key==='ArrowRight'?24:0),y+(e.key==='ArrowUp'?-24:e.key==='ArrowDown'?24:0),true);
  });
  trigger.addEventListener('click', function () {
    if (Date.now() - lastDragEnd < 500) return;
    if (panel.hidden) openPanel(); else closePanel(true);
  });

  // 0.9.45: local, allow-listed website appearance preferences. No external font or API requests.
  var dtFonts={
    original:'',
    system:'system-ui, sans-serif',
    arial:'Arial, sans-serif',
    verdana:'Verdana, sans-serif',
    tahoma:'Tahoma, sans-serif',
    trebuchet:'"Trebuchet MS", sans-serif',
    georgia:'Georgia, serif',
    times:'"Times New Roman", serif',
    courier:'"Courier New", monospace',
    atkinson:'"Atkinson Hyperlegible", Verdana, sans-serif',
    lexend:'Lexend, Verdana, sans-serif',
    opendyslexic:'OpenDyslexic, Verdana, sans-serif',
    noto:'"Noto Sans", system-ui, sans-serif'
  };
  var dtPagePalettes={
    Paper:['#fbf1db','#48351d','#463d30','#79531d'],
    Mint:['#e3f1e8','#205b46','#223e31','#245c75'],
    'Soft Blue':['#e2eef8','#193b60','#26394a','#154f82'],
    Lavender:['#eee8f7','#49346c','#342a46','#62439a'],
    Dark:['#20272e','#ffffff','#e2e8eb','#9bd9ef'],
    'High Contrast':['#000000','#ffff00','#ffffff','#ffff00']
  };
  var dtTypeKeys=['pageFont','fontScope','pageWeight','pageLine','pageLetter','pageWord'];
  var dtColorKeys=['pagePalette','pageBg','pageHeading','pageInk','pageLink','headingMark','mediaSat','mediaBright'];
  function dtHas(o,k){return Object.prototype.hasOwnProperty.call(o,k);}
  function dtHex(v){return typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);}
  function dtColorsOkay(c){
    return c.length===4&&c.every(dtHex)&&c.slice(1).every(function(v){
      return apRatio(c[0],v)>=4.5;
    });
  }
  function dtReset(keys){keys.forEach(function(k){prefs[k]=defaults[k];});}
  function dtTypeActive(){
    return dtTypeKeys.some(function(k){
      return k!=='fontScope'&&prefs[k]!==defaults[k];
    });
  }
  function dtColorActive(){
    return prefs.pagePalette!=='original'||prefs.headingMark||prefs.mediaSat!==100||prefs.mediaBright!==100;
  }
  var defaults = {
    pageFont:'original',
    fontScope:'all',
    pageWeight:'original',
    pageLine:0,
    pageLetter:0,
    pageWord:0,
    pagePalette:'original',
    pageBg:'#ffffff',
    pageHeading:'#173b50',
    pageInk:'#25342e',
    pageLink:'#176b9c',
    headingMark:false,
    mediaSat:100,
    mediaBright:100,
    center:false,
    mono:false,
    size: 100,
    textspacing: false,
    images: false,
    focus: false,
    guide: false,
    guideManual: false,
    guideColour: 'yellow',
    guideOpacity: 20,
    guideTextOnly: true,
    calm: false,
    contrast: false,
    contrastTheme: 'off',
    preset: 'standard',
    underline: false,
    highlight: false,
    font: false, spacing: false, cursor: false, grayscale: false, motion: false, theme: 'auto',
    mask: false, zoom: false, align: false, rate: 1, voice: '',
    bigtargets: false,
    darktext: false,
    clickread: false,
    imagereader: false,
    soundalert: false,
    captions: false,
    captionLanguage: "auto",
    captionSize: 135,
    captionTheme: "dark",
    hearingVolume: -1,
    mute: false,
    stopauto: false,
    follow: true,
    colour: 'off',
    scope: 'chosen',
    edited: false,
    localvoice: false,
    profileRestore: null
  };
  var prefs = Object.assign({}, defaults);
  // Profiles the site owner built (Display Tools Pro). The server has already limited them to known tools and values.
  var presetNames = ['kids', 'dyslexia', 'reading', 'visibility', 'motor', 'focus', 'colourvision', 'comfort', 'hearing', 'study'];
  function customProfile(name) {
    var all = config.customProfiles;
    return all && typeof all === 'object' && typeof name === 'string' && Object.prototype.hasOwnProperty.call(all, name) ? all[name] : null;
  }
  if (config.localOnly === true) prefs.localvoice = true; // the site owner chose local voices only
  var saved = read(prefKey);
  var bools = ['center','mono','textspacing', 'images', 'focus', 'guide', 'calm', 'contrast', 'underline', 'highlight', 'font', 'spacing', 'cursor', 'grayscale', 'motion', 'mask', 'zoom', 'align', 'bigtargets', 'darktext', 'clickread', 'imagereader', 'soundalert', 'captions', 'mute', 'stopauto'];
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
    if (valid(saved.size)) prefs.size = clamp(Math.round(saved.size / 10) * 10, 100, 200);
    bools.forEach(function (key) { prefs[key] = saved[key] === true; });
    if(typeof saved.captionLanguage==='string'&&/^(auto|[a-z]{2,8}(?:-[a-z0-9]{1,8})*)$/i.test(saved.captionLanguage))prefs.captionLanguage=saved.captionLanguage.toLowerCase();
    if([100,135,175,200].includes(saved.captionSize))prefs.captionSize=saved.captionSize;
    if(['dark','light','yellow'].includes(saved.captionTheme))prefs.captionTheme=saved.captionTheme;
    if(valid(saved.hearingVolume)&&saved.hearingVolume>=0&&saved.hearingVolume<=100)prefs.hearingVolume=Math.round(saved.hearingVolume);
    // Old unmodified Dyslexia/Study presets enabled the ruler automatically.
    prefs.guideManual = saved.guideManual === true || (typeof saved.guideManual === 'undefined' && saved.guide === true && (saved.edited === true || saved.preset === 'custom'));
    prefs.guide = prefs.guide && prefs.guideManual;
    if (['yellow', 'blue', 'green', 'neutral'].indexOf(saved.guideColour) !== -1) prefs.guideColour = saved.guideColour;
    if (valid(saved.guideOpacity)) prefs.guideOpacity = clamp(Math.round(saved.guideOpacity / 5) * 5, 5, 50);
    if (typeof saved.guideTextOnly === 'boolean') prefs.guideTextOnly = saved.guideTextOnly;
    if (['auto', 'light', 'dark'].indexOf(saved.theme) !== -1) prefs.theme = saved.theme;
    // Preserve the previous high-contrast boolean when moving to multiple styles.
    if (['off', 'bw', 'yellow', 'cream'].indexOf(saved.contrastTheme) !== -1) prefs.contrastTheme = saved.contrastTheme;
    else if (saved.contrast === true) prefs.contrastTheme = 'bw';
    if (valid(saved.rate)) prefs.rate = clamp(Math.round(saved.rate * 100) / 100, 0.5, 2);
    if (typeof saved.voice === 'string') prefs.voice = saved.voice.slice(0, 300);
    prefs.follow = saved.follow !== false;
    prefs.localvoice = saved.localvoice === true || config.localOnly === true;
    if (['chosen', 'paragraph', 'section', 'page'].indexOf(saved.scope) !== -1) prefs.scope = saved.scope;
    if (['off', 'soft', 'gray', 'prot', 'deut', 'trit', 'invert'].indexOf(saved.colour) !== -1) prefs.colour = saved.colour;
    if (saved.preset === 'easy') saved.preset = 'kids';
    else if (saved.preset === 'calm') saved.preset = 'focus';
    else if (saved.preset === 'keyboard') saved.preset = 'motor';
    if (['standard', 'kids', 'dyslexia', 'reading', 'visibility', 'motor', 'focus', 'colourvision', 'comfort', 'hearing', 'study', 'custom'].indexOf(saved.preset) !== -1 || customProfile(saved.preset)) prefs.preset = saved.preset;
    else prefs.preset = 'custom';
    prefs.edited = saved.edited === true && prefs.preset !== 'custom' && prefs.preset !== 'standard';
    prefs.contrast = prefs.contrastTheme !== 'off';
    if(dtHas(dtFonts,saved.pageFont))prefs.pageFont=saved.pageFont;
    if(['all','content','headings','paragraphs'].includes(saved.fontScope))prefs.fontScope=saved.fontScope;
    if(['original','400','500','600','700'].includes(saved.pageWeight))prefs.pageWeight=saved.pageWeight;
    [['pageLine',1.2,2.5],['pageLetter',0,0.2],['pageWord',0,0.5],['mediaSat',0,150],['mediaBright',60,120]].forEach(function(a){
      if(valid(saved[a[0]])&&saved[a[0]]>=a[1]&&saved[a[0]]<=a[2])prefs[a[0]]=saved[a[0]];
    });
    if(dtHas(dtPagePalettes,saved.pagePalette)||saved.pagePalette==='custom'){
      var c=[saved.pageBg,saved.pageHeading,saved.pageInk,saved.pageLink];
      if(dtColorsOkay(c)){
        prefs.pagePalette=saved.pagePalette;
        ['pageBg','pageHeading','pageInk','pageLink'].forEach(function(k,i){
          prefs[k]=c[i];
        });
      }
    }
    prefs.headingMark=saved.headingMark===true;
  }

  // Only allow restoration of known, bounded presentation values.
  function cleanProfileRestore(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    var result={};
    function validValue(k,v){
      if(bools.indexOf(k)>=0||k==='follow')return typeof v==='boolean';
      if(k==='size')return valid(v)&&v>=100&&v<=200&&v%10===0;
      if(k==='pageLine')return valid(v)&&(v===0||(v>=1.2&&v<=2.5));
      if(k==='pageLetter')return valid(v)&&v>=0&&v<=0.2;
      if(k==='pageWord')return valid(v)&&v>=0&&v<=0.5;
      if(k==='contrastTheme')return ['off','bw','yellow','cream'].includes(v);
      if(k==='colour')return ['off','soft','gray','prot','deut','trit','invert'].includes(v);
      return false;
    }
    Object.keys(raw).forEach(function(k){
      var v=raw[k];
      if(Array.isArray(v)&&v.length===2&&validValue(k,v[0])&&validValue(k,v[1])&&v[0]!==v[1])result[k]=v.slice();
    });
    return result;
  }
  if(saved&&prefs.preset!=='standard'&&prefs.preset!=='custom')prefs.profileRestore=cleanProfileRestore(saved.profileRestore);

  // Enlarge page text even in themes using fixed pixel sizes; restore original inline styles.
  var storedSelector = 'h1,h2,h3,h4,h5,h6,p,li,a,button,label,input,textarea,select,td,th,summary,blockquote,figcaption,small';
  function candidates() {
    return Array.prototype.filter.call(document.body.querySelectorAll(storedSelector), function (el) {
      return !root.contains(el) && !el.closest('.dtr,[aria-hidden="true"],svg,.dashicons,.fa,.fas,.far,.material-icons,[data-lbab-ignore]');
    });
  }
  function restoreText() {
    storedText.forEach(function (old, el) {
      if (!el.isConnected) return;
      if (old.inline) el.style.setProperty('font-size', old.inline, old.priority);
      else el.style.removeProperty('font-size');
    });
    storedText.clear();
  }
  function enlargeText() {
    if (prefs.size === 100) return;
    var changes = [];
    candidates().forEach(function (el) {
      if (!storedText.has(el)) {
        var px = Number.parseFloat(window.getComputedStyle(el).fontSize);
        if (!Number.isFinite(px) || px < 9 || px > 120) return;
        storedText.set(el, { px: px, inline: el.style.getPropertyValue('font-size'),
          priority: el.style.getPropertyPriority('font-size') });
      }
      changes.push([el, storedText.get(el).px]);
    });
    changes.forEach(function (item) {
      item[0].style.setProperty('font-size', (item[1] * prefs.size / 100).toFixed(2) + 'px', 'important');
    });
    fitHeadings();
  }
  // A big heading in a narrow column can be wider than the column, so the browser cuts a word in two
  // ("Nuvipell / o"). Only such a heading is made a little smaller, never below 70% of the size the
  // visitor chose and never below the size the site gave it. Body text keeps the chosen size.
  var fitContext = null;
  function longestWordWidth(el, size) {
    if (!fitContext) {
      var canvas = document.createElement('canvas');
      fitContext = canvas.getContext && canvas.getContext('2d');
      
    }
    if (!fitContext) return 0;
    var cs = window.getComputedStyle(el), spacing = Number.parseFloat(cs.letterSpacing) || 0;
    fitContext.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + size + 'px ' + cs.fontFamily;
    var text = cs.textTransform === 'uppercase' ? el.textContent.toUpperCase() : el.textContent;
    var widest = 0;
    text.split(/\s+/).forEach(function (word) {
      if (!word) return;
      var w = fitContext.measureText(word).width + spacing * word.length;
      if (w > widest) widest = w;
    });
    return widest;
  }
  function fitHeadings() {
    if (prefs.size === 100) return;
    storedText.forEach(function (old, el) {
      if (!el.isConnected || !/^H[1-4]$/.test(el.tagName) || !el.getClientRects().length) return;
      var cs = window.getComputedStyle(el);
      var target = old.px * prefs.size / 100, floor = Math.max(old.px, target * 0.7), size = target, guard = 0;
      var room = function () {
        return el.clientWidth - (Number.parseFloat(cs.paddingLeft) || 0) - (Number.parseFloat(cs.paddingRight) || 0);
        
      };
      while (guard++ < 14 && size > floor && room() > 0 && longestWordWidth(el, size) > room()) {
        size = Math.max(floor, size * 0.94);
        el.style.setProperty('font-size', size.toFixed(2) + 'px', 'important');
      }
    });
  }
  var fitTimer = 0;
  window.addEventListener('resize', function () {
    if (prefs.size === 100) return;
    window.clearTimeout(fitTimer);
    fitTimer = window.setTimeout(enlargeText, 200);
  });
  function queueText() {
    if (queued || prefs.size === 100) return;
    queued = true;
    window.requestAnimationFrame(function () { queued = false; enlargeText(); });
  }
  if (window.MutationObserver) {
    var observer = new MutationObserver(function (mutations) {
      if (prefs.size !== 100 && mutations.some(function (m) {
        return m.type === 'childList' && m.addedNodes.length > 0;
        
      })) queueText();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  // Smart Profiles: summary of what is switched on, and the two panel views.
  var i18n = config.i18n || {};
  var profileTitles = {};
  Array.prototype.forEach.call(panel.querySelectorAll('[data-lbab-preset]'), function (b) {
    var st = b.querySelector('strong');
    if (st) profileTitles[b.getAttribute('data-lbab-preset')] = st.textContent;
  });
  var summaryKeys = ['center','mono','font', 'spacing', 'textspacing', 'align', 'guide', 'mask', 'zoom', 'bigtargets', 'darktext', 'focus', 'underline', 'highlight',
    'cursor', 'clickread', 'imagereader', 'motion', 'calm', 'stopauto', 'captions', 'soundalert', 'mute', 'grayscale', 'images'];
  function choiceLabel(key) {
    var el = panel.querySelector('.lbab-choice[data-lbab-action="' + key + '"] .lbab-choice-text span');
    return el ? el.textContent.trim() : '';
  }
  function renderProfileSummary() {
    var title = document.getElementById('lbab-ps-title'), state = document.getElementById('lbab-ps-state'), list = document.getElementById('lbab-ps-list');
    if (!title || !state || !list) return;
    var items = [];
    if (prefs.size !== 100) items.push((i18n.textSize || 'Text size') + ': ' + prefs.size + '%');
    summaryKeys.forEach(function (k) { if (prefs[k]) { var l = choiceLabel(k); if (l) items.push(l); } });
    if (prefs.contrastTheme !== 'off') {
      var cb = panel.querySelector('[data-lbab-contrast="' + prefs.contrastTheme + '"]');
      if (cb) items.push(cb.textContent.trim());
      
    }
    if (prefs.colour !== 'off') {
      var kb = panel.querySelector('[data-lbab-colour="' + prefs.colour + '"]');
      if (kb) items.push(kb.textContent.trim());
      
    }
    var named = dt472Name();
    if (named) {
      title.textContent = (i18n.profileNamed || '%s profile').replace('%s', named);
      state.textContent = prefs.edited ? (i18n.customised || 'Customised') : (i18n.active || 'Active');
      
    }
    else if (items.length) {
      title.textContent = i18n.customSettings || 'Custom settings';
      state.textContent = i18n.active || 'Active';
      
    }
    else { title.textContent = i18n.noProfile || 'No profile is active'; state.textContent = ''; }
    var tip = document.getElementById('lbab-ps-tip');
    if (tip) {
      var tipText = prefs.preset === 'study' ? (i18n.tipStudy || '') : (prefs.preset === 'kids' ? (i18n.tipKids || '') : '');
      tip.textContent = tipText; tip.hidden = !tipText;
    }
    while (list.firstChild) list.removeChild(list.firstChild);
    items.forEach(function (t) {
      var li = document.createElement('li');
      li.textContent = t;
      list.appendChild(li);
      
    });
    var box = document.getElementById('lbab-profile-summary');
    var empty = !items.length;
    var more = box.querySelector('.lbab-ps-tools');
    if (more) more.hidden = false;
    var actions=box.querySelector('.dt472-profile-actions');
    if(!actions){actions=document.createElement('div');actions.className='dt472-profile-actions';
      var off=wsButton(w('dt47Remove','Turn off profile'),'lbab-control',dt472RemoveActive);
      off.dataset.dt472Off='summary';
      var edit=wsButton(w('dt472Edit','Edit profile tools'),'lbab-control',function(){
        if(equityPaused)return;
        var card=dt472Card();
        if(!card)return;
        if(dt47Origin===card&&dt47Preview){
          dt47Preview.querySelector('h3').focus();
          dt47Preview.scrollIntoView({
            block:'nearest'
          });
        }else dt47Open(card);
      });
      edit.dataset.dt472Edit='true';
      actions.append(off,edit);box.insertBefore(actions,more);}
    box.classList.toggle('dt472-has-profile',!!named);
    actions.hidden=!named;
    actions.querySelectorAll('button').forEach(function(b){
      b.disabled=equityPaused||!named;
    });
    var hint = box.querySelector('.lbab-ps-none');
    if (empty && !hint) {
      hint = document.createElement('p');
      hint.className = 'lbab-ps-none';
      box.insertBefore(hint, more);
      
    }
    if (hint) { hint.textContent = empty ? (i18n.noneOn || '') : ''; hint.hidden = !empty; }
  }
  function panelTabOrder() {
    return ['experience','profiles','tools','dictionary','studios'].filter(function(n){
      return !!document.getElementById('lbab-tab-'+n);
    });
    
  }
  function showTab(name, focusTab) {
    if(dockReady&&!routeRendering){routeTo('tab:'+name);return;}
    if(dockReady){equityShowLegacy(name);focusTab=false;}
    var order=panelTabOrder(); if(order.indexOf(name)<0)name=order[0];
    if(name!=='dictionary' && speechMap && speechMap.dictionary && speaking) stopSpeech('');
    order.forEach(function (n) {
      var tab = document.getElementById('lbab-tab-' + n), pane = document.getElementById('lbab-tabpanel-' + n);
      var on = n === name;
      if (tab) {
        tab.setAttribute('aria-selected', String(on));
        tab.tabIndex = on ? 0 : -1;
        if (on && focusTab) tab.focus();
        
      }
      if (pane) pane.hidden = !on;
    });
    var body = panel.querySelector('.lbab-panel-body');
    if (body) body.scrollTop = 0;
    if(dockReady&&!routeRendering){
      if(!panel.hidden){
        placePanel();
        var dest=document.getElementById('lbab-tabpanel-'+name);
        if(dest&&!dest.hidden){
          dest.tabIndex=-1;
          dest.focus({
            preventScroll:true
          });
        }
      }
    }
  }
  var audienceConfig=config.audience||{}, audienceAllowed=Array.isArray(audienceConfig.enabled)?audienceConfig.enabled:[], audienceKey=(config.lab?'dtp_lab_':'')+'lbab-experience-v1';
  var currentAudience=audienceConfig.default||'adult';
  function setAudience(id, remember) {
    if(audienceAllowed.indexOf(id)<0)return;
    currentAudience=id;
    root.setAttribute('data-audience',id);
    panel.querySelectorAll('[data-lbab-audience]').forEach(function(b){
      b.setAttribute('aria-pressed',String(b.getAttribute('data-lbab-audience')===id));
    });
    panel.querySelectorAll('[data-lbab-audience-home]').forEach(function(n){
      n.hidden=n.getAttribute('data-lbab-audience-home')!==id;
    });
    if(remember&&audienceConfig.switch&&!audienceConfig.preview)write(audienceKey,id);
    root.dispatchEvent(new CustomEvent('lbab:audience',{detail:id}));
    if(!panel.hidden)placePanel();
  }
  var storedAudience=audienceConfig.switch&&!audienceConfig.preview?read(audienceKey):null;
  if(audienceAllowed.indexOf(storedAudience)>=0)currentAudience=storedAudience;
  if(audienceAllowed.length)setAudience(currentAudience,false);
  panel.addEventListener('keydown', function (event) {
    var tab = event.target.closest && event.target.closest('[role="tab"]');
    if (!tab) return;
    var order = panelTabOrder(), cur = order.indexOf(tab.getAttribute('data-lbab-tab')), next = -1;
    if (event.key === 'ArrowRight') next = (cur + 1) % order.length;
    else if (event.key === 'ArrowLeft') next = (cur - 1 + order.length) % order.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = order.length - 1;
    if (next < 0) return;
    event.preventDefault();
    showTab(order[next], true);
  });

  // Darken light-grey text on light backgrounds (opt-in). Original inline colours are restored.
  var darkTouched = [], darkTimer = 0, darkRunning = false;
  function parseRgb(value) {
    var m = /rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)(?:[ ,/]+([\d.]+))?/.exec(value || '');
    return m ? { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] } : null;
  }
  function lum(c) {
    function f(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function backdrop(el) {
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
      var cs = window.getComputedStyle(n);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return null;
      var c = parseRgb(cs.backgroundColor);
      if (c && c.a > 0.95) return c;
      if (c && c.a > 0) return null;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  }
  function clearDarkText() {
    darkTouched.forEach(function (it) {
      if (!it.el.isConnected) return;
      if (it.val) it.el.style.setProperty('color', it.val, it.pri); else it.el.style.removeProperty('color');
      it.el.removeAttribute('data-lbab-dark');
    });
    darkTouched = [];
  }
  function applyDarkText() {
    if (darkRunning) return;
    darkRunning = true;
    clearDarkText();
    var inactive = !prefs.darktext || prefs.contrastTheme !== 'off' || prefs.colour === 'invert';
    if (!inactive) {
      var list = document.body.querySelectorAll('p,li,span,div,td,th,dd,dt,label,small,blockquote,figcaption,h1,h2,h3,h4,h5,h6,a,em,strong');
      var seen = 0;
      for (var i = 0; i < list.length && seen < 4000; i++) {
        var el = list[i];
        if (el.closest('#lbab-root,.dtr')) continue;
        var own = false;
        for (var k = 0; k < el.childNodes.length; k++) {
          if (el.childNodes[k].nodeType === 3 && el.childNodes[k].nodeValue.trim()) { own = true; break; }
        }
        if (!own) continue;
        seen++;
        var fg = parseRgb(window.getComputedStyle(el).color);
        if (!fg || fg.a < 0.95) continue;
        var mx = Math.max(fg.r, fg.g, fg.b), mn = Math.min(fg.r, fg.g, fg.b);
        if (mx - mn > 40 || mx < 60) continue;           // coloured or already dark
        var bg = backdrop(el);
        if (!bg || lum(bg) < 0.5) continue;               // dark or unknown background
        var l1 = lum(fg), l2 = lum(bg);
        if ((l2 + 0.05) / (l1 + 0.05) >= 7) continue;     // already strong enough
        darkTouched.push({
          el: el,
          val: el.style.getPropertyValue('color'),
          pri: el.style.getPropertyPriority('color')
        });
        el.style.setProperty('color', '#111', 'important');
        el.setAttribute('data-lbab-dark', '1');
      }
    }
    darkRunning = false;
  }
  function queueDarkText() {
    if (darkTimer) window.clearTimeout(darkTimer);
    darkTimer = window.setTimeout(function () { darkTimer = 0; applyDarkText(); }, 250);
  }
  if (window.MutationObserver) {
    new MutationObserver(function (mutations) {
      if (prefs.darktext && mutations.some(function (m) {
        return m.type === 'childList' && m.addedNodes.length > 0;
        
      })) queueDarkText();
    }).observe(document.body, { childList: true, subtree: true });
  }
  function dtApplyWebsite(){
    var d=document.documentElement, enabled=!equityPaused;
    var font=enabled&&prefs.pageFont!=='original'&&!prefs.font&&!prefs.mono;
    d.classList.toggle('dt45-font',font);d.dataset.dt45Scope=font?prefs.fontScope:'all';
    d.style.setProperty('--dt45-font',dtFonts[prefs.pageFont]||'inherit');
    var weight=enabled&&prefs.pageWeight!=='original';
    d.classList.toggle('dt45-weight',weight);
    d.style.setProperty('--dt45-weight',weight?prefs.pageWeight:'inherit');
    [['line','pageLine',''],['letter','pageLetter','em'],['word','pageWord','em']].forEach(function(a){
      var on=enabled&&prefs[a[1]]!==0&&!(a[0]==='line'?prefs.spacing:prefs.textspacing);
      d.classList.toggle('dt45-'+a[0],on);
      d.style.setProperty('--dt45-'+a[0],prefs[a[1]]+a[2]);
    });
    var colour=enabled&&prefs.pagePalette!=='original'&&prefs.contrastTheme==='off'&&!prefs.darktext&&prefs.colour==='off';
    if(colour&&!d.classList.contains('dt45-colours')){
      document.querySelectorAll('a[href]').forEach(function(a){
        if(a.closest('#lbab-root,.dtr,#wpadminbar,[data-lbab-ignore]'))return;
        var s=getComputedStyle(a), bg=s.backgroundColor;
        var solid=bg!=='transparent'&&!/^rgba\([^)]*,\s*0(?:\.0+)?\s*\)$/.test(bg);
        var border=['Top','Right','Bottom','Left'].some(function(k){
          return parseFloat(s['border'+k+'Width'])>0&&s['border'+k+'Style']!=='none';
        });
        if(solid||s.backgroundImage!=='none'||border||a.matches('[role="button"],[class*="button" i],[class*="btn" i],[class*="cta" i]'))a.setAttribute('data-dt45-cta','');
      });
    }
    d.classList.toggle('dt45-colours',colour);
    if(!colour)document.querySelectorAll('[data-dt45-cta]').forEach(function(a){
      a.removeAttribute('data-dt45-cta');
    });
    ['pageBg','pageHeading','pageInk','pageLink'].forEach(function(k){
      d.style.setProperty('--dt45-'+k,prefs[k]);
    });
    d.classList.toggle('dt45-headings',enabled&&prefs.headingMark);
    d.classList.toggle('dt45-media',enabled&&(prefs.mediaSat!==100||prefs.mediaBright!==100)&&!prefs.grayscale&&prefs.colour==='off'&&prefs.contrastTheme==='off');
    d.style.setProperty('--dt45-saturation',String(prefs.mediaSat/100));
    d.style.setProperty('--dt45-brightness',String(prefs.mediaBright/100));
  }
  function updatePreferences() {
    dtApplyWebsite();
    var mappings = {
      center:'lbab-reading-width',
      mono:'lbab-mono-reading',
      textspacing: 'lbab-text-spacing',
      images: 'lbab-hide-images',
      focus: 'lbab-strong-focus',
      calm: 'lbab-calm-view',
      contrast: 'lbab-high-contrast', underline: 'lbab-underline-links',
      highlight: 'lbab-highlight-links', font: 'lbab-readable-font',
      spacing: 'lbab-line-spacing', cursor: 'lbab-large-cursor',
      grayscale: 'lbab-grayscale-media', motion: 'lbab-reduced-motion',
      mask: 'lbab-reading-mask-on', align: 'lbab-left-align', bigtargets: 'lbab-big-targets',
      clickread: 'lbab-click-read', imagereader: 'lbab-image-reader', captions: 'lbab-captions-large'
    };
    bools.forEach(function (key) {
      if (mappings[key]) document.documentElement.classList.toggle(mappings[key], prefs[key]);
      var button = panel.querySelector('[data-lbab-action="' + key + '"]');
      if (button) button.setAttribute('aria-pressed', String(prefs[key]));
    });
    document.documentElement.classList.toggle('lbab-high-contrast', prefs.contrastTheme === 'bw');
    if (prefs.darktext || darkTouched.length) applyDarkText();
    renderProfileSummary();
    document.documentElement.classList.toggle('lbab-contrast-yellow', prefs.contrastTheme === 'yellow');
    document.documentElement.classList.toggle('lbab-contrast-cream', prefs.contrastTheme === 'cream');
    Array.prototype.forEach.call(panel.querySelectorAll('[data-lbab-contrast]'), function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-lbab-contrast') === prefs.contrastTheme));
    });
    Array.prototype.forEach.call(panel.querySelectorAll('[data-lbab-preset]'), function (btn) {
      var on=btn.dataset.lbabPreset===prefs.preset;btn.setAttribute('aria-pressed',String(on));
      if(on)btn.setAttribute('aria-current','true');else btn.removeAttribute('aria-current');
      dt473CardControls(btn,on);
    });
    if (guide) {
      if (!prefs.guide || !panel.hidden) hideGuide();
      var rgb = {
        yellow:'255,225,96',
        blue:'90,160,235',
        green:'86,177,117',
        neutral:'150,150,150'
      }[prefs.guideColour] || '255,225,96';
      guide.style.setProperty('--lbab-guide-fill', 'rgba(' + rgb + ',' + (prefs.guideOpacity / 100) + ')');
      guide.style.setProperty('--lbab-guide-edge', 'rgba(' + rgb + ',' + Math.min(.9, prefs.guideOpacity / 100 + .35) + ')');
    }
    var guideColour = panel.querySelector('[data-lbab-guide-colour]');
    var guideOpacity = panel.querySelector('[data-lbab-guide-opacity]');
    var guideValue = panel.querySelector('[data-lbab-guide-value]');
    var guideText = panel.querySelector('[data-lbab-guide-text]');
    if (guideColour) guideColour.value = prefs.guideColour;
    if (guideOpacity) guideOpacity.value = prefs.guideOpacity;
    if (guideValue) guideValue.textContent = prefs.guideOpacity + '%';
    if (guideText) guideText.checked = prefs.guideTextOnly;
    if (mask) mask.hidden = !prefs.mask || !panel.hidden || !maskReady;
    if (!prefs.zoom) hideMagnifier();
    syncRateUi();
    ['soft', 'gray', 'prot', 'deut', 'trit', 'invert'].forEach(function (c) {
      document.documentElement.classList.toggle('lbab-cf-' + c, prefs.colour === c && prefs.contrastTheme === 'off' && !(dockReady&&(!panel.hidden||root.hasAttribute('data-edge-tab'))));
    });
    Array.prototype.forEach.call(panel.querySelectorAll('[data-lbab-colour]'), function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-lbab-colour') === prefs.colour));
    });
    Array.prototype.forEach.call(panel.querySelectorAll('[data-lbab-scope]'), function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-lbab-scope') === prefs.scope));
    });
    var localBtn = panel.querySelector('[data-lbab-action="localvoice"]');
    if (localBtn) localBtn.setAttribute('aria-pressed', String(prefs.localvoice));
    var followBtn = panel.querySelector('[data-lbab-action="follow"]');
    if (followBtn) followBtn.setAttribute('aria-pressed', String(prefs.follow));
    if (mediaReady) applyMedia();
    root.setAttribute('data-theme', prefs.theme);
    Array.prototype.forEach.call(panel.querySelectorAll('[data-lbab-theme]'), function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-lbab-theme') === prefs.theme));
    });
    scaleOutput.textContent = prefs.size + '%';
    preview.style.fontSize = (15 * prefs.size / 100).toFixed(1) + 'px';
    preview.style.lineHeight = prefs.spacing ? '1.85' : '1.5';
    preview.style.fontFamily = prefs.font ? 'Verdana,"Trebuchet MS",Arial,sans-serif' : '';
    // Reflow classes are read by the Nuvipello layout compatibility stylesheet.
    // Do not enlarge text without allowing cards / grids to grow and wrap.
    document.documentElement.classList.toggle('lbab-text-enlarged', prefs.size > 100);
    document.documentElement.classList.toggle('lbab-text-large', prefs.size >= 130);
    document.documentElement.classList.toggle('lbab-text-extra-large', prefs.size >= 170);
    document.documentElement.style.setProperty('--lbab-layout-scale', String(prefs.size / 100));
    if (prefs.size === 100) restoreText(); else enlargeText();
    // Recalculate from actual menu label widths, not just font-size or viewport.
    scheduleHeaderMeasurement();
    document.dispatchEvent(new CustomEvent('lb:textsize-change', {detail: {scale: prefs.size / 100}}));
    savePrefs();
    dt472Sync();
    if(dockReady){equitySync();syncInline();syncWorkspace();syncEffects();}
    if (!panel.hidden) placePanel();
  }
  // A profile a page starts with is not saved: it applies to this page view only, until the visitor changes something themselves.
  var pageStart = '';
  var equityPauseKey=(config.lab?'dtp_lab_':'')+'lbab-equity-pause-v1';
  var equityPaused=false, equityHeld=null, equityHistory=[], equityLast=null, equityRestoring=false;
  function snapshot(){return Object.assign({},prefs);}
  function savePrefs(){
    if(equityPaused)return;
    // A manual edit takes ownership of that preference, even if later changed back.
    if(!equityRestoring&&equityLast&&prefs.preset===equityLast.preset&&prefs.profileRestore&&prefs.profileRestore===equityLast.profileRestore){
      var owned=Object.assign({},prefs.profileRestore), changed=false;
      Object.keys(owned).forEach(function(k){if(prefs[k]!==equityLast[k]){delete owned[k];changed=true;}});
      if(changed)prefs.profileRestore=owned;
    }
    var current=snapshot();
    if(equityLast && JSON.stringify(current)!==JSON.stringify(equityLast) && !equityRestoring){
      equityHistory.push(equityLast);
      if(equityHistory.length>20)equityHistory.shift();
    }
    equityLast=current;
    if(!pageStart)write(prefKey,prefs);
  }
  function pauseValues(){
    var base=Object.assign({},defaults);
    base.theme=prefs.theme;
    base.localvoice=prefs.localvoice||config.localOnly===true;
    return base;
  }
  function equityUndo(){
    if(equityPaused||!equityHistory.length)return;
    stopSpeech('');
    var beforePreset=prefs.preset, beforeRestore=prefs.profileRestore, privacy=prefs.localvoice;
    prefs=equityHistory.pop();
    prefs.localvoice=privacy||config.localOnly===true;
    pageStart='';
    equityRestoring=true;
    updatePreferences();
    equityRestoring=false;
    var msg=i18n.equityUndone||'Previous preferences restored.';
    if(beforePreset!==prefs.preset||beforeRestore!==prefs.profileRestore)dt473Announce(msg);
    else equityNotice(msg);
  }
  function equityPause(){
    stopSpeech('');
    if(equityPaused){
      prefs=Object.assign({},equityHeld||defaults);
      prefs.localvoice=prefs.localvoice||config.localOnly===true;
      equityPaused=false;
      equityHeld=null;
      forget(equityPauseKey);
      equityRestoring=true;
      updatePreferences();
      equityRestoring=false;
      renderRoute(true);
      equityNotice(i18n.equityResumed||'Display preferences restored.');
    }
    else {
      equityHeld=snapshot();
      equityPaused=true;
      write(equityPauseKey,true);
      prefs=pauseValues();
      updatePreferences();
      renderRoute(true);
      equityNotice(i18n.equityPaused||'Display changes paused. Preferences kept.');
    }
  }
  if (!saved && config.pageProfile && (customProfile(config.pageProfile) || presetNames.indexOf(config.pageProfile) !== -1)) {
    setPresetValues(config.pageProfile);
    pageStart = config.pageProfile;
  }
  equityLast=snapshot();
  if(read(equityPauseKey)===true){equityHeld=snapshot();equityPaused=true;prefs=pauseValues();}
  updatePreferences();
  if (pageStart && presetStatus && profileTitles[pageStart]) presetStatus.textContent = (i18n.pageProfileNote || 'This page started with the %s profile. You can turn it off in Smart Profiles.').replace('%s', profileTitles[pageStart]);

  // Nuvipello header: decide compact mode from measured contents, not A+ thresholds.
  // The component's *own* source CSS remains in charge at 100% text size.
  var headerFrame = 0;
  var headerResizeObserver = null;
  var measuringHeader = false;
  var compactBreakpoint = 1100;
  function scheduleHeaderMeasurement() {
    if (headerFrame) window.cancelAnimationFrame(headerFrame);
    headerFrame = window.requestAnimationFrame(function () {
      headerFrame = 0;
      measureHeader();
    });
  }
  function getNaturalNavWidth(nav) {
    var items = Array.prototype.filter.call(nav.children, function (el) {
      return el.nodeType === 1 && window.getComputedStyle(el).display !== 'none';
    });
    if (!items.length) return 0;
    var styles = window.getComputedStyle(nav);
    var gap = parseFloat(styles.columnGap || styles.gap) || 0;
    return items.reduce(function (width, el) {
      return width + el.getBoundingClientRect().width;
    }, 0) + gap * Math.max(0, items.length - 1);
  }
  function measureHeader() {
    if (measuringHeader) return;
    var doc = document.documentElement;
    if (!config.compat) { doc.classList.remove('lbab-header-compact'); return; }
    var header = document.querySelector(':is(.littlebloom-header-v2,.nuvipello-header-v2) :is(.littlebloom-floating-nav,.nuvipello-floating-nav)');
    if (!header || prefs.size === 100) {
      doc.classList.remove('lbab-header-compact');
      return;
    }
    // The source theme already exposes its native mobile navigation below 1100px.
    if (window.innerWidth <= compactBreakpoint) {
      doc.classList.remove('lbab-header-compact');
      return;
    }
    var left = header.querySelector(':is(.littlebloom-navigation-left,.nuvipello-navigation-left) .wp-block-navigation__container');
    var right = header.querySelector(':is(.littlebloom-navigation-right,.nuvipello-navigation-right) .wp-block-navigation__container');
    var logo = header.querySelector(':is(.littlebloom-logo-circle,.nuvipello-logo-circle)');
    var fallback = header.querySelector('.lb-mobile-menu');
    // Never hide desktop links if the compact alternative is absent.
    if (!left || !right || !logo || !fallback) {
      doc.classList.remove('lbab-header-compact');
      return;
    }
    measuringHeader = true;
    try {
      // Temporarily reveal desktop links only while measuring their natural widths.
      doc.classList.remove('lbab-header-compact');
      var style = window.getComputedStyle(header);
      var padding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
      var gap = parseFloat(style.columnGap || style.gap) || 0;
      var space = header.clientWidth - padding - logo.getBoundingClientRect().width - gap * 2;
      var required = 2 * Math.max(getNaturalNavWidth(left), getNaturalNavWidth(right));
      doc.classList.toggle('lbab-header-compact', required + 24 > space);
    } finally {
      measuringHeader = false;
    }
  }
  window.addEventListener('resize', scheduleHeaderMeasurement, { passive: true });
  window.addEventListener('lb:textsize-change', scheduleHeaderMeasurement);
  if (window.ResizeObserver) {
    var navHeader = document.querySelector(':is(.littlebloom-header-v2,.nuvipello-header-v2)');
    if (navHeader) {
      headerResizeObserver = new ResizeObserver(scheduleHeaderMeasurement);
      headerResizeObserver.observe(navHeader);
    }
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleHeaderMeasurement);
  // A saved non-default text preference must be evaluated on initial load.
  scheduleHeaderMeasurement();

  // Reading line and reading mask both follow the pointer (or the focused item).
  var maskReady = false;
  var effectControls=null, effectHint=null;
  function syncEffects(){
    if(!effectControls)return;
    effectControls.hidden=equityPaused||(!prefs.guide&&!prefs.mask)||workspaceFull&&!panel.hidden;
    effectControls.querySelector('[data-effect-off="guide"]').hidden=!prefs.guide;
    effectControls.querySelector('[data-effect-off="mask"]').hidden=!prefs.mask;
    effectHint.hidden=panel.hidden;
    positionEffects();
  }
  function positionEffects(){
    if(!effectControls||effectControls.hidden)return;
    var v=viewport(),r=effectControls.getBoundingClientRect(),gap=8,
      width=r.width,height=r.height, avoids=[];
    if(!panel.hidden)avoids.push(panel.getBoundingClientRect());
    else avoids.push(trigger.getBoundingClientRect());
    var f=document.activeElement;
    if(f&&f!==document.body&&!effectControls.contains(f))avoids.push(f.getBoundingClientRect());
    var top=syncAdminBar()+gap;
    var candidates=[[v.w-width-gap,top],[gap,top],[v.w-width-gap,v.h-height-gap],[gap,v.h-height-gap]];
    if(!panel.hidden){
      var b=panel.getBoundingClientRect();
      candidates.unshift([v.w-width-gap,b.bottom+gap],[v.w-width-gap,b.top-height-gap],[b.left-width-gap,top],[b.right+gap,top]);
    }
    var fit=candidates.find(function(p){
      var a={
        left:p[0],
        top:p[1],
        right:p[0]+width,
        bottom:p[1]+height
      };
      return a.left>=0&&a.top>=top&&a.right<=v.w&&a.bottom<=v.h&&!avoids.some(function(b){
        return overlap(a,b);
      });
    });
    // Keep the panel itself usable at extremely short sizes; the normal tool toggle remains available.
    if(!fit&&!panel.hidden){effectControls.hidden=true;return;}
    var pos=fit||candidates[2];
    effectControls.style.left=Math.max(0,pos[0])+'px';
    effectControls.style.top=Math.max(0,pos[1])+'px';
  }
  function initEffectControls(){
    effectControls=document.createElement('aside');
    effectControls.className='lbab-active-effects';
    effectControls.id='lbab-active-effects';
    effectControls.setAttribute('aria-label',w('wsActiveEffects','Active reading aids'));
    effectControls.hidden=true;
    effectHint=wsText('p','lbab-effect-hint',w('wsEffectHint','Hide tools to use these reading aids.'));
    effectControls.append(effectHint);
    [['guide','wsLineOff','Turn off reading line'],['mask','wsMaskOff','Turn off reading mask']].forEach(function(a){
      var b=wsButton(w(a[1],a[2])+' ×','lbab-effect-off',function(){
        if(!prefs[a[0]]||equityPaused)return;
        prefs[a[0]]=false;if(a[0]==='guide')hideGuide();
        pageStart='';markEdited();updatePreferences();
        var next=effectControls.querySelector('button:not([hidden])');
        if(next&&!effectControls.hidden)next.focus({
          preventScroll:true
        });
        else if(panel.hidden)trigger.focus({
          preventScroll:true
        });
        else panel.focus({
          preventScroll:true
        });
      });b.dataset.effectOff=a[0];effectControls.append(b);
    });
    root.append(effectControls);
    window.addEventListener('resize',syncEffects);document.addEventListener('focusin',positionEffects);
    syncEffects();
  }
  function hideGuide() {
    if (guide) { guide.hidden = true; guide.style.top = ''; }
  }
  function isGuideText(node) {
    if (!node || node.nodeType !== 1 || root.contains(node) || node.closest('.dtr,#wpadminbar,nav,header,footer,[role="navigation"],[aria-hidden="true"],[hidden],button,input,select,textarea,svg')) return false;
    var block = node.closest('p,h1,h2,h3,h4,h5,h6,li,blockquote,figcaption,dt,dd,td,th,pre,article,span,div');
    if (!block) return false;
    return Array.prototype.some.call(block.childNodes, function(n){
      return n.nodeType === 3 && !!n.nodeValue.trim();
      
    }) ||
      /^(P|H[1-6]|LI|BLOCKQUOTE|FIGCAPTION|DT|DD|TD|TH|PRE)$/.test(block.tagName) && !!block.textContent.trim();
  }
  function moveGuide(clientY, node, allowLine) {
    if (!panel.hidden || document.documentElement.classList.contains('dtr-open')) { hideGuide(); return; }
    var h = viewport().h;
    if (guide && prefs.guide && allowLine !== false && (!prefs.guideTextOnly || isGuideText(node))) {
      guide.style.top = Math.round(clamp(clientY - 22, 0, Math.max(0, h - 44))) + 'px';
      guide.hidden = false;
    } else hideGuide();
    if (mask && prefs.mask) {
      var band = Math.round(clamp(96 * (prefs.size / 100), 80, 240));
      var top = Math.round(clamp(clientY - band / 2, 0, Math.max(0, h - band)));
      maskTop.style.height = top + 'px';
      maskBottom.style.top = (top + band) + 'px';
      maskReady = true;
      mask.hidden = false;
    }
  }
  document.addEventListener('pointermove', function (event) {
    if (event.pointerType === 'touch' || !(prefs.guide || prefs.mask)) return;
    if (root.contains(event.target)) { hideGuide(); if (mask) mask.hidden = true; return; }
    moveGuide(event.clientY, event.target, true);
  }, { passive: true });
  document.addEventListener('touchmove', function (event) {
    if (!(prefs.guide || prefs.mask) || !event.touches || !event.touches[0] || root.contains(event.target)) return;
    var touch = event.touches[0];
    moveGuide(touch.clientY, document.elementFromPoint(touch.clientX, touch.clientY), true);
  }, { passive: true });
  document.addEventListener('focusin', function (event) {
    if (root.contains(event.target)) { hideGuide(); return; }
    if (prefs.guide || prefs.mask) {
      var rect = event.target.getBoundingClientRect();
      moveGuide(rect.top + Math.min(22, rect.height / 2), event.target, true);
    }
    showMagnifierFor(event.target, null);
  });
  document.addEventListener('pointerout', function(event){ if (!event.relatedTarget) hideGuide(); });
  window.addEventListener('blur', hideGuide);
  window.addEventListener('scroll', hideGuide, {passive:true});
  document.addEventListener('visibilitychange', function(){ if(document.hidden) hideGuide(); });

  // Text magnifier: shows the text under the pointer or focus in a larger, non-interactive box.
  var magTarget = null, magFrame = 0;
  var magSelector = 'h1,h2,h3,h4,h5,h6,p,li,a,button,label,td,th,summary,blockquote,figcaption,dt,dd,small,span,strong,em';
  function hideMagnifier() {
    magTarget = null;
    if (magnifier) magnifier.hidden = true;
  }
  function magText(el) {
    var text = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
    if (text.length > 320) text = text.slice(0, 317) + '…';
    return text;
  }
  function showMagnifierFor(node, event) {
    if (!magnifier || !prefs.zoom || !panel.hidden || !node || node.nodeType !== 1) return;
    var el = node.closest(magSelector);
    if (!el || root.contains(el) || el.closest('#lbab-magnifier,[aria-hidden="true"],svg')) {
      hideMagnifier();
      return;
      
    }
    // Prefer a block-level parent when pointing at inline fragments such as <span>, <strong> or <em>.
    while (el.parentElement && /^(SPAN|STRONG|EM)$/.test(el.tagName) && el.parentElement.closest(magSelector)) {
      el = el.parentElement.closest(magSelector);
    }
    var text = magText(el);
    if (!text) { hideMagnifier(); return; }
    if (el !== magTarget) {
      magTarget = el;
      magnifier.textContent = text;
    }
    magnifier.style.fontSize = Math.round(clamp(26 * Math.max(1, prefs.size / 100), 26, 40)) + 'px';
    magnifier.hidden = false;
    var v = viewport(), box = magnifier.getBoundingClientRect();
    var ax = event ? event.clientX : el.getBoundingClientRect().left;
    var ay = event ? event.clientY : el.getBoundingClientRect().bottom;
    var left = clamp(ax + 18, 12, Math.max(12, v.w - box.width - 12));
    var below = ay + 22;
    var top = below + box.height + 12 <= v.h ? below : Math.max(12, ay - box.height - 22);
    magnifier.style.left = Math.round(left) + 'px';
    magnifier.style.top = Math.round(top) + 'px';
  }
  document.addEventListener('pointerover', function (event) {
    if (!prefs.zoom || event.pointerType === 'touch') return;
    if (magFrame) window.cancelAnimationFrame(magFrame);
    var target = event.target, ev = { clientX: event.clientX, clientY: event.clientY };
    magFrame = window.requestAnimationFrame(function () { magFrame = 0; showMagnifierFor(target, ev); });
  }, { passive: true });
  document.addEventListener('pointerout', function (event) {
    if (!event.relatedTarget) hideMagnifier();
  }, { passive: true });
  document.addEventListener('focusout', hideMagnifier);
  window.addEventListener('scroll', hideMagnifier, { passive: true });

  // Read aloud: browser speech synthesis only. Text never leaves the device.
  var synth = window.speechSynthesis;
  var speechSupported = !!(synth && window.SpeechSynthesisUtterance);
  var i18n = config.i18n || {};
  var speaking = false, speechRun = 0, speechChunks = [], speechIndex = 0, speechLabel = '';
  var rateInput = document.getElementById('lbab-rate');
  var rateOutput = document.getElementById('lbab-rate-output');
  var voiceSelect = document.getElementById('lbab-voice');
  var selBtn = document.getElementById('lbab-selection-read');
  function rateLabel(r) { return r.toFixed(Math.abs(r * 10 - Math.round(r * 10)) < 0.00001 ? 1 : 2) + 'x'; }
  function syncRateUi() {
    if (rateInput) {
      rateInput.step = Math.abs(prefs.rate * 10 - Math.round(prefs.rate * 10)) < 0.00001 ? '0.1' : '0.01';
      rateInput.value = String(prefs.rate);
      rateInput.setAttribute('aria-valuetext', rateLabel(prefs.rate));
      
    }
    if (rateOutput) rateOutput.textContent = rateLabel(prefs.rate);
  }
  function setRate(value) {
    prefs.rate = clamp(Math.round(Number(value) * 10) / 10, 0.5, 2);
    syncRateUi();
    pageStart = '';
    savePrefs();
  }
  function setSpeechStatus(text) { if (speechStatus) speechStatus.textContent = text || ''; }
  // Public speech notifications are additive; the existing main panel still owns the engine.
  var coreSpeechListeners = [], coreSpeechState = 'stopped', coreSpeechDirty = false, coreSpeechRestartPending = false;
  function notifyCoreSpeech(state, detail) {
    var changed = coreSpeechState !== state;
    coreSpeechState = state;
    if (state === 'stopped' || state === 'finished') {
      coreSpeechDirty = false;
      coreSpeechRestartPending = false;
      
    }
    if (!changed && !detail) return;
    coreSpeechListeners.slice().forEach(function (fn) {
      try {
        fn(state, detail || null);
        
      } catch (e) {
        /* isolate add-ons */
      }
    });
  }
  function setSpeechButtons(active, paused, terminalState) {
    if (speechPause) {
      speechPause.disabled = !active;
      var label = speechPause.querySelector('span');
      if (label) label.textContent = paused ? (i18n.resume || 'Resume') : (i18n.pause || 'Pause');
    }
    if (speechStop) speechStop.disabled = !active;
    if (speechPrev) speechPrev.disabled = !active;
    if (speechNext) speechNext.disabled = !active;
    var hint=document.getElementById("lbab-playback-hint");if(hint)hint.hidden=!!active;
    notifyCoreSpeech(active ? (paused ? 'paused' : 'playing') : (terminalState || 'stopped'));
  }
  function pageLang() { return document.documentElement.lang || navigator.language || 'en'; }
  function fillVoices() {
    if (!speechSupported || !voiceSelect) return;
    var voices = synth.getVoices ? synth.getVoices() : [];
    var short = String(pageLang()).slice(0, 2).toLowerCase();
    if (prefs.localvoice) voices = voices.filter(function (v) { return v.localService; });
    var matching = voices.filter(function (v) {
      return v.lang && v.lang.slice(0, 2).toLowerCase() === short;
      
    });
    var list = matching.length ? matching : voices;
    // Local voices first: they follow the speed setting; some online voices ignore it.
    list = list.slice().sort(function (a, b) { return (b.localService ? 1 : 0) - (a.localService ? 1 : 0); });
    var current = prefs.voice;
    while (voiceSelect.options.length > 1) voiceSelect.remove(1);
    list.forEach(function (v) {
      var opt = document.createElement('option');
      opt.value = v.voiceURI || v.name;
      opt.textContent = v.name + ' (' + v.lang + ')' + (v.localService ? '' : ' – ' + (i18n.online || 'online'));
      voiceSelect.appendChild(opt);
    });
    voiceSelect.value = current;
    if (voiceSelect.value !== current) voiceSelect.value = '';
  }
  if (!speechSupported) {
    var speakBtn = panel.querySelector('[data-lbab-action="speak"]');
    if (speakBtn) speakBtn.disabled = true;
    [rateInput, voiceSelect].forEach(function (el) { if (el) el.disabled = true; });
    Array.prototype.forEach.call(panel.querySelectorAll('[data-lbab-action="rate-reset"]'), function (b) {
      b.disabled = true;
      
    });
    setSpeechStatus(i18n.unsupported || 'Your browser cannot read aloud.');
  } else {
    fillVoices();
    if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', fillVoices);
    else synth.onvoiceschanged = fillVoices;
    window.setTimeout(fillVoices, 600);
  }
  function reducedMotion() {
    return prefs.motion || prefs.calm || !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  // Text map: records where every piece of text lives in the page, so read aloud, highlighting and
  // click-to-read can point at the right sentence. The page itself is never changed.
  var blockSel = 'h1,h2,h3,h4,h5,h6,p,li,blockquote,td,th,figcaption,dt,dd,summary,button,a';
  function normalizeWithMap(raw, base) {
    var out = '', idx = [], prevSpace = true;
    for (var i = 0; i < raw.length; i++) {
      var ch = raw.charAt(i);
      if (/\s/.test(ch)) { if (!prevSpace) { out += ' '; idx.push(base + i); prevSpace = true; } }
      else { out += ch; idx.push(base + i); prevSpace = false; }
    }
    if (out.charAt(out.length - 1) === ' ') { out = out.slice(0, -1); idx.pop(); }
    return { s: out, idx: idx };
  }
  var hasWordChar;
  try {
    hasWordChar = new RegExp('[\\p{L}\\p{N}]', 'u');
    
  } catch (e) {
    hasWordChar = /[A-Za-z0-9\u00C0-\uFFFF]/;
    
  }
  function collectMap(scope, strict, range) {
    var parts = [], text = '', lastBlock = null;
    // The WordPress toolbar is for logged-in editors only, and buttons such as gallery arrows are controls, not content.
    var skip = '#lbab-selection-read,#lbab-selection-note,#lbab-root,#lbab-magnifier,#lbab-reading-mask,#lbab-reading-guide,#wpadminbar,.lbab-filters,script,style,noscript,template,[hidden]'
      + (strict ? ',[aria-hidden="true"]' : '') + (strict && !range ? ',button,[role="button"]' : '');
    var top = scope.nodeType === 1 ? scope : scope.parentNode;
    var walker = document.createTreeWalker(top, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        var parent = node.parentElement;
        if (!parent || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        if (!hasWordChar.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
        // arrows, bullets and other symbols would be read out by name
        if (parent.closest(skip)) return NodeFilter.FILTER_REJECT;
        if (strict && !parent.getClientRects().length) return NodeFilter.FILTER_REJECT;
        if (range && !range.intersectsNode(node)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    while (walker.nextNode() && text.length < 30000) {
      var node = walker.currentNode, raw = node.nodeValue, lo = 0, hi = raw.length;
      if (range) {
        if (node === range.startContainer) lo = range.startOffset;
        if (node === range.endContainer) hi = range.endOffset;
      }
      if (hi <= lo) continue;
      var norm = normalizeWithMap(raw.slice(lo, hi), lo);
      if (!norm.s) continue;
      var block = node.parentElement.closest(blockSel);
      // A new block (heading, paragraph, list item) starts a new sentence so the voice pauses.
      if (text) text += (block !== lastBlock && !/[.!?…:;]$/.test(text)) ? '. ' : ' ';
      parts.push({ node: node, g0: text.length, g1: text.length + norm.s.length, idx: norm.idx });
      text += norm.s;
      lastBlock = block;
    }
    return { text: text, parts: parts };
  }
  function mainArea() {
    // Choose the landmark with the most text; a page can contain several <article> or <main> elements.
    var best = null, bestLen = 0;
    Array.prototype.forEach.call(document.querySelectorAll('main, [role="main"], article, .entry-content, .site-main, #content'), function (el) {
      if (root.contains(el)) return;
      var len = (el.textContent || '').trim().length;
      if (len > bestLen) { best = el; bestLen = len; }
    });
    return best || document.body;
  }
  var headingSel = 'h1,h2,h3,h4,h5,h6,[role="heading"]';
  var paraSel = 'h1,h2,h3,h4,h5,h6,p,li,blockquote,td,th,figcaption,dt,dd';
  // Extend (or keep) a chosen range according to "How far to read".
  function scopedRange(range) {
    var r = range.cloneRange(), scope = prefs.scope;
    if (scope === 'chosen') return r;
    var end = r.endContainer, endEl = end.nodeType === 1 ? end : end.parentElement;
    if (!endEl) return r;
    try {
      if (scope === 'paragraph') {
        var para = endEl.closest(paraSel) || endEl;
        if (!root.contains(para)) r.setEnd(para, para.childNodes.length);
        return r;
      }
      var area = mainArea();
      if (!area.contains(endEl)) area = document.body;
      var stop = null;
      if (scope === 'section') {
        var hs = document.querySelectorAll(headingSel);
        for (var i = 0; i < hs.length; i++) {
          if (root.contains(hs[i]) || !area.contains(hs[i])) continue;
          if (r.comparePoint(hs[i], 0) > 0) { stop = hs[i]; break; }
        }
      }
      if (stop) r.setEndBefore(stop); else r.setEnd(area, area.childNodes.length);
    } catch (err) { /* keep what was chosen */ }
    return r;
  }
  function mapForRange(range, strict) {
    var anc = range.commonAncestorContainer;
    return collectMap(anc.nodeType === 1 ? anc : anc.parentNode, strict, range);
  }
  function readableMap() {
    var sel = window.getSelection ? window.getSelection() : null;
    if (sel && sel.rangeCount && !sel.isCollapsed && String(sel).trim()) {
      var picked = mapForRange(scopedRange(sel.getRangeAt(0)), false);
      if (picked.text) { picked.kind = 'selection'; return picked; }
    }
    var area = mainArea();
    var map = collectMap(area, true);
    if (!map.text && area !== document.body) map = collectMap(document.body, true);
    if (!map.text) map = collectMap(document.body, false);
    map.kind = 'page';
    return map;
  }
  function sentenceChunks(text) {
    var out = [], re = /[^.!?…\n]+[.!?…]*/g, m;
    while ((m = re.exec(text))) {
      var start = m.index, end = m.index + m[0].length;
      while (start < end && /\s/.test(text.charAt(start))) start++;
      while (end > start && /\s/.test(text.charAt(end - 1))) end--;
      while (end - start > 220) {
        var cut = text.lastIndexOf(' ', start + 220);
        if (cut <= start + 60) cut = start + 220;
        out.push({ start: start, end: cut });
        start = cut;
        while (start < end && /\s/.test(text.charAt(start))) start++;
      }
      if (end > start && /[^\s.!?…:;,]/.test(text.slice(start, end))) out.push({ start: start, end: end });
    }
    return out;
  }
  function rangeFor(map, a, b) {
    var parts = map.parts, lo = 0, hi = parts.length - 1, first = -1, last = -1, mid;
    while (lo <= hi) {
      mid = (lo + hi) >> 1;
      if (parts[mid].g1 > a) {
        first = mid;
        hi = mid - 1;
        
      } else lo = mid + 1;
      
    }
    lo = 0; hi = parts.length - 1;
    while (lo <= hi) {
      mid = (lo + hi) >> 1;
      if (parts[mid].g0 < b) {
        last = mid;
        lo = mid + 1;
        
      } else hi = mid - 1;
      
    }
    if (first < 0 || last < first) return null;
    var p1 = parts[first], p2 = parts[last];
    var so = a <= p1.g0 ? p1.idx[0] : p1.idx[Math.min(a, p1.g1 - 1) - p1.g0];
    var eo = b >= p2.g1 ? p2.idx[p2.idx.length - 1] + 1 : p2.idx[Math.max(b, p2.g0 + 1) - 1 - p2.g0] + 1;
    try {
      var r = document.createRange();
      r.setStart(p1.node, so);
      r.setEnd(p2.node, eo);
      return r;
      
    } catch (err) {
      return null;
      
    }
  }

  // Highlight what is being read (CSS Custom Highlight API; no page markup is changed).
  var speechMap = null;
  var speechDoneHook = null; // set by the Pro reading view: called when the whole text has been read
  var forceFollow = false;
  // set while the Pro reading view reads, so the reading position is always shown there
  var hlSupported = !!(window.CSS && window.CSS.highlights && typeof window.Highlight === 'function');
  function clearHighlights() {
    if (!hlSupported) return;
    window.CSS.highlights.delete('lbab-reading');
    window.CSS.highlights.delete('lbab-reading-word');
  }
  function scrollRangeIntoView(r) {
    var rect = r.getBoundingClientRect(), v = viewport();
    if (rect.height && (rect.top < 90 || rect.bottom > v.h - 90)) {
      var el = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
      if (el && el.scrollIntoView) el.scrollIntoView({
        block: 'center',
        behavior: reducedMotion() ? 'auto' : 'smooth'
      });
    }
  }
  function showSentence(index) {
    if (!(prefs.follow || forceFollow) || !hlSupported || !speechMap) return;
    var c = speechChunks[index];
    if (!c) return;
    var r = rangeFor(speechMap, c.start, c.end);
    if (!r) return;
    window.CSS.highlights.set('lbab-reading', new window.Highlight(r));
    window.CSS.highlights.delete('lbab-reading-word');
    scrollRangeIntoView(r);
  }
  function showWord(index, charIndex, charLength) {
    if (!(prefs.follow || forceFollow) || !hlSupported || !speechMap || typeof charIndex !== 'number') return;
    var c = speechChunks[index];
    if (!c) return;
    var a = c.start + charIndex;
    if (a >= c.end) return;
    var len = charLength > 0 ? charLength : 0;
    if (!len) {
      var e = a;
      while (e < c.end && /[^\s.,;:!?…]/.test(speechMap.text.charAt(e))) e++;
      len = Math.max(1, e - a);
      
    }
    var r = rangeFor(speechMap, a, Math.min(c.end, a + len));
    if (r) window.CSS.highlights.set('lbab-reading-word', new window.Highlight(r));
  }

  function matchingLocalVoice(lang) {
    var wanted=String(lang||'').toLowerCase(), base=wanted.split('-')[0];
    var list=Array.from(synth.getVoices?synth.getVoices():[]).filter(function(v){
      return v.localService===true && String(v.lang||'').toLowerCase().split('-')[0]===base;
    });
    return list.find(function(v){return String(v.lang).toLowerCase()===wanted;})||list[0]||null;
  }
  // Strict language match for translated speech; online access never overrides local-only policy.
  function translationVoice(lang,allowOnline) {
    var local=matchingLocalVoice(lang);
    if(!allowOnline||prefs.localvoice||config.localOnly===true)return local;
    var wanted=String(lang||'').toLowerCase(),base=wanted.split('-')[0];
    var list=Array.from(synth.getVoices?synth.getVoices():[]).filter(function(v){
      return v.localService===false&&String(v.lang||'').toLowerCase().split('-')[0]===base;
    });
    var selected=list.find(function(v){
      return prefs.voice&&(v.voiceURI||v.name)===prefs.voice;
    });
    if(selected)return selected;
    if(local)return local;
    return list.find(function(v){return String(v.lang).toLowerCase()===wanted;})||list[0]||null;
  }
  function pickVoice(lang) {
    var voices = synth.getVoices ? synth.getVoices() : [];
    if (prefs.localvoice) voices = voices.filter(function (v) { return v.localService; });
    var wanted = String(lang || '').toLowerCase(), short = wanted.split('-')[0];
    // A saved voice is used only when it speaks the language of this page.
    if (prefs.voice) {
      for (var k = 0; k < voices.length; k++) {
        if ((voices[k].voiceURI || voices[k].name) === prefs.voice && (voices[k].lang || '').toLowerCase().split('-')[0] === short) return voices[k];
      }
    }
    var exact = [], loose = [];
    voices.forEach(function (v) {
      var l = (v.lang || '').toLowerCase();
      if (l === wanted) exact.push(v); else if (l.split('-')[0] === short) loose.push(v);
    });
    var pool = exact.concat(loose);
    for (var i = 0; i < pool.length; i++) { if (pool[i].localService) return pool[i]; }
    return prefs.localvoice ? null : (pool[0] || null);
  }
  function stopSpeech(message) {
    speechRun += 1;
    speaking = false;
    speechChunks = [];
    speechMap = null;
    forceFollow = false;
    clearHighlights();
    if (speechSupported) synth.cancel();
    setSpeechButtons(false, false);
    setSpeechStatus(message === undefined ? (i18n.stopped || 'Stopped.') : message);
  }
  function speakFrom(from) {
    var run = ++speechRun;
    if(config.localOnly === true) prefs.localvoice = true;
    var lang = speechMap && speechMap.lang ? speechMap.lang : pageLang();
    var voice = speechMap && speechMap.strictVoice ? translationVoice(lang,speechMap.translationOnline===true) : pickVoice(lang);
    var refuse = function () {
      speechRun += 1;
      synth.cancel();
      speaking = false;
      clearHighlights();
      setSpeechButtons(false, false);
      setSpeechStatus(config.localOnly === true ? (i18n.noLocalVoiceSite || 'This site only allows voices on your device, and none matches this page language. Install a voice for this language in your device settings.') : (i18n.noLocalVoice || 'No voice on this device matches this page language.'));
      
    };
    if ((prefs.localvoice || (speechMap&&speechMap.strictVoice)) && !voice) { refuse(); return false; }
    if (prefs.localvoice) {
      // Never fall back to the browser's default voice, which may be an online one.
      try {
        var probe = new window.SpeechSynthesisUtterance('');
        probe.voice = voice;
        if (probe.voice !== voice) throw new Error('voice');
        
      } catch (err) {
        refuse();
        return false;
        
      }
    }
    if(speechMap&&speechMap.strictVoice)speechMap.translationOnlineActive=!!(voice&&voice.localService===false);
    speaking = true;
    setSpeechButtons(true, false);
    setSpeechStatus(speechLabel || i18n.reading || 'Reading aloud…');
    var chunks = speechChunks, map = speechMap, aborted = false;
    chunks.slice(from).forEach(function (chunk, offset) {
      if (aborted) return;
      var index = from + offset;
      var u = new window.SpeechSynthesisUtterance(map.text.slice(chunk.start, chunk.end));
      u.lang = voice ? voice.lang : lang;
      if (voice) {
        try { u.voice = voice; } catch (err) {
          if (prefs.localvoice || map.strictVoice) {
            aborted = true;
            refuse();
            return;
            
          } /* otherwise keep the default voice */
        }
      }
      // With local voices only, check every piece: it must really carry a voice that lives on this device.
      if ((prefs.localvoice || map.strictVoice) && (!voice || u.voice !== voice || ((prefs.localvoice || config.localOnly===true || !map.translationOnline) && voice.localService !== true))) {
        aborted = true;
        refuse();
        return;
        
      }
      u.rate = prefs.rate;
      u.onstart = function () {
        if (run === speechRun && speaking) {
          speechIndex = index;
          showSentence(index);
          notifyCoreSpeech(coreSpeechState, {
            index: index,
            total: chunks.length,
            range: rangeFor(map, chunk.start, chunk.end)
          });
          
        }
      };
      u.onboundary = function (e) {
        if (run !== speechRun || !speaking || !e || (e.name && e.name !== 'word')) return;
        showWord(index, e.charIndex, e.charLength);
      };
      u.onend = function () {
        if (run !== speechRun) return;
        if (index === chunks.length - 1) {
          speechRun += 1;
          speaking = false;
          clearHighlights();
          setSpeechStatus(i18n.done || 'Finished reading.');
          setSpeechButtons(false, false, 'finished');
          if (typeof speechDoneHook === 'function') {
            try {
              speechDoneHook('done');
              
            } catch (err) {
              /* the add-on's own code must not break reading */
            }
          }
        }
      };
      u.onerror = function (e) {
        if (run !== speechRun) return;
        if (e && (e.error === 'canceled' || e.error === 'interrupted')) { stopSpeech(); return; }
        // A real failure: stop the rest of the queue and tell the person why, instead of going quiet.
        var why = e && e.error;
        speechRun += 1; synth.cancel();
        speaking = false; clearHighlights(); setSpeechButtons(false, false);
        setSpeechStatus(why === 'not-allowed' ? (i18n.speechBlocked || 'Your browser did not allow speech. Press Read again.')
          : why === 'network' ? (i18n.speechNetwork || 'The voice could not be reached. Choose a voice on this device instead.')
          : (i18n.speechError || 'Reading stopped because your browser could not speak this text. Try another voice.'));
        if (typeof speechDoneHook === 'function') {
          try {
            speechDoneHook('error');
            
          } catch (err2) {
            /* the add-on's own code must not break reading */
          }
        }
      };
      synth.speak(u);
    });
    return !aborted;
  }
  function beginSpeech(map, startChunk, force) {
    if(equityPaused)return false;
    forceFollow = force === true;
    var chunks = sentenceChunks(map.text);
    if (!chunks.length) {
      setSpeechStatus(i18n.nothing || 'There is no text to read on this page.');
      return false;
      
    }
    speechRun += 1; clearHighlights(); synth.cancel();
    if (synth.paused) synth.resume();
    coreSpeechDirty = false; coreSpeechRestartPending = false;
    speechMap = map; speechChunks = chunks; speechIndex = startChunk || 0;
    speechLabel = map.kind === 'selection' ? (i18n.readingSel || 'Reading your selection…') : map.kind === 'page' ? (i18n.readingPage || 'Reading the page…') : '';
    hideSelectionButtons();
    return speakFrom(speechIndex) !== false;
  }
  function startSpeech() {
    if (!speechSupported) return;
    beginSpeech(readableMap(), 0);
  }
  // Click-to-read: read the clicked block, as far as "How far to read" allows.
  function startSpeechAt(block) {
    if (!speechSupported) return;
    var whole = document.createRange();
    whole.selectNodeContents(block);
    var map = mapForRange(scopedRange(whole), true);
    map.kind = prefs.scope === 'page' ? 'page' : '';
    beginSpeech(map, 0);
  }
  // Move to the previous or next sentence while reading.
  function stepSentence(delta) {
    if (!speechSupported || !speaking || !speechChunks.length) return;
    var target = clamp(speechIndex + delta, 0, speechChunks.length - 1);
    speechRun += 1;
    if (synth.paused) synth.resume();
    synth.cancel();
    setSpeechButtons(true, false);
    speechIndex=target; coreSpeechDirty=false; coreSpeechRestartPending=true;
    var pendingRun=speechRun;
    window.setTimeout(function () {
      if (pendingRun===speechRun&&speechChunks.length) {
        coreSpeechRestartPending=false;
        speakFrom(target);
        
      }
    }, 120);
  }
  // Speed or voice changed while reading: continue from the current sentence with the new setting.
  function restartSpeech() {
    if (!speechSupported || !speaking || !speechChunks.length) return;
    var from = speechIndex;
    speechRun += 1;                 // ignore callbacks from the utterances being cancelled
    synth.cancel();
    coreSpeechRestartPending=true;
    var pendingRun=speechRun;
    window.setTimeout(function () {
      if (pendingRun===speechRun&&speechChunks.length) {
        coreSpeechRestartPending=false;
        speakFrom(from);
        
      }
    }, 120);
  }
  document.addEventListener('click', function (event) {
    if (!prefs.clickread || !speechSupported || root.contains(event.target) || (event.target.closest&&event.target.closest('.dtr'))) return;
    var sel = window.getSelection ? window.getSelection() : null;
    if ((sel && !sel.isCollapsed && String(sel).trim()) || (Date.now()<releaseUntil&&validSelectionSnapshot(releaseSnapshot))) return;
    // the visitor is selecting text
    var t = event.target;
    if (!t || !t.closest || t.closest('a,button,input,select,textarea,summary,label,[role="button"],[contenteditable="true"],video,audio,iframe')) return;
    var block = t.closest('h1,h2,h3,h4,h5,h6,p,li,blockquote,td,th,figcaption,dt,dd');
    if (block) startSpeechAt(block);
  });
  if (rateInput) {
    rateInput.addEventListener('input', function () {
      setRate(rateInput.value);
    });
    rateInput.addEventListener('change', restartSpeech);
  }
  if (voiceSelect) {
    voiceSelect.addEventListener('change', function () {
      prefs.voice = voiceSelect.value;
      pageStart = '';
      savePrefs();
      restartSpeech();
    });
  }

  // Floating "Read selected text" and "Add to notes" buttons next to a text selection.
  var selNote = document.getElementById('lbab-selection-note');
  var selTimer = 0, dismissedRange = null, selectionSnapshot = null, selectionReader = null, selectionReadHandler = null, selectionNoteHandler = null;
  var translationAction=null, selTranslate=null;
  var selectionGesture=null, releaseSnapshot=null, releaseUntil=0;
  var selectionDebug=new URLSearchParams(location.search).get('dt-debug')==='selection';
  function selectionLog(reason){if(selectionDebug)console.debug('[Display Tools selection]',reason);}
  function isSelectionAction(el){
    return !!(el&&el.closest&&el.closest('#lbab-selection-read,#lbab-selection-note,#lbab-selection-translate'));
  }
  function placeSelectionActions(container){
    [selBtn,selNote,selTranslate].forEach(function(b){
      if(b){
        (container||document.body).appendChild(b);
        b.removeAttribute('inert');
      }
    });
  }
  placeSelectionActions(null);
  // Reader is a modal: its siblings are inert. Move the existing controls into it,
  // rather than trying to out-rank the modal with a larger z-index.
  function mountSelectionActions(container, readHandler, noteHandler) {
    dismissSelection(); selectionSnapshot=null; selectionGesture=null;
    selectionReader=container||null;
    selectionReadHandler=container&&readHandler;
    selectionNoteHandler=container&&noteHandler;
    placeSelectionActions(container);
  }
  function selectionData(){
    var sel=window.getSelection();if(!sel||!sel.rangeCount||sel.isCollapsed)return null;
    var r=sel.getRangeAt(0),a=r.startContainer,b=r.endContainer;
    var el=a.nodeType===1?a:a.parentElement, end=b.nodeType===1?b:b.parentElement;
    if(!el||!end||root.contains(el)||root.contains(end)||el.closest('input,textarea,[contenteditable="true"],button,.dtp-translation')||end.closest('input,textarea,[contenteditable="true"],button,.dtp-translation'))return null;
    if(selectionReader&&(!selectionReader.contains(el)||!selectionReader.contains(end)||!el.closest('.dtr-page')||!end.closest('.dtr-page')))return null;
    if(!selectionReader&&(el.closest('.dtr')||end.closest('.dtr')))return null;
    var text=cleanText(String(sel));return text?{range:r.cloneRange(),text:text,rangeText:String(r)}:null;
  }
  function dismissSelection(){
    clearTimeout(selTimer);
    releaseSnapshot=null;
    releaseUntil=0;
    var sel=window.getSelection();
    dismissedRange=sel&&sel.rangeCount&&!sel.isCollapsed?sel.getRangeAt(0).cloneRange():null;
    hideSelectionButtons();
  }
  function selectionDismissed(r){
    return dismissedRange&&r.startContainer===dismissedRange.startContainer&&r.startOffset===dismissedRange.startOffset&&r.endContainer===dismissedRange.endContainer&&r.endOffset===dismissedRange.endOffset;
  }
  function hideSelectionButtons() {
    if (selBtn) selBtn.hidden = true;
    if (selNote) selNote.hidden = true;
    if(selTranslate)selTranslate.hidden=true;
    
  }
  function validSelectionSnapshot(data){
    if(!data||!data.range.startContainer.isConnected||!data.range.endContainer.isConnected||String(data.range)!==data.rangeText)return false;
    var node=data.range.startContainer,el=node.nodeType===1?node:node.parentElement;
    if(!el||el.closest('[hidden],[aria-hidden="true"]'))return false;
    for(var ancestor=el;ancestor&&ancestor!==document.body;ancestor=ancestor.parentElement){
      var style=getComputedStyle(ancestor);
      if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse'||Number(style.opacity)===0)return false;
    }
    var r=data.range.getBoundingClientRect(),v=viewport();
    return r.width>0&&r.height>0&&r.bottom>0&&r.right>0&&r.top<v.h&&r.left<v.w;
  }
  function updateSelectionButton() {
    if (!selBtn) return;
    if(selectionGesture){return;} // Never put a button underneath a dragging pointer.
    var data=selectionData();
    // Some sliders clear a native range in their release handler. Retain only the
    // just-captured, still connected and visible range, never an old detached slide.
    if(!data&&Date.now()<releaseUntil&&validSelectionSnapshot(releaseSnapshot))data=releaseSnapshot;
    if(!data){
      if(document.activeElement===selBtn||document.activeElement===selNote||document.activeElement===selTranslate)return;
      hideSelectionButtons();
      selectionSnapshot=null;
      dismissedRange=null;
      selectionLog('no visible eligible selection');
      return;
    }
    if(!validSelectionSnapshot(data)){
      hideSelectionButtons();
      selectionLog('range detached or outside viewport');
      return;
    }
    if(selectionDismissed(data.range)){hideSelectionButtons();selectionLog('selection dismissed');return;}
    selectionSnapshot=data;
    var r=data.range.getBoundingClientRect();
    var v=viewport(),gap=8,buttons=[];
    if(speechSupported&&!equityPaused)buttons.push(selBtn);else selBtn.hidden=true;
    if(selNote)buttons.push(selNote);
    if(selTranslate&&translationAction)buttons.push(selTranslate);
    if(!buttons.length)return;
    buttons.forEach(function(b){b.hidden=false;});
    var total=buttons.reduce(function(sum,b){return sum+b.offsetWidth;},0)+gap*(buttons.length-1);
    var stacked=total>v.w-16,width=stacked?Math.max.apply(null,buttons.map(function(b){
      return b.offsetWidth;
    })):total;
    var h=stacked?buttons.reduce(function(sum,b){
      return sum+b.offsetHeight;
    },0)+gap*(buttons.length-1):Math.max(44,...buttons.map(function(b){
      return b.offsetHeight;
    }));
    var left=clamp((r.left+r.right-width)/2,8,Math.max(8,v.w-width-8));
    var top=clamp(r.bottom+10,8,Math.max(8,v.h-h-8)), obstacles=[];
    if(!selectionReader&&!panel.hidden)obstacles.push(panel.getBoundingClientRect());
    if(!selectionReader&&speechFloat&&!speechFloat.hidden)obstacles.push(speechFloat.getBoundingClientRect());
    var candidates=[[left,r.top-h-10],[left,r.bottom+10],[r.right+10,r.top],[r.left-width-10,r.top]];
    var found=candidates.find(function(p){
      var b={
        left:p[0],
        top:p[1],
        right:p[0]+width,
        bottom:p[1]+h
      };
      return b.left>=8&&b.top>=8&&b.right<=v.w-8&&b.bottom<=v.h-8&&!obstacles.some(function(o){
        return overlap(b,o);
      });
    });
    if(found){
      left=found[0];
      top=found[1];
    }else selectionLog('using clamped overlay fallback');
    // Never suppress the actions.
    buttons.forEach(function(b){
      b.style.setProperty('left',Math.round(left)+'px','important');
      b.style.setProperty('top',Math.round(top)+'px','important');
      if(stacked)top+=b.offsetHeight+gap;
      else left+=b.offsetWidth+gap;
    });
    selectionLog('actions visible');
  }
  function queueSelectionButton(){
    if(!selBtn)return;
    clearTimeout(selTimer);
    selTimer=setTimeout(updateSelectionButton,120);
  }
  if(selBtn){
    function captureRelease(e){
      if(isSelectionAction(e.target))return;
      selectionGesture=null;
      var data=selectionData();
      if(data&&validSelectionSnapshot(data)){
        releaseSnapshot=data;
        releaseUntil=Date.now()+1500;
        dismissedRange=null;
      }
      // Selection updates may be delivered after pointerup (touch handles especially).
      // Capture synchronously before a theme's bubbling release handler, then retry.
      queueSelectionButton();
    }
    document.addEventListener('selectionchange',function(){
      var d=selectionData();
      if(d&&!selectionGesture){
        releaseSnapshot=d;
        releaseUntil=Date.now()+1500;
      }queueSelectionButton();
    },true);
    ['pointerup','mouseup','touchend'].forEach(function(type){
      window.addEventListener(type,captureRelease,{
        capture:true,
        passive:true
      });
    });
    window.addEventListener('pointercancel',function(){selectionGesture=null;queueSelectionButton();},true);
    window.addEventListener('blur',function(){selectionGesture=null;});
    window.addEventListener('keyup',queueSelectionButton,true);
    document.addEventListener('scroll',queueSelectionButton,{capture:true,passive:true});
    window.addEventListener('resize',queueSelectionButton,{passive:true});
    window.addEventListener('pointerdown',function(e){
      if(!isSelectionAction(e.target)){
        dismissSelection();
        selectionSnapshot=null;
        dismissedRange=null;
        selectionGesture={
          id:e.pointerId
        };
      }
    },true);
    document.addEventListener('keydown',function(e){if(e.key==='Escape')dismissSelection();},true);
    [selBtn,selNote,selTranslate].forEach(function(b){
      if(b)b.addEventListener('pointerdown',function(e){
        e.preventDefault();
      });
    });
    function selectedAction(read){
      var data=selectionData()||selectionSnapshot;
      if(!validSelectionSnapshot(data)){
        dismissSelection();
        return;
      }dismissSelection();
      selectionSnapshot=null;
      if(read){
        if(selectionReader&&typeof selectionReadHandler==='function')selectionReadHandler(data.range);
        else {
          var map=mapForRange(data.range,false);
          map.kind='selection';
          if(map.text)beginSpeech(map,0);
        }
      }
      else {
        var result=addNoteText(data.text,!!selectionReader).status;
        if(selectionReader&&typeof selectionNoteHandler==='function')selectionNoteHandler(result);
      }
    }
    selBtn.addEventListener('click',function(){
      selectedAction(true);
    });
    if(selNote)selNote.addEventListener('click',function(){
      selectedAction(false);
    });
  }

  // My notes: sticky notes saved only in this browser (localStorage).
  var notesKey = ((config.lab?'dtp_lab_':'')+'lbab-notes-v2');
  var notesList = document.getElementById('lbab-notes-list');
  var notesEmpty = document.getElementById('lbab-notes-empty');
  var notesStatus = document.getElementById('lbab-notes-status');
  var notesCount = document.getElementById('lbab-notes-count');
  var toastEl = document.getElementById('lbab-toast');
  var noteColours = ['yellow', 'green', 'blue', 'pink'];
  var NOTE_MAX = 200, NOTE_TEXT_MAX = 5000;
  // NOTE_MAX only stops new notes from being added. Reading, merging and saving never drop a note.
  var notes = [], lastSel = '', clearArmed = false, clearTimer = 0, noteSaveTimer = 0, toastTimer = 0;

  function say(key, fallback) { return i18n[key] || fallback; }
  var notesStatusTimer = 0, notesSaveError = false;
  // Success messages clear after six seconds. An error stays until a later save works.
  function setNotesStatus(text, sticky) {
    if (!notesStatus) return;
    window.clearTimeout(notesStatusTimer);
    if (notesSaveError && !sticky) return; // keep the save warning on screen
    notesStatus.textContent = text || '';
    notesStatus.classList.toggle('lbab-status-error', !!sticky);
    if (text && !sticky) notesStatusTimer = window.setTimeout(function () {
      notesStatus.textContent = '';
      
    }, 6000);
  }
  function showToast(text) {
    if (!toastEl) return;
    toastEl.textContent = text; toastEl.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toastEl.hidden = true; }, 2600);
  }
  // One confirmation shared by page, Reader and translation; no new note store.
  function showSavedNote(host, onOpen) {
    host = host && host.isConnected ? host : root;
    var old=host.querySelector(':scope > .dt-note-saved');if(old)old.remove();
    var notice=document.createElement('div');notice.className='dt-note-saved';
    var msg=document.createElement('span');
    msg.setAttribute('role','status');
    msg.textContent=say('noteSavedOpen','Saved to My notes');
    var open=document.createElement('button');
    open.type='button';
    open.textContent=say('noteOpenNow','Open');
    open.setAttribute('aria-label',say('noteOpenMyNotes','Open My notes'));
    var timer=0,remaining=6000,started=0,hover=false,focused=false;
    function pause(){
      if(timer){
        clearTimeout(timer);
        timer=0;
        remaining=Math.max(0,remaining-(Date.now()-started));
      }
    }
    function resume(){
      if(hover||focused||!notice.isConnected||timer)return;
      started=Date.now();
      timer=setTimeout(function(){
        notice.remove();
      },remaining);
    }
    notice.addEventListener('mouseenter',function(){
      hover=true;
      pause();
    });
    notice.addEventListener('mouseleave',function(){
      hover=false;
      resume();
    });
    notice.addEventListener('focusin',function(){
      focused=true;
      pause();
    });
    notice.addEventListener('focusout',function(e){
      if(!notice.contains(e.relatedTarget)){
        focused=false;
        resume();
      }
    });
    open.addEventListener('click',function(){
      pause();
      notice.remove();
      if(typeof onOpen==='function')onOpen();
      else openMyNotes();
    });
    notice.append(msg,open);host.append(notice);resume();
  }
  function notesLabel(){return say('noteTitle','My notes')+' ('+notes.length+')';}
  function openMyNotes(){
    if(equityPaused){
      equityNotice(w('wsPaused','Display changes are paused. Resume to open My notes.'));
      return false;
    }openPanel(true);
    if(currentRoute()!=='section:notes')routeTo('section:notes');
    else renderRoute(true);
    return true;
  }
  function syncNotesNavigation(){
    var n=notes.length;
    root.querySelectorAll('[data-dt-notes-shortcut]').forEach(function(b){
      var badge=b.querySelector('.dt-notes-badge');
      if(badge)badge.textContent=String(n);
      else {
        var label=b.querySelector('.dt-notes-mobile-label');
        if(label)label.textContent=notesLabel();
        else b.textContent=notesLabel();
      }b.setAttribute('aria-label',say('noteTitle','My notes')+', '+n+' '+(n===1?'note':'notes'));
      if(b.id==='lbab-ws-notes'){
        b.hidden=false;
        if(badge)badge.hidden=!n;
      }b.disabled=equityPaused;
    });
  }
  function feedback(text) { setNotesStatus(text); if (panel.hidden && !notesSaveError) showToast(text); }
  function newNoteId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  // Source links keep only the parameters that identify a page (plain permalinks such as ?p=12). Tracking codes, search terms and tokens are dropped.
  var KEEP_PARAMS = ['p', 'page_id', 'attachment_id', 'cat', 'tag', 'paged', 'lang', 'post_type', 'name', 'pagename'];
  function cleanUrl(u) {
    try {
      var a = new URL(u, window.location.href), keep = new URLSearchParams();
      a.searchParams.forEach(function (v, k) { if (KEEP_PARAMS.indexOf(k) !== -1) keep.append(k, v); });
      var q = keep.toString();
      return a.origin + a.pathname + (q ? '?' + q : '');
    } catch (err) { return String(u).split(/[?#]/)[0]; }
  }
  function pageUrl() { return config.lab ? '' : cleanUrl(window.location.href); }

  // Saving: check that the browser accepted the write, and merge changes made in another tab instead of overwriting them.
  var noteBase = {};
  function syncBase(list) {
    noteBase = {};
    list.forEach(function (n) {
      noteBase[n.id] = JSON.stringify(n);
      
    });
    
  }
  function translationFields(n){
    var out={};
    if(n&&typeof n.translation==='string'&&n.translation.trim()&&/^[a-z]{2,3}(?:-[a-z0-9]{2,8}){0,3}$/i.test(n.sourceLang||'')&&/^[a-z]{2,3}(?:-[a-z0-9]{2,8}){0,3}$/i.test(n.targetLang||'')){
      out.translation=n.translation.trim().slice(0,5000);
      out.sourceLang=n.sourceLang;
      out.targetLang=n.targetLang;
    }return out;
  }
  function cleanStored(n) {
    if (!n || typeof n.text !== 'string') return null;
    var url = String(n.url || '').slice(0, 2000), link = String(n.link || '').slice(0, 2400);
    if (url) {
      var clean = cleanUrl(url), at = link.indexOf('#:~:text=');
      link = at !== -1 ? clean + link.slice(at) : (link ? cleanUrl(link) : '');
      url = clean;
    }
    return Object.assign({
      id: String(n.id || newNoteId()),
      text: n.text.slice(0, NOTE_TEXT_MAX),
      title: String(n.title || '').slice(0, 200),
      url: url, link: link, colour: noteColours.indexOf(n.colour) !== -1 ? n.colour : 'yellow',
      time: Number(n.time) || Date.now(),
      edited: Number(n.edited) || Number(n.time) || Date.now()
    },translationFields(n));
  }
  function readStoredNotes() {
    var stored = read(notesKey);
    if (!Array.isArray(stored)) return null;
    var out = [];
    stored.forEach(function (n) { var c = cleanStored(n); if (c) out.push(c); });
    return out;
  }
  // Three-way merge: "base" is what this page last saw in storage. It never drops a note and never discards text a person typed:
  // if the same note was edited differently in two tabs, both versions are kept. Returns true if the list on screen changed.
  var mergeNotice = '';
  function mergeNotes(remote) {
    var local = {}, out = [], seen = {}, changed = false;
    mergeNotice = '';
    notes.forEach(function (n) { local[n.id] = n; });
    remote.forEach(function (r) {
      seen[r.id] = true;
      var l = local[r.id], base = noteBase[r.id];
      if (!l) {
        // Not on this page: new in the other tab, or deleted here. If it was deleted here but edited in the other tab, keep it.
        if (base === undefined || JSON.stringify(r) !== base) { out.push(r); changed = true; }
        return;
      }
      var mine = JSON.stringify(l) !== base, theirs = JSON.stringify(r) !== base;
      if (mine && theirs && (l.text !== r.text || JSON.stringify(translationFields(l))!==JSON.stringify(translationFields(r)))) {
        // Edited in both tabs: keep this tab's version in place and the other tab's text as a separate note.
        var copy = cleanStored(r); copy.id = newNoteId(); copy.time = Date.now(); copy.edited = Date.now();
        out.push(l); out.push(copy); changed = true; mergeNotice = 'noteConflict';
        return;
      }
      if (mine) { out.push(l); return; }
      if (JSON.stringify(l) !== JSON.stringify(r)) { Object.assign(l, r); changed = true; }
      out.push(l);
    });
    notes.forEach(function (l) {
      if (seen[l.id]) return;
      if (noteBase[l.id] === undefined || JSON.stringify(l) !== noteBase[l.id]) out.push(l);
      // new here, or edited here after the other tab deleted it
      else changed = true; // deleted in the other tab
    });
    out.sort(function (a, c) { return (a.time || 0) - (c.time || 0); });
    notes = out;
    if (notes.length > NOTE_MAX && !mergeNotice) mergeNotice = 'noteOverLimit';
    return changed;
  }
  var mergeAnnounced = false;
  function announceMerge() {
    mergeAnnounced = !!mergeNotice;
    if (mergeNotice === 'noteConflict') setNotesStatus(say('noteConflict', 'The same note was edited in two tabs. Both versions were kept.'));
    else if (mergeNotice === 'noteOverLimit') setNotesStatus(say('noteOverLimit', 'Another tab added notes, so you now have more notes than the limit. Nothing was deleted. Delete some notes before adding new ones.'));
    mergeNotice = '';
  }
  // Another tab changed the notes. Never rebuild the list under someone's cursor: update the open fields in place
  // and rebuild the whole list once they leave it.
  var viewStale = false;
  function noteRows() { return notesList ? Array.prototype.slice.call(notesList.children) : []; }
  function refreshNotesView() {
    if (!notesList) return;
    var active = document.activeElement;
    if (!(active && notesList.contains(active))) { viewStale = false; renderNotes(); return; }
    viewStale = true;
    noteRows().forEach(function (row) {
      var id = row.getAttribute('data-note'), area = row.querySelector('textarea'), n = null;
      notes.forEach(function (x) { if (x.id === id) n = x; });
      if (!n || !area || area.value === n.text) return;
      // The text on screen is always what this tab's note holds, unless the other tab changed it: then show the newer text.
      area.value = n.text;
      try {
        area.setSelectionRange(n.text.length, n.text.length);
        
      } catch (err) {
        /* Not every field type supports a selection. */
      }
      autosize(area);
    });
    if (notesCount) notesCount.textContent = notes.length ? '(' + notes.length + ')' : '';
  }
  if (notesList) notesList.addEventListener('focusout', function () {
    window.setTimeout(function () {
      if (viewStale && !(document.activeElement && notesList.contains(document.activeElement))) {
        viewStale = false;
        renderNotes();
        
      }
    }, 0);
  });
  // A note still on screen may have been deleted in another tab. Typing in it brings it back instead of losing the text.
  function adopt(n) { if (notes.indexOf(n) === -1) notes.push(n); }
  function showSaveError() {
    notesSaveError = true;
    var msg = say('noteSaveFailed', 'Your notes could not be saved in this browser. Copy or export them now, or they may be lost when you leave this page.');
    setNotesStatus(msg, true);
    if (panel.hidden) showToast(msg);
  }
  // Add-ons (the Study notes panel of Display Tools Pro) can ask to be told whenever the list of notes changes, here or in another tab.
  var noteListeners = [];
  function notifyNotes() {
    syncNotesNavigation();
    noteListeners.slice().forEach(function (fn) {
      try {
        fn();
        
      } catch (err) {
        /* an add-on's mistake must not stop the notes */
      }
    });
    
  }
  function saveNotes() {
    window.clearTimeout(noteSaveTimer); noteSaveTimer = 0;
    var remote = readStoredNotes();
    if (remote && mergeNotes(remote)) refreshNotesView();
    announceMerge();
    if (write(notesKey, notes)) {
      syncBase(notes);
      if (notesSaveError) { notesSaveError = false; setNotesStatus(''); }
    } else showSaveError();
    notifyNotes();
    return !notesSaveError;
  }
  function queueSaveNotes() {
    window.clearTimeout(noteSaveTimer);
    noteSaveTimer = window.setTimeout(saveNotes, 300);
    
  }
  function flushNotes() { if (noteSaveTimer) saveNotes(); }
  window.addEventListener('pagehide', flushNotes);
  window.addEventListener('beforeunload', flushNotes);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') flushNotes();
    
  });
  window.addEventListener('storage', function (event) {
    if (event.key !== notesKey) return;
    var remote = readStoredNotes();
    if (!remote) return;
    var changed = mergeNotes(remote);
    syncBase(remote);
    if (changed) { refreshNotesView(); notifyNotes(); }
    announceMerge();
    if (JSON.stringify(notes) !== JSON.stringify(remote)) queueSaveNotes();
  });
  function cleanText(text) {
    return String(text).replace(/\r/g, '').replace(/[ \t ]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, NOTE_TEXT_MAX);
  }
  function makeNote(text, withSource) {
    return { id: newNoteId(), text: text, title: withSource ? (document.title || '').slice(0, 200) : '',
      url: withSource ? pageUrl().slice(0, 2000) : '',
      link: '',
      colour: 'yellow',
      time: Date.now(),
      edited: Date.now()
    };
  }
  // A "text fragment" link lets supporting browsers scroll to and mark the passage again.
  function textLink(url, text) {
    if (text.indexOf('\n') !== -1 || text.length < 3) return '';
    function enc(s) { return encodeURIComponent(s).replace(/-/g, '%2D'); }
    var frag;
    if (text.length <= 90) frag = enc(text);
    else {
      // Cut at whole words: the browser matches the start and end of the passage on word boundaries.
      var head = text.slice(0, 50).replace(/\s+\S*$/, ''), tail = text.slice(-50).replace(/^\S*\s+/, '');
      if (!head || !tail) return '';
      frag = enc(head) + ',' + enc(tail);
    }
    return url + '#:~:text=' + frag;
  }
  function loadNotes() {
    var stored = readStoredNotes();
    if (stored) { notes = stored; syncBase(notes); return; }
    // Move the single notes box from version 0.6.0 into one sticky note.
    var old = read(((config.lab?'dtp_lab_':'')+'lbab-notes-v1'));
    if (typeof old === 'string') {
      if (old.trim()) {
        notes.push(makeNote(old.slice(0, NOTE_TEXT_MAX), false));
        // Remove the old note only after the new storage really holds it. If saving fails, the old note stays where it is.
        var check = saveNotes() ? readStoredNotes() : null;
        if (!check || !check.some(function (n) { return n.id === notes[notes.length - 1].id; })) return;
      }
      forget(((config.lab?'dtp_lab_':'')+'lbab-notes-v1'));
    }
  }
  function autosize(area) {
    if (!area.scrollHeight) return;      // not visible yet (section closed)
    area.style.height = 'auto';
    area.style.height = Math.min(area.scrollHeight + 2, 280) + 'px';
  }
  function autosizeAll() {
    if (notesList) Array.prototype.forEach.call(notesList.querySelectorAll('textarea'), autosize);
    
  }
  function renderNotes(focusId) {
    syncNotesNavigation();
    if (!notesList) return;
    notesList.textContent = '';
    notes.forEach(function (n, index) {
      var li = document.createElement('li');
      li.className = 'lbab-note lbab-note-' + n.colour;
      li.setAttribute('data-note', n.id);
      var area = document.createElement('textarea');
      area.className = 'lbab-note-text';
      area.rows = 3; area.maxLength = NOTE_TEXT_MAX; area.spellcheck = true; area.value = n.text;
      area.setAttribute('aria-label', say('noteLabel', 'Note {n}').replace('{n}', String(index + 1)));
      area.addEventListener('input', function () {
        adopt(n);
        n.text = area.value;
        n.edited = Date.now();
        autosize(area);
        queueSaveNotes();
        
      });
      li.appendChild(area);
      if(n.translation){
        area.lang=n.sourceLang;
        area.dir='auto';
        var translated=document.createElement('p');
        translated.className='lbab-note-translation';
        translated.lang=n.targetLang;
        translated.dir='auto';
        translated.textContent=n.translation;
        li.appendChild(translated);
        var pair=document.createElement('small');
        pair.textContent=n.sourceLang+' → '+n.targetLang;
        li.appendChild(pair);
      }
      var bar = document.createElement('div');
      bar.className = 'lbab-note-bar';
      var pick = document.createElement('input');
      pick.type = 'checkbox'; pick.className = 'lbab-note-select'; pick.checked = noteSelected.has(n.id);
      pick.setAttribute('aria-label', say('noteSelect', 'Select note {n}').replace('{n}', String(index + 1)));
      pick.addEventListener('change', function () {
        if (pick.checked) noteSelected.add(n.id);
        else noteSelected.delete(n.id);
        syncNoteSelection();
        
      });
      bar.appendChild(pick);
      var src = document.createElement(n.url ? 'a' : 'span');
      src.className = 'lbab-note-source';
      if (n.url) {
        src.href = n.link || n.url;
        src.title = say('noteOpen', 'Go to source');
        src.textContent = n.title || n.url;
      } else {
        src.textContent = '';
      }
      bar.appendChild(src);
      var colourBtn = document.createElement('button');
      colourBtn.type = 'button'; colourBtn.className = 'lbab-note-btn lbab-note-colour';
      colourBtn.setAttribute('aria-label', say('noteColour', 'Change colour'));
      colourBtn.title = say('noteColour', 'Change colour');
      colourBtn.addEventListener('click', function () {
        adopt(n);
        n.colour = noteColours[(noteColours.indexOf(n.colour) + 1) % noteColours.length];
        n.edited = Date.now();
        li.className = 'lbab-note lbab-note-' + n.colour;
        saveNotes();
      });
      var exportBtn = document.createElement('button');
      exportBtn.type = 'button'; exportBtn.className = 'lbab-note-btn lbab-note-export';
      exportBtn.setAttribute('aria-label', say('noteExportOne', 'Export note {n}').replace('{n}', String(index + 1)));
      exportBtn.title = say('noteExport', 'Export');
      exportBtn.setAttribute('aria-haspopup', 'menu'); exportBtn.setAttribute('aria-expanded', 'false');
      exportBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      exportBtn.addEventListener('click', function () {
        openExportMenu(exportBtn, li, function () {
          return notes.filter(function (x) {
            return x.id === n.id;
            
          });
          
        }, 'one');
        
      });
      bar.appendChild(exportBtn);
      bar.appendChild(colourBtn);
      var delBtn = document.createElement('button');
      delBtn.type = 'button'; delBtn.className = 'lbab-note-btn lbab-note-delete';
      delBtn.setAttribute('aria-label', say('noteDelete', 'Delete note'));
      delBtn.title = say('noteDelete', 'Delete note');
      delBtn.textContent = '×';
      delBtn.addEventListener('click', function () {
        noteSelected.delete(n.id);
        notes = notes.filter(function (x) { return x.id !== n.id; });
        saveNotes(); renderNotes(); setNotesStatus(say('noteDeleted', 'Note deleted.'));
      });
      bar.appendChild(delBtn);
      li.appendChild(bar);
      notesList.appendChild(li);
      if (focusId === n.id) {
        window.requestAnimationFrame(function () {
          autosize(area);
          if (!panel.hidden && li.scrollIntoView) li.scrollIntoView({ block: 'nearest' });
        });
      }
    });
    if (notesEmpty) notesEmpty.hidden = notes.length > 0;
    if (notesCount) notesCount.textContent = notes.length ? '(' + notes.length + ')' : '';
    syncNoteSelection();
    autosizeAll();
  }
  // 0.9.48 RC3: selecting notes is a view state only (not stored); Select all, Clear selection, Copy selected, Export selected.
  var noteSelected = new Set(), noteSelectionBar = null, noteSelCount = null, noteSelButtons = [], exportMenu = null;
  function selectedNotes() { return notes.filter(function (n) { return noteSelected.has(n.id); }); }
  function buildNoteSelectionBar() {
    if (noteSelectionBar || !notesList) return;
    noteSelectionBar = document.createElement('div'); noteSelectionBar.className = 'lbab-notes-selection';
    noteSelectionBar.setAttribute('role', 'group');
    noteSelectionBar.setAttribute('aria-label', say('noteSelection', 'Selected notes'));
    noteSelCount = document.createElement('span');
    noteSelCount.className = 'lbab-notes-selcount';
    noteSelCount.setAttribute('aria-live', 'polite');
    function mk(label, fn, needsSelection) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'lbab-control lbab-notes-selbtn';
      b.textContent = label;
      b.addEventListener('click', fn);
      if (needsSelection) noteSelButtons.push(b);
      return b;
      
    }
    var all = mk(say('noteSelectAll', 'Select all'), function () {
      notes.forEach(function (n) {
        noteSelected.add(n.id);
        
      });
      syncNoteSelection();
      
    }, false);
    var none = mk(say('noteClearSelection', 'Clear selection'), function () {
      noteSelected.clear();
      syncNoteSelection();
      
    }, true);
    var copy = mk(say('noteCopySelected', 'Copy selected'), function () {
      copyNotes(selectedNotes());
      
    }, true);
    var exp = mk(say('noteExportSelected', 'Export selected'), function () {
      openExportMenu(exp, noteSelectionBar, selectedNotes, 'selected');
      
    }, true);
    exp.setAttribute('aria-haspopup', 'menu'); exp.setAttribute('aria-expanded', 'false');
    noteSelectionBar.append(noteSelCount, all, none, copy, exp);
    (notesEmpty || notesList).after(noteSelectionBar);
  }
  function syncNoteSelection() {
    buildNoteSelectionBar();
    if (!noteSelectionBar) return;
    noteSelected.forEach(function (id) {
      if (!notes.some(function (n) {
        return n.id === id;
        
      })) noteSelected.delete(id);
      
    });
    var k = noteSelected.size;
    noteSelectionBar.hidden = !notes.length;
    noteSelCount.textContent = say('noteSelectedCount', '{n} selected').replace('{n}', String(k));
    noteSelButtons.forEach(function (b) { b.disabled = !k; });
    if (notesList) notesList.querySelectorAll('.lbab-note-select').forEach(function (c) {
      var row = c.closest('[data-note]');
      c.checked = !!row && noteSelected.has(row.getAttribute('data-note'));
      
    });
    if (!k && exportMenu && exportMenu._scope === 'selected') closeExportMenu(false);
  }
  function noteFormats() {
    var f = [['copy', say('noteCopy', 'Copy')], ['txt', say('noteTxt', 'Notepad (.txt)')]];
    if (exportBuilders.docx) f.push(['docx', say('noteDocx', 'Word (.docx)')]);
    if (exportBuilders.xlsx) f.push(['xlsx', say('noteXlsx', 'Excel (.xlsx)')]);
    return f;
  }
  function closeExportMenu(restore) {
    if (!exportMenu) return;
    var m = exportMenu; exportMenu = null;
    if (m._anchor) m._anchor.setAttribute('aria-expanded', 'false');
    var back = restore && m._anchor && m._anchor.isConnected ? m._anchor : null;
    document.removeEventListener('pointerdown', m._outside, true);
    m.remove();
    if (back) back.focus({ preventScroll: true });
  }
  function openExportMenu(anchor, host, getList, scope) {
    var reopen = exportMenu && exportMenu._anchor === anchor;
    closeExportMenu(false);
    if (reopen) return;
    var menu = document.createElement('div');
    menu.className = 'lbab-export-menu';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', anchor.getAttribute('aria-label') || anchor.textContent);
    menu._anchor = anchor; menu._scope = scope;
    var items = noteFormats().map(function (f) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      b.tabIndex = -1;
      b.textContent = f[1];
      b.dataset.format = f[0];
      b.addEventListener('click', function () {
        var list = getList();
        closeExportMenu(true);
        if (f[0] === 'copy') copyNotes(list);
        else exportNotes(f[0], list, scope);
        
      });
      menu.appendChild(b); return b;
    });
    menu.addEventListener('keydown', function (e) {
      var i = items.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeExportMenu(true); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus();
        
      }
      else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        items[e.key === 'Home' ? 0 : items.length - 1].focus();
        
      }
      else if (e.key === 'Tab') closeExportMenu(false);
    });
    menu._outside = function (e) {
      if (!menu.contains(e.target) && e.target !== anchor && !anchor.contains(e.target)) closeExportMenu(false);
      
    };
    document.addEventListener('pointerdown', menu._outside, true);
    host.appendChild(menu); exportMenu = menu;
    anchor.setAttribute('aria-expanded', 'true');
    items[0].focus({ preventScroll: true });
    if (menu.scrollIntoView) menu.scrollIntoView({ block: 'nearest' });
  }
  function currentSelectionText() {
    var sel = window.getSelection ? window.getSelection() : null;
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return '';
    var node = sel.anchorNode, el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el || root.contains(el) || el.closest('input,textarea,[contenteditable="true"]')) return '';
    return cleanText(String(sel));
  }
  // Remember the last text selected on the page, because clicking inside the panel can clear the selection.
  document.addEventListener('selectionchange', function () {
    var text = currentSelectionText();
    if (text) lastSel = text;
  });
  // Adds one note made from text of this page. Returns 'added', 'dup', 'full', 'failed' (the browser could not store it) or 'none'.
  // quiet = the caller shows the messages itself (the reading view of Display Tools Pro).
  function addNoteText(text, quiet, colour, bilingual) {
    if (!text) {
      if (!quiet) feedback(say('noteNoSel', 'Select some text on the page first.'));
      return {
        status: 'none'
      };
      
    }
    var url = pageUrl();
    if (notes.some(function (n) {
      return n.text === text && n.url === url && JSON.stringify(translationFields(n))===JSON.stringify(translationFields(bilingual));
      
    })) {
      lastSel = '';
      if (!quiet) feedback(say('noteDup', 'Already in your notes.'));
      return {
        status: 'dup'
      };
      
    }
    if (notes.length >= NOTE_MAX) {
      if (!quiet) feedback(say('noteFull', 'Notes are full. Delete some notes first.'));
      return {
        status: 'full'
      };
      
    }
    var note = Object.assign(makeNote(text, true),translationFields(bilingual));
    note.link = textLink(url, text);
    if (noteColours.indexOf(colour) !== -1) note.colour = colour;
    notes.push(note); lastSel = '';
    mergeAnnounced = false;
    var stored = saveNotes(); renderNotes(note.id);
    // When the browser could not keep the note, saveNotes() has already said so. "Added" would be untrue.
    if (!stored) return { status: 'failed', id: note.id };
    if (!quiet) {
      if (!mergeAnnounced) setNotesStatus(say('noteAdded', 'Added to your notes.'));
      showSavedNote(); // keep any merge warning in the notes status
    }
    return { status: 'added', id: note.id };
  }
  function addSelectionToNotes() { return addNoteText(currentSelectionText() || lastSel, false).status; }
  function addBlankNote() {
    if (notes.length >= NOTE_MAX) {
      setNotesStatus(say('noteFull', 'Notes are full. Delete some notes first.'));
      return;
      
    }
    var note = makeNote('', false);
    notes.push(note); saveNotes(); renderNotes(note.id);
    var area = notesList && notesList.querySelector('[data-note="' + note.id + '"] textarea');
    if (area) area.focus();
  }

  // Exports: plain text (Notepad) is built in. Word and Excel come from Display Tools Pro. Files are built in the browser; nothing is uploaded.
  // Extension point for the separate Display Tools Pro add-on. Pro scripts load after this one and call
  // window.DisplayTools.registerExport('docx', { extension: 'docx', build: function (data) { return Blob; } }).
  var exportBuilders = Object.create(null), noteMetadataProvider = null;
  window.DisplayTools = window.DisplayTools || {};
  window.DisplayTools.registerNoteMetadata = function(fn){
    if(typeof fn==='function')noteMetadataProvider=fn;
    
  };
  function exportNoteMeta(n){
    try {
      var m=noteMetadataProvider&&noteMetadataProvider(n.id);
      return m&&typeof m==='object'?{
        folder:typeof m.folder==='string'?m.folder:'',
        tags:Array.isArray(m.tags)?m.tags.filter(function(x){
          return typeof x==='string';
        }):[]
      }:{};
      
    }catch(e){
      return {};
    }
  }
  window.DisplayTools = window.DisplayTools || {};
  window.DisplayTools.registerExport = function (kind, definition) {
    if ((kind !== 'docx' && kind !== 'xlsx') || !definition || typeof definition.build !== 'function') return;
    exportBuilders[kind] = definition;
    // The separate installed provider supplies the actual export implementation.
    // Keep the existing quick-access button as well as the all/selected/single-note export menus.
    var textButton = panel.querySelector('[data-lbab-action="note-txt"]');
    if (textButton && !panel.querySelector('[data-lbab-action="note-' + kind + '"]')) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'lbab-control';
      button.setAttribute('data-lbab-action', 'note-' + kind);
      button.textContent = kind === 'docx' ? say('noteDocx', 'Word (.docx)') : say('noteXlsx', 'Excel (.xlsx)');
      textButton.parentNode.appendChild(button);
    }
  };
  // Extension point for the Reading Studio of Display Tools Pro (a separate add-on).
  // Pro registers the reading view with window.DisplayTools.registerReader({ open: function (options) {} }).
  // window.DisplayTools.core hands that view the same reading rules this plugin uses, so it cannot bypass them:
  // text is read with the same voice choice (including "only voices on this device") ; this plugin itself sends nothing (online browser voices may process spoken text unless local voices only is on).
  var readerDef = null;
  window.DisplayTools.registerTranslation = function (fn) {
    if(typeof fn !== 'function' || !selBtn)return;
    translationAction=fn;
    if(!selTranslate){
      selTranslate=document.createElement('button');
      selTranslate.type='button';
      selTranslate.id='lbab-selection-translate';
      selTranslate.textContent='Translate';
      selTranslate.hidden=true;
      selTranslate.setAttribute('aria-label','Translate selected text');
      selTranslate.addEventListener('pointerdown',function(e){e.preventDefault();});
      selTranslate.addEventListener('click',function(){
        var data=selectionData()||selectionSnapshot;
        if(!validSelectionSnapshot(data)){
          dismissSelection();
          return;
        }dismissSelection();
        selectionSnapshot=null;
        translationAction(data.text,data.range,selectionReader);
      });
    }
    placeSelectionActions(selectionReader);
  };
  window.DisplayTools.registerReader = function (definition) {
    if (definition && typeof definition.open === 'function') readerDef = definition;
  };
  window.DisplayTools.core = {
    speechSupported: speechSupported,
    pageLang: pageLang,
    mainArea: function () { return mainArea(); },
    say: say,
    speakText: function (text, lang) {
      if (!speechSupported || typeof text !== 'string' || !text.trim()) return false;
      if (config.localOnly === true) prefs.localvoice = true;
      return beginSpeech({
        text:text.trim().slice(0,4000),
        parts:[],
        kind:'',
        dictionary:true,
        lang:typeof lang==='string' && /^[a-z]{2,3}(?:-[a-z0-9]{2,8}){0,3}$/i.test(lang)?lang:pageLang()
      },0,false);
    },
    // Read the text inside one element of the reading view, showing the reading position as it goes.
    speakElement: function (el) {
      if (!speechSupported || !el || !el.nodeType) return false;
      var map = collectMap(el, false);
      if (!map.text) return false;
      map.kind = '';
      return beginSpeech(map, 0, true);
    },
    // Read from a position inside the reading view to the end of a range (for example, from the sentence in focus).
    speakRange: function (range) {
      if (!speechSupported || !range) return false;
      var map = mapForRange(range, false);
      if (!map.text) return false;
      map.kind = '';
      return beginSpeech(map, 0, true);
    },
    stopSpeech: function () { if (speechSupported) stopSpeech(''); },
    isSpeaking: function () { return !!speaking; },
    pauseSpeech: function () {
      if (!speechSupported || !speaking || coreSpeechState === 'paused') return false;
      // Invalidate a pending restart before pausing; resume will requeue it if needed.
      if (coreSpeechRestartPending) {
        speechRun += 1;
        coreSpeechRestartPending = false;
        coreSpeechDirty = true;
        
      }
      synth.pause(); setSpeechButtons(true, true); setSpeechStatus(i18n.paused || 'Paused.'); return true;
    },
    resumeSpeech: function () {
      if (!speechSupported || !speaking || coreSpeechState !== 'paused') return false;
      if (coreSpeechDirty) { coreSpeechDirty = false; synth.resume(); restartSpeech(); }
      else synth.resume();
      setSpeechButtons(true, false); setSpeechStatus(i18n.reading || 'Reading aloud…'); return true;
    },
    isPaused: function () { return !!(speaking && coreSpeechState === 'paused'); },
    nextSentence: function () {
      if (!speaking || !speechChunks.length) return false;
      stepSentence(1);
      return true;
      
    },
    prevSentence: function () {
      if (!speaking || !speechChunks.length) return false;
      stepSentence(-1);
      return true;
      
    },
    getRate: function () { return prefs.rate; },
    setRate: function (n) {
      if (!speechSupported || equityPaused || typeof n !== 'number' || !isFinite(n)) return false;
      n = clamp(Math.round(n * 100) / 100, 0.6, 1.6);
      if (prefs.rate === n) return true;
      prefs.rate = n; pageStart = ''; syncRateUi(); savePrefs(); if (dockReady) equitySync();
      if (speaking) { if (coreSpeechState === 'paused') coreSpeechDirty = true; else restartSpeech(); }
      return true;
    },
    getVoices: function () {
      if (!speechSupported) return [];
      var voices = (synth.getVoices ? Array.from(synth.getVoices()) : []).filter(function (v) {
        return !(prefs.localvoice || config.localOnly === true) || v.localService === true;
      });
      var short=String(pageLang()).slice(0,2).toLowerCase(), matching=voices.filter(function(v){
        return v.lang&&v.lang.slice(0,2).toLowerCase()===short;
      });
      return (matching.length?matching:voices).sort(function(a,b){
        return Number(b.localService) - Number(a.localService);
        
      }).map(function(v){
        return {
          id: v.voiceURI || v.name,
          name:v.name,
          lang:v.lang,
          localService: v.localService === true
        };
      });
    },
    getVoicesForLanguage: function(lang,allowOnline) {
      if(!speechSupported)return [];
      var v=translationVoice(lang,allowOnline===true);
      return v?[{
        id:v.voiceURI||v.name,
        name:v.name,
        lang:v.lang,
        localService:v.localService===true
      }]:[];
      
    },
    speakTranslation: function(text,lang,allowOnline){
      if(!speechSupported||typeof text!=='string'||!text.trim()||!translationVoice(lang,allowOnline===true)||equityPaused)return false;
      speechDoneHook=null;
      stopSpeech('');
      return beginSpeech({
        text:text.trim().slice(0,5000),
        parts:[],
        kind:'',
        dictionary:true,
        lang:lang,
        strictVoice:true,
        translationOnline:allowOnline===true
      },0,false);
    },
    stopOnlineTranslation: function(){
      if(speaking&&speechMap&&speechMap.strictVoice&&speechMap.translationOnlineActive){
        stopSpeech();
        return true;
      }return false;
    },
    translationVoicePolicy: function(){
      var voice=speechSupported?pickVoice(pageLang()):null;
      return {
        localOnly:!!(prefs.localvoice||config.localOnly===true),
        onlineSelected:!!(prefs.voice&&voice&&(voice.voiceURI||voice.name)===prefs.voice&&voice.localService===false)
      };
    },
    getVoice: function () { return prefs.voice; },
    setVoice: function (id) {
      if (!speechSupported || equityPaused || typeof id !== 'string' || (id && !window.DisplayTools.core.getVoices().some(function(v){
        return v.id === id;
      }))) return false;
      if (prefs.voice === id) return true;
      prefs.voice = id; pageStart = ''; fillVoices(); savePrefs(); if (dockReady) equitySync();
      if (speaking) { if (coreSpeechState === 'paused') coreSpeechDirty = true; else restartSpeech(); }
      return true;
    },
    // fn(state, detail); states: playing, paused, stopped, finished. Detail carries the current sentence range.
    // Return an unsubscribe function so a closed reading view retains no DOM references.
    onSpeechState: function (fn) {
      if (typeof fn !== 'function') return function () {};
      coreSpeechListeners.push(fn);
      try { fn(coreSpeechState, null); } catch(e) { /* isolate add-ons */ }
      return function () { coreSpeechListeners = coreSpeechListeners.filter(function(f){return f!==fn;}); };
    },
    // The last message about reading (for example why no voice was used), to show in the reading view.
    speechStatus: function () { return speechStatus ? speechStatus.textContent : ''; },
    onSpeechDone: function (fn) { speechDoneHook = typeof fn === 'function' ? fn : null; },
    // The notes of this plugin, for the Study notes panel of Display Tools Pro. The notes stay where they are (this browser,
    // the same storage and the same limits); nothing is copied anywhere else. Pro keeps its own folders and tags next to them.
    notes: {
      max: NOTE_MAX,
      open: openMyNotes,
      showSaved: showSavedNote,
      list: function () { return notes.map(function (n) { return Object.assign({}, n); }); },
      add: function (options) {
        options = options || {};
        return addNoteText(cleanText(options.text || ''), true, options.colour, options);
        
      },
      update: function (id, patch) {
        var n = null; notes.forEach(function (x) { if (x.id === id) n = x; });
        if (!n || !patch) return false;
        if (typeof patch.text === 'string') n.text = cleanText(patch.text);
        if (noteColours.indexOf(patch.colour) !== -1) n.colour = patch.colour;
        n.edited = Date.now();
        var ok = saveNotes(); refreshNotesView();
        return ok;
      },
      remove: function (id) {
        var before = notes.length;
        notes = notes.filter(function (x) { return x.id !== id; });
        if (notes.length === before) return false;
        var ok = saveNotes(); refreshNotesView();
        return ok;
      },
      onChange: function (fn) {
        if (typeof fn !== 'function') return function () {};
        noteListeners.push(fn);
        return function () { noteListeners = noteListeners.filter(function (f) { return f !== fn; }); };
      }
    },
    // Save the selected text to My notes. Returns 'added', 'none' (nothing selected), 'dup' (already there), 'full' or 'failed' (the browser could not store it).
    mountSelectionActions: mountSelectionActions,
    addSelectionToNotes: function () { return addSelectionToNotes(); }
  };
  function openReader(preset,variant) {
    if (!readerDef) {
      feedback(say('readerFailed', 'The reading view could not load. Reload the page and try again.'));
      return;
      
    }
    closePanel(false);
    readerDef.open({ returnFocus: trigger, preset: preset, variant: variant });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dateString(ms, withTime) {
    var d = new Date(ms);
    var s = d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
    return withTime ? s + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) : s;
  }
  function notesAsText(eol, list) {
    var out = [say('noteTitle', 'My notes') + ' - ' + dateString(Date.now(), true), ''];
    (list || notes).forEach(function (n, i) {
      out.push((i + 1) + ') ' + n.text.replace(/\n/g, eol === '\r\n' ? '\r\n   ' : '\n   '));
      var src = (n.title || '') + (n.url ? (n.title ? ' - ' : '') + n.url : '');
      if (src) out.push('   ' + say('noteSource', 'Source') + ': ' + src);
      out.push('   ' + say('noteDate', 'Date') + ': ' + dateString(n.time, true));
      var meta=exportNoteMeta(n);
      if(meta.folder)out.push('   '+say('noteFolder','Folder')+': '+meta.folder);
      if(meta.tags&&meta.tags.length)out.push('   '+say('noteTags','Tags')+': '+meta.tags.join(', '));
      out.push('');
    });
    return out.join(eol);
  }
  function saveBlob(blob, name) {
    var url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = name; link.style.display = 'none';
    document.body.appendChild(link); link.click(); document.body.removeChild(link);
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    setNotesStatus(say('noteSaved', 'Saved {name}.').replace('{name}', name));
  }
  // 0.9.48 RC3: one export path for all notes, the selected notes or a single note. It only reads notes; it never changes them.
  function exportNotes(kind, list, scope) {
    var builder = exportBuilders[kind];
    list = list || notes;
    // Non-text formats exist only if a separate provider has registered a builder.
    if (kind !== 'txt' && !builder) return;
    if (!list.length) {
      setNotesStatus(list === notes ? say('noteEmpty', 'Your notes are empty.') : say('noteNoneSelected', 'Select at least one note first.'));
      return;
      
    }
    var stamp = dateString(Date.now(), false), base = scope === 'one' ? 'note-' : scope === 'selected' ? 'notes-selected-' : 'notes-';
    try {
      if (kind === 'txt') saveBlob(new Blob(['\ufeff' + notesAsText('\r\n', list)], {
        type: 'text/plain;charset=utf-8'
      }), base + stamp + '.txt');
      else saveBlob(builder.build({
        notes: list.map(function (n) {
          return Object.assign({
            text: n.text,
            title: n.title,
            url: n.url,
            time: n.time
          },exportNoteMeta(n));
          
        }),
        say: say, dateString: dateString
      }), base + stamp + '.' + (builder.extension || kind));
    } catch (err) {
      setNotesStatus(say('copyFailed', 'Could not copy. Select the text in the box and copy it.'));
    }
  }
  function copyNotes(list) {
    list = list || notes;
    if (!list.length) {
      setNotesStatus(list === notes ? say('noteEmpty', 'Your notes are empty.') : say('noteNoneSelected', 'Select at least one note first.'));
      return;
      
    }
    var text = notesAsText('\n', list);
    function fallback() {
      var box = document.createElement('textarea');
      box.value = text;
      box.setAttribute('readonly', '');
      box.style.cssText = 'position:fixed;left:-9999px;top:0;';
      root.appendChild(box); box.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      root.removeChild(box);
      setNotesStatus(ok ? say('copied', 'Copied.') : say('copyFailed', 'Could not copy. Select the text in the box and copy it.'));
    }
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () {
        setNotesStatus(say('copied', 'Copied.'));
        
      }, fallback);
    } else { fallback(); }
  }
  function clearNotes() {
    if (!notes.length) { setNotesStatus(say('noteEmpty', 'Your notes are empty.')); return; }
    // Two presses, so notes are not lost by accident (no pop-up dialogs).
    if (!clearArmed) {
      clearArmed = true;
      setNotesStatus(say('clearConfirm', 'Press again to clear all notes.'));
      window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(function () { clearArmed = false; setNotesStatus(''); }, 5000);
      return;
    }
    clearArmed = false; window.clearTimeout(clearTimer);
    notes = []; saveNotes(); renderNotes();
    setNotesStatus(say('cleared', 'Notes cleared.'));
  }
  loadNotes();
  renderNotes();
  panel.addEventListener('input', function(event) {
    var target = event.target;
    if (target.matches('[data-lbab-guide-opacity]')) {
      prefs.guideOpacity = clamp(Number(target.value) || 20, 5, 50);
      pageStart = ''; markEdited(); updatePreferences();
    }
  });
  panel.addEventListener('change', function(event) {
    var target = event.target;
    if (target.matches('[data-lbab-guide-colour]') && ['yellow','blue','green','neutral'].indexOf(target.value) !== -1) prefs.guideColour = target.value;
    else if (target.matches('[data-lbab-guide-text]')) prefs.guideTextOnly = target.checked;
    else return;
    pageStart = ''; markEdited(); hideGuide(); updatePreferences();
  });
  panel.addEventListener('toggle', autosizeAll, true);

  // Page navigator: headings, links and page areas.
  var navBox = document.getElementById('lbab-nav-box');
  var navList = document.getElementById('lbab-nav-list');
  var navFilter = document.getElementById('lbab-nav-filter');
  var navStatus = document.getElementById('lbab-nav-status');
  var navKind = '', navItems = [];
  function isVisible(el) {
    return el.getClientRects().length > 0 && !el.closest('[aria-hidden="true"],[hidden]');
    
  }
  function nameOf(el) {
    var t = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || '').replace(/\s+/g, ' ').trim();
    if (!t) { var img = el.querySelector('img[alt]'); if (img) t = (img.getAttribute('alt') || '').trim(); }
    return t.length > 120 ? t.slice(0, 117) + '…' : t;
  }
  function gatherNav(kind) {
    var out = [], seen = [];
    if (kind === 'headings') {
      Array.prototype.forEach.call(document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"]'), function (el) {
        if (root.contains(el) || el.closest('#wpadminbar') || !isVisible(el)) return;
        var level = parseInt(el.tagName.charAt(1), 10) || parseInt(el.getAttribute('aria-level'), 10) || 2;
        var t = nameOf(el);
        if (t) out.push({ el: el, label: t, level: clamp(level, 1, 6), tag: 'H' + clamp(level, 1, 6) });
      });
    } else if (kind === 'links') {
      Array.prototype.forEach.call(document.querySelectorAll('a[href]'), function (el) {
        if (root.contains(el) || el.closest('#wpadminbar') || !isVisible(el)) return;
        var t = nameOf(el);
        if (t) out.push({ el: el, label: t, level: 1, tag: '' });
      });
    } else if (kind === 'images') {
      Array.prototype.forEach.call(document.querySelectorAll(IMG_SELECTOR), function (el) {
        if (root.contains(el) || el.closest('#wpadminbar') || !isVisible(el)) return;
        var r = el.getBoundingClientRect();
        if (r.width < 24 || r.height < 24) return;
        var d = imageDescription(el).text;
        out.push({ el: el, label: d || say('imgNoDesc', 'No description'), level: 1, tag: '', missing: !d });
      });
    } else {
      var roles = {
        header: 'banner',
        nav: 'navigation',
        main: 'main',
        aside: 'complementary',
        footer: 'contentinfo',
        section: 'region'
      };
      Array.prototype.forEach.call(document.querySelectorAll('header,[role="banner"],nav,[role="navigation"],main,[role="main"],aside,[role="complementary"],footer,[role="contentinfo"],[role="search"],section[aria-label],section[aria-labelledby],[role="region"][aria-label]'), function (el) {
        if (root.contains(el) || el.closest('#wpadminbar') || seen.indexOf(el) !== -1 || !isVisible(el)) return;
        seen.push(el);
        var role = el.getAttribute('role') || roles[el.tagName.toLowerCase()] || 'region';
        var label = i18n[role] || role;
        var extra = el.getAttribute('aria-label');
        if (!extra && el.getAttribute('aria-labelledby')) {
          var ref = document.getElementById(el.getAttribute('aria-labelledby').split(' ')[0]);
          extra = ref ? ref.textContent.replace(/\s+/g, ' ').trim() : '';
          
        }
        out.push({ el: el, label: extra ? label + ': ' + extra : label, level: 1, tag: '' });
      });
    }
    return out.slice(0, 400);
  }
  function renderNav() {
    if (!navList) return;
    navList.textContent = '';
    var q = navFilter ? navFilter.value.trim().toLowerCase() : '', shown = 0;
    navItems.forEach(function (item, i) {
      if (q && item.label.toLowerCase().indexOf(q) === -1) return;
      shown += 1;
      var li = document.createElement('li');
      li.style.setProperty('--lvl', String(navKind === 'headings' ? item.level : 1));
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'lbab-nav-item' + (item.missing ? ' lbab-nav-missing' : '');
      b.setAttribute('data-lbab-jump', String(i));
      if (item.tag) {
        var tag = document.createElement('span');
        tag.className = 'lbab-nav-tag';
        tag.textContent = item.tag;
        b.appendChild(tag);
        
      }
      b.appendChild(document.createTextNode(item.label || (i18n.noName || '(no text)')));
      li.appendChild(b); navList.appendChild(li);
    });
    if (navStatus) {
      navStatus.textContent = navItems.length === 0 ? (i18n.navEmpty || 'Nothing found on this page.')
        : (i18n.navCount || 'Showing {shown} of {total}.').replace('{shown}', String(shown)).replace('{total}', String(navItems.length));
    }
  }
  function openNav(kind) {
    navKind = kind; navItems = gatherNav(kind);
    Array.prototype.forEach.call(panel.querySelectorAll('[data-lbab-nav]'), function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-lbab-nav') === kind));
    });
    if (navBox) navBox.hidden = navItems.length === 0;
    if (navFilter) navFilter.value = '';
    renderNav();
    if (!panel.hidden) placePanel();
  }
  function jumpTo(el) {
    try {
      el.scrollIntoView({
        block: 'center',
        behavior: reducedMotion() ? 'auto' : 'smooth'
      });
      
    } catch (err) {
      /* ignore */
    }
    if (!el.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
      el.setAttribute('tabindex', '-1');
      el.addEventListener('blur', function () { el.removeAttribute('tabindex'); }, { once: true });
    }
    try { el.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    el.classList.add('lbab-jump-flash');
    window.setTimeout(function () { el.classList.remove('lbab-jump-flash'); }, 1800);
    if (viewport().w <= 600) closePanel(false);
  }
  if (navFilter) navFilter.addEventListener('input', renderNav);

  // Image reader: says what the page itself tells about an image. It cannot see the picture.
  var imgCard = document.getElementById('lbab-image-card');
  var imgFactsEl = document.getElementById('lbab-image-facts');
  var imgThumb = document.getElementById('lbab-image-thumb');
  var imgFacts = [], imgReturnFocus = null;
  var IMG_SELECTOR = 'img,[role="img"]';
  function plain(text, max) {
    var t = String(text || '').replace(/\s+/g, ' ').trim();
    return max && t.length > max ? t.slice(0, max - 1).replace(/\s+\S*$/, '') + '…' : t;
  }
  function refText(el, attr) {
    var out = [];
    (el.getAttribute(attr) || '').split(/\s+/).forEach(function (id) {
      var n = id && document.getElementById(id);
      if (n) out.push(plain(n.textContent));
    });
    return out.join(' ').trim();
  }
  function fileHint(src) {
    var name = '';
    try {
      name = decodeURIComponent(new URL(src, window.location.href).pathname.split('/').pop() || '');
      
    } catch (err) {
      return '';
      
    }
    name = name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/-?\d{2,5}x\d{2,5}$/i, '').replace(/[-_+.]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (name.length < 4 || !/\p{L}{3}/u.test(name)) return '';
    if (/^(img|dsc|dscn|dscf|image|photo|picture|screenshot|pxl|whatsapp|scaled|resized)\b[\s\d]*$/i.test(name)) return '';
    if (/^[0-9a-f\s]{12,}$/i.test(name)) return '';
    return name.slice(0, 80);
  }
  // The description the page gives (alt text, ARIA label or SVG title).
  function imageDescription(el) {
    var alt = el.tagName === 'IMG' ? el.getAttribute('alt') : null;
    var text = alt !== null && alt.trim() ? plain(alt, 400) : '';
    if (!text) text = plain(el.getAttribute('aria-label')) || refText(el, 'aria-labelledby');
    if (!text && el.tagName.toLowerCase() === 'svg') {
      var st = el.querySelector('title');
      if (st) text = plain(st.textContent);
      
    }
    return { text: text, decorative: alt !== null && !alt.trim() && !text };
  }
  function blockText(n, max) { return plain(n.innerText || n.textContent, max); }
  // Text of the closest neighbouring elements; stops at a main section heading (h1/h2).
  function siblingText(start, dir) {
    var out = '', n = start, taken = 0, steps = 0;
    while (n && taken < 2 && steps < 4 && out.length < 20) {
      n = dir > 0 ? n.nextElementSibling : n.previousElementSibling;
      if (!n || /^H[12]$/.test(n.tagName)) break;
      steps += 1;
      if (root.contains(n) || n.matches('script,style,img,picture,figure,svg')) continue;
      var tx = blockText(n, 200);
      if (tx) { out = dir > 0 ? (out ? out + ' ' : '') + tx : tx + (out ? ' ' + out : ''); taken += 1; }
    }
    return out;
  }
  function imageFacts(el) {
    var facts = [], d = imageDescription(el), desc = d.text;
    function add(key, label, value) { if (value) facts.push({ key: key, label: label, value: value }); }
    if (desc) add('desc', say('imgDesc', 'Description'), desc);
    else add('none', '', d.decorative ? say('imgDecor', 'This page marks this image as decorative, so it has no description.') : say('imgNone', 'This page gives no description for this image.'));
    var more = refText(el, 'aria-describedby');
    if (more && more !== desc) add('more', say('imgDesc', 'Description'), more);
    var title = plain(el.getAttribute('title'));
    if (title && title !== desc) add('title', say('imgTitle', 'Title'), title);
    var figure = el.closest('figure'), cap = figure ? figure.querySelector('figcaption') : null;
    var caption = cap ? plain(cap.textContent, 300) : '';
    if (caption && caption !== desc) add('caption', say('imgCaption', 'Caption'), caption);
    var heading = '', hs = document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"]');
    for (var i = hs.length - 1; i >= 0; i--) {
      if (root.contains(hs[i])) continue;
      if (hs[i].compareDocumentPosition(el) & 4) { heading = blockText(hs[i], 160); break; }
    }
    if (heading && heading !== desc) add('heading', say('imgHeading', 'Under the heading'), heading);
    var box = figure || el.closest('a') || el, near = siblingText(box, 1) || siblingText(box, -1);
    if (!near && box.parentElement && /^(P|LI|TD|TH|BLOCKQUOTE)$/.test(box.parentElement.tagName)) near = blockText(box.parentElement, 240);
    near = plain(near, 240);
    if (near && near !== caption && near !== desc) add('near', say('imgNear', 'Nearby text'), near);
    var link = el.closest('a[href]');
    if (link) add('link', say('imgLink', 'Links to'), plain(link.getAttribute('aria-label') || link.getAttribute('title') || link.textContent, 120) || plain(String(link.href).replace(/^https?:\/\//, ''), 100));
    if (!desc && !d.decorative && el.tagName === 'IMG') add('file', say('imgFile', 'Hint from the file name (may be wrong)'), fileHint(el.currentSrc || el.src));
    return facts;
  }
  function factsToText(facts) {
    var parts = [say('imgWord', 'Image') + '.'];
    facts.forEach(function (f) {
      if (f.key === 'link' && !/\s/.test(f.value)) return;       // an address is not read out
      var v = f.value.replace(/[.!?…]+$/, '');
      parts.push(f.label ? f.label + ': ' + v + '.' : v + '.');
    });
    return parts.join(' ');
  }
  function speakImage() {
    if (!speechSupported || !imgFacts.length) return;
    beginSpeech({ text: factsToText(imgFacts), parts: [], plain: true }, 0);
  }
  function showImageCard(el, speak) {
    if (!imgCard || !imgFactsEl) return;
    imgFacts = imageFacts(el);
    imgFactsEl.textContent = '';
    imgFacts.forEach(function (f) {
      if (f.label) {
        var dt = document.createElement('dt');
        dt.textContent = f.label;
        imgFactsEl.appendChild(dt);
        
      }
      var dd = document.createElement('dd'); dd.textContent = f.value;
      if (f.key === 'none') dd.className = 'lbab-image-none';
      imgFactsEl.appendChild(dd);
    });
    var src = el.tagName === 'IMG' ? (el.currentSrc || el.src) : '';
    if (imgThumb) {
      if (src) {
        imgThumb.src = src;
        imgThumb.hidden = false;
        
      } else {
        imgThumb.removeAttribute('src');
        imgThumb.hidden = true;
        
      }
    }
    var active = document.activeElement;
    if (!imgReturnFocus || imgCard.hidden) imgReturnFocus = active && !root.contains(active) ? active : null;
    imgCard.classList.toggle('lbab-card-right', x < viewport().w / 2);
    imgCard.hidden = false;
    try { imgCard.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    if (speak) speakImage();
  }
  function closeImageCard() {
    if (!imgCard || imgCard.hidden) return;
    imgCard.hidden = true;
    if (speechMap && speechMap.plain) stopSpeech('');
    if (imgReturnFocus && imgReturnFocus.isConnected) {
      try {
        imgReturnFocus.focus({
          preventScroll: true
        });
        
      } catch (err) {
        /* ignore */
      }
    }
    imgReturnFocus = null;
  }
  function addImageToNotes() {
    var text = factsToText(imgFacts), url = pageUrl();
    if (notes.some(function (n) {
      return n.text === text && n.url === url;
      
    })) {
      feedback(say('noteDup', 'Already in your notes.'));
      return;
      
    }
    if (notes.length >= NOTE_MAX) {
      feedback(say('noteFull', 'Notes are full. Delete some notes first.'));
      return;
      
    }
    var note = makeNote(text, true);
    notes.push(note); var stored=saveNotes(); renderNotes(note.id);
    if(stored)showSavedNote();
  }
  if (imgCard) imgCard.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-lbab-action]');
    if (!btn) return;
    var act = btn.getAttribute('data-lbab-action');
    if (act === 'image-close') closeImageCard();
    else if (act === 'image-read') speakImage();
    else if (act === 'image-note') addImageToNotes();
  });
  document.addEventListener('click', function (event) {
    if (!prefs.imagereader || root.contains(event.target)) return;
    var t = event.target;
    if (!t || !t.closest) return;
    var el = t.closest(IMG_SELECTOR);
    if (!el || el.closest('a[href],button,[role="button"],summary,label')) return;
    var r = el.getBoundingClientRect();
    if (r.width < 24 || r.height < 24) return;
    var sel = window.getSelection ? window.getSelection() : null;
    if (sel && !sel.isCollapsed && String(sel).trim()) return;
    showImageCard(el, true);
  });

  // Hearing tools: native media only. Never reload or inspect an embedded cross-origin player.
  var mutedByUs = new Map(), capPrev = new Map(), capWired = new WeakSet(), volumePrev = new Map(), autoPrev = new Map();
  var lastStopauto = false, mediaReady = false, mediaFrame = 0, alertDismissed = false;
  // Native text-track changes are asynchronous, including changes made by our own code.
  // Compare showing-track identities, not event timing or hidden transcript tracks.
  var capObserved=new WeakMap(),capOverrides=new WeakMap(),capLastMedia=null,capAppliedEnabled=null,capAppliedLanguage=null,capForceLanguage=false;
  function showingTracks(m){return captionTracks(m).filter(function(t){return t.mode==='showing';});}
  function sameShowing(a,b){return a.length===b.length&&a.every(function(t,i){return t===b[i];});}
  function onNativeCaptionChange(m){
    if(!isPageMedia(m))return;
    var now=showingTracks(m),before=capObserved.get(m)||[];
    if(sameShowing(now,before))return;
    capObserved.set(m,now);capLastMedia=m;
    if(prefs.captions){
      // Honour a player's local selection without changing other videos or the saved site-wide preference.
      capOverrides.set(m,now.slice());
      captionTracks(m).forEach(function(t){
        if(capPrev.has(t))capPrev.set(t,transcriptModes.has(t)?transcriptModes.get(t):t.mode);
      });
    }
    refreshHearingViews();
  }
  function nativeCaptionLanguage(items){
    var ordered=items.includes(capLastMedia)?[capLastMedia].concat(items.filter(function(m){
      return m!==capLastMedia;
    })):items;
    for(var i=0;i<ordered.length;i++){
      var t=showingTracks(ordered[i])[0],code=t&&trackLanguage(t);
      if(code&&/^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/.test(code))return code;
    }
    return '';
  }
  var alertEl = document.getElementById('lbab-sound-alert');
  var alertText = document.getElementById('lbab-sound-alert-text');
  var explicitPlay = new WeakSet(), hearingViews = [], transcriptModes=new Map();
  function pageMedia(){
    return Array.from(document.querySelectorAll('video,audio')).filter(function(m){
      return !m.closest('#lbab-root,.dtr,[data-lbab-ignore]');
    });
  }
  function isPageMedia(m){
    return !!(m&&m.matches&&m.matches('video,audio')&&!m.closest('#lbab-root,.dtr,[data-lbab-ignore]'));
  }
  function userActive() { var ua = navigator.userActivation; return ua ? !!ua.isActive : true; }
  function audibleMedia() {
    return pageMedia().find(function(m){return !m.paused&&!m.ended&&!m.muted&&m.volume>0;})||null;
  }
  function updateSoundAlert() {
    if (!alertEl) return;
    if (!prefs.soundalert) { alertEl.hidden = true; wasPlaying = false; return; }
    var playing = audibleMedia();
    if (alertText) alertText.textContent = w('hearAlert','Media is playing with sound enabled.');
    alertEl.hidden=!(playing&&!alertDismissed);
    if(!playing)alertDismissed=false;
    if (playing && !wasPlaying) pulseEdge();
    wasPlaying = !!playing;
  }
  // One slow fade along the screen edge when playback begins, never a sound detector.
  var wasPlaying = false, edgeEl = document.getElementById('lbab-edge-glow');
  function pulseEdge() {
    if (!edgeEl || prefs.motion || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    edgeEl.classList.remove('lbab-edge-on');
    void edgeEl.offsetWidth;
    edgeEl.classList.add('lbab-edge-on');
  }
  function muteAll(){if(equityPaused)return;prefs.mute=true;pageStart='';markEdited();updatePreferences();}
  function captionTracks(m){
    return Array.from(m.textTracks||[]).filter(function(t){
      return t.kind==='captions'||t.kind==='subtitles';
    });
  }
  function trackLanguage(t){return (t.language||'').toLowerCase();}
  function captionLang(){return String(pageLang()||'en').toLowerCase();}
  function applyCaptions(list) {
    var lang=prefs.captionLanguage==='auto'?captionLang():prefs.captionLanguage;
    var explicitChange=capForceLanguage||capAppliedEnabled!==prefs.captions||capAppliedLanguage!==prefs.captionLanguage;
    capForceLanguage=false;
    if(explicitChange){capOverrides=new WeakMap();capLastMedia=null;}
    capAppliedEnabled=prefs.captions;capAppliedLanguage=prefs.captionLanguage;
    var active=new Set();
    list.forEach(function(m){
      var tracks=m.textTracks;if(!tracks)return;
      if(!capWired.has(m)&&tracks.addEventListener){
        capWired.add(m);
        ['addtrack','removetrack'].forEach(function(type){
          tracks.addEventListener(type,scheduleMedia);
        });
        tracks.addEventListener('change',function(){
          onNativeCaptionChange(m);
        });
      }
      // Catch a native selection even if a media event runs before its queued change event.
      if(!explicitChange&&capObserved.has(m)&&!sameShowing(showingTracks(m),capObserved.get(m)))onNativeCaptionChange(m);
      var cands=captionTracks(m);cands.forEach(function(t){active.add(t);});
      if(!prefs.captions||!cands.length)return;
      if(capOverrides.has(m)&&capOverrides.get(m).every(function(t){return cands.includes(t);}))return;
      var pick=cands.find(function(t){
        return trackLanguage(t)===lang;
      })||cands.find(function(t){
        return trackLanguage(t).split('-')[0]===lang.split('-')[0];
      });
      if(!pick&&prefs.captionLanguage==='auto')pick=cands.find(function(t){
        return t.kind==='captions';
      })||cands[0];
      cands.forEach(function(t){
        if(!pick){
          if(capPrev.has(t)){
            t.mode=transcriptModes.has(t)?'hidden':capPrev.get(t);
            capPrev.delete(t);
          }return;
        }
        if(!capPrev.has(t))capPrev.set(t,transcriptModes.has(t)?transcriptModes.get(t):t.mode);
        var mode=t===pick?'showing':transcriptModes.has(t)?'hidden':'disabled';if(t.mode!==mode)t.mode=mode;
      });
    });
    capPrev.forEach(function(mode,t){
      if(!prefs.captions||!active.has(t)){
        t.mode=transcriptModes.has(t)?'hidden':mode;
        capPrev.delete(t);
      }
    });
    list.forEach(function(m){capObserved.set(m,showingTracks(m));});
    document.documentElement.dataset.dtCaptionSize=String(prefs.captionSize);
    document.documentElement.dataset.dtCaptionTheme=prefs.captionTheme;
  }
  function restoreMedia(map, list, restore, enabled){
    map.forEach(function(old,m){
      if(!enabled||!list.includes(m)){
        restore(m,old);
        map.delete(m);
      }
    });
  }
  function applyMedia() {
    var list=pageMedia();
    restoreMedia(mutedByUs,list,function(m){m.muted=false;},prefs.mute);
    restoreMedia(volumePrev,list,function(m,old){
      try{
        if(Math.abs(m.volume-old.applied)<.001)m.volume=old.original;
      }catch(e){}
    },prefs.hearingVolume>=0);
    restoreMedia(autoPrev,list,function(m,old){
      if(!m.hasAttribute('autoplay'))m.setAttribute('autoplay',old);
    },prefs.stopauto);
    list.forEach(function(m){
      if(prefs.mute&&!m.muted){mutedByUs.set(m,true);m.muted=true;}
      if(prefs.hearingVolume>=0){
        var value=prefs.hearingVolume/100,prev=volumePrev.get(m);
        if(!prev){
          prev={
            original:m.volume,
            applied:null
          };
          volumePrev.set(m,prev);
        }if(prev.applied!==value){
          try{
            m.volume=value;
            prev.applied=m.volume;
          }catch(e){}
        }
      }
      if(prefs.stopauto){
        if(m.hasAttribute('autoplay')){
          if(!autoPrev.has(m))autoPrev.set(m,m.getAttribute('autoplay'));
          m.removeAttribute('autoplay');
        }
        if(!lastStopauto&&!m.paused)m.pause();
      }
    });
    lastStopauto=prefs.stopauto;
    applyCaptions(list);updateSoundAlert();refreshHearingViews();
  }
  function scheduleMedia(){
    if(!mediaFrame)mediaFrame=window.requestAnimationFrame(function(){
      mediaFrame=0;
      applyMedia();
    });
  }
  function onMediaEvent(event){
    var m=event.target;if(!isPageMedia(m))return;
    if(event.type==='play'){
      var requested=explicitPlay.has(m);explicitPlay.delete(m);
      if(prefs.stopauto&&!requested&&!userActive()){m.pause();return;}
      if(prefs.mute&&!m.muted){mutedByUs.set(m,true);m.muted=true;}alertDismissed=false;
    }
    if(event.type==='volumechange'&&prefs.mute&&!m.muted){mutedByUs.set(m,true);m.muted=true;}
    if(event.type==='loadedmetadata'||event.type==='emptied')scheduleMedia();
    updateSoundAlert();refreshHearingViews();
  }
  ['play','playing','pause','ended','volumechange','loadedmetadata','emptied'].forEach(function(type){
    document.addEventListener(type,onMediaEvent,true);
  });
  if(window.MutationObserver){new MutationObserver(function(mutations){
    var found=mutations.some(function(m){
        return m.type==='attributes'?isPageMedia(m.target):Array.from(m.addedNodes).concat(Array.from(m.removedNodes)).some(function(n){
          return n.nodeType===1&&(n.matches('video,audio,track,iframe')||n.querySelector('video,audio,track,iframe'));
        });
      });
    if(found)scheduleMedia();
  }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['autoplay']});}
  if(alertEl)alertEl.addEventListener('click',function(event){
    var btn=event.target.closest('[data-lbab-action]');if(!btn)return;
    if(btn.dataset.lbabAction==='sound-mute'){muteAll();}
    else if(btn.dataset.lbabAction==='sound-dismiss'){alertDismissed=true;updateSoundAlert();}
  });
  mediaReady=true;applyMedia();

  function stopOnPageExit(){if(speechSupported)stopSpeech('');}
  window.addEventListener('pagehide',stopOnPageExit);
  window.addEventListener('beforeunload',stopOnPageExit);

  // A change made after choosing a profile keeps the profile name and shows it as customised.
  function markEdited() {
    if (prefs.preset === 'standard' || prefs.preset === 'custom') prefs.preset = 'custom';
    else prefs.edited = true;
  }
  function setPresetValues(name) {
    // Keep the bubble position and the panel colour; a profile changes site preferences only.
    bools.forEach(function (key) { if (key !== 'guide') prefs[key] = false; });
    dtReset(dtTypeKeys.concat(dtColorKeys));prefs.hearingVolume=-1;
    prefs.size = 100;
    prefs.contrastTheme = 'off';
    prefs.colour = 'off';
    var own = customProfile(name);
    if (own) {
      prefs.size = clamp(Math.round(Number(own.size) / 10) * 10 || 100, 100, 200);
      (Array.isArray(own.tools) ? own.tools : []).forEach(function (key) {
        if (bools.indexOf(key) !== -1 && key !== 'contrast' && key !== 'guide') prefs[key] = true;
        
      });
      if (prefs.calm && !prefs.motion) prefs.calm = false;
      if (['off', 'bw', 'yellow', 'cream'].indexOf(own.contrast) !== -1) prefs.contrastTheme = own.contrast;
      if (['off', 'soft', 'gray', 'invert', 'prot', 'deut', 'trit'].indexOf(own.colour) !== -1) prefs.colour = own.colour;
      prefs.contrast = prefs.contrastTheme !== 'off';
    } else if (name === 'kids') {
      prefs.size = 130;
      prefs.font = true;
      prefs.spacing = true;
      prefs.bigtargets = true;
      prefs.clickread = true;
      prefs.imagereader = true; prefs.motion = true; prefs.calm = true;
    } else if (name === 'dyslexia') {
      prefs.size = 120; prefs.font = true; prefs.spacing = true; prefs.textspacing = true; prefs.align = true;
    } else if (name === 'study') {
      prefs.size = 120; prefs.spacing = true; prefs.align = true; prefs.clickread = true; prefs.follow = true;
    } else if (name === 'reading') {
      prefs.size = 120; prefs.spacing = true; prefs.align = true; prefs.mask = true; prefs.zoom = true;
      prefs.clickread = true; prefs.follow = true;
    } else if (name === 'visibility') {
      prefs.size = 150; prefs.focus = true; prefs.underline = true; prefs.cursor = true;
      prefs.contrastTheme = 'bw'; prefs.contrast = true;
    } else if (name === 'motor') {
      prefs.bigtargets = true; prefs.focus = true; prefs.underline = true; prefs.highlight = true;
    } else if (name === 'focus') {
      prefs.motion = true; prefs.calm = true; prefs.mask = true; prefs.stopauto = true;
    } else if (name === 'colourvision') {
      prefs.underline = true; prefs.highlight = true; prefs.focus = true;
    } else if (name === 'comfort') {
      prefs.size = 140;
      prefs.bigtargets = true;
      prefs.darktext = true;
      prefs.focus = true;
      prefs.underline = true;
    } else if (name === 'hearing') {
      prefs.captions = true; prefs.soundalert = true;
    }
    prefs.preset = name;
    prefs.edited = false;
  }
  // Visitor profile preview is a draft; it never mutates preferences until Apply.
  var dt47Preview=null, dt47Origin=null;
  function dt47Close(refocus){
    if(dt47Preview)dt47Preview.remove();dt47Preview=null;
    if(dt47Origin){
      dt47Origin.setAttribute('aria-expanded','false');
      dt47Origin.removeAttribute('aria-controls');
      if(refocus&&dt47Origin.isConnected)dt47Origin.focus({
        preventScroll:true
      });
    }
    dt47Origin=null;
  }
  function dt47Base(){
    var base=snapshot(), restore=base.profileRestore;
    if(restore)Object.keys(restore).forEach(function(k){if(base[k]===restore[k][1])base[k]=restore[k][0];});
    base.profileRestore=null;
    return base;
  }
  function dt47Recommended(name,base){
    var current=prefs, recipe;
    try{prefs=Object.assign({},defaults);setPresetValues(name);recipe=snapshot();}finally{prefs=current;}
    var result={};
    bools.filter(function(k){
      return k!=='contrast'&&k!=='guide';
    }).forEach(function(k){
      if(recipe[k]&&choiceLabel(k))result[k]=true;
    });
    if(recipe.size>100)result.size=Math.max(base.size,recipe.size);
    if(recipe.contrastTheme!=='off')result.contrastTheme=recipe.contrastTheme;
    if(recipe.colour!=='off')result.colour=recipe.colour;
    if((name==='reading'||name==='study')&&!base.follow)result.follow=true;
    return result;
  }
  function dt47Normalise(next){
    if(!next.motion)next.calm=false;
    if(next.mono&&next.font)next.font=false;
    next.contrast=next.contrastTheme!=='off';
    return next;
  }
  function dt47Plan(base,selected){
    var next=Object.assign({},base,selected);
    if(selected.mono)next.font=false;
    else if(selected.font)next.mono=false;
    if(selected.calm)next.motion=true;
    if(selected.spacing)next.pageLine=0;
    if(selected.textspacing){next.pageLetter=0;next.pageWord=0;}
    // Contrast wins over a simultaneous colour filter; keep unrelated palettes and typography stored.
    if(selected.contrastTheme&&selected.contrastTheme!=='off')next.colour='off';
    else if(selected.colour&&selected.colour!=='off')next.contrastTheme='off';
    return dt47Normalise(next);
  }
  function dt47Label(k,v){
    if(k==='size')return (i18n.textSize||'Text size')+' — '+v+'%';
    if(k==='pageLine'||k==='pageLetter'||k==='pageWord')return w(k==='pageLine'?'dt47LineValue':k==='pageLetter'?'dt47LetterValue':'dt47WordValue',k==='pageLine'?'Custom line height':k==='pageLetter'?'Custom letter spacing':'Custom word spacing')+' — '+(v===0?w('dt47OriginalValue','Original'):String(v));
    if(k==='contrastTheme'||k==='colour'){
      var b=panel.querySelector('[data-lbab-'+(k==='contrastTheme'?'contrast':'colour')+'="'+v+'"]');
      return b?b.textContent.trim():v;
    }
    return choiceLabel(k)||(k==='follow'?w('dt47Follow','Follow spoken text'):k);
  }
  // 0.9.47.2: every explicit profile action uses the same restore transaction.
  function dt472Name(){
    return !equityPaused&&dtHas(profileTitles,prefs.preset)?profileTitles[prefs.preset]:'';
  }
  function dt472Card(){
    return Array.from(panel.querySelectorAll('[data-lbab-preset]')).find(function(b){
      return b.dataset.lbabPreset===prefs.preset;
    });
  }
  function dt473CardControls(btn,on){
    var wrap=btn.parentElement;
    if(!wrap.classList.contains('dt473-profile-card')){
      wrap=document.createElement('div');
      wrap.className='dt473-profile-card';
      btn.before(wrap);
      wrap.append(btn);
    }
    var actions=wrap.querySelector('.dt473-card-actions');
    if(!actions){actions=document.createElement('div');actions.className='dt473-card-actions';
      var badge=wsText('span','dt473-active-label',w('active','Active')+' ✓');
      badge.setAttribute('aria-hidden','true');
      var off=wsButton(w('wsOff','Off'),'dt473-card-off',function(e){
        e.stopPropagation();
        if(btn.dataset.lbabPreset===prefs.preset)dt472RemoveActive();
      });
      off.dataset.dt472Off='card';
      actions.append(badge,off);wrap.append(actions);
    }
    wrap.classList.toggle('dt473-is-active',on);actions.hidden=!on;
    var off=actions.querySelector('button');
    off.disabled=equityPaused||!on;
    off.setAttribute('aria-label',w('dt473Off','Turn off %s profile').replace('%s',profileTitles[btn.dataset.lbabPreset]||btn.dataset.lbabPreset));
  }
  function dt473Announce(msg){
    clearEquityNotice();
    var live=document.getElementById('lbab-equity-status');
    if(live)live.textContent=msg;
  }
  function dt473ProfileOn(name){
    dt473Announce(w('dt473On','%s profile is on.').replace('%s',profileTitles[name]||name));
  }
  function dt473ProfileOff(name){
    dt473Announce(w('dt473Removed','%s profile is off. Your other preferences are kept.').replace('%s',name));
  }
  function dt472RemoveActive(){
    if(equityPaused||!dt472Name())return;
    var name=dt472Name(), card=dt472Card(), focused=document.activeElement, move=focused&&focused.closest('[data-dt472-off],.dt472-profile-actions');
    var next=dt47Normalise(dt47Base());
    next.preset='custom';
    next.edited=false;
    dt47Close(true);
    prefs=next;
    pageStart='';
    updatePreferences();
    dt473ProfileOff(name);
    if(move){
      if(card&&card.getClientRects().length)card.focus();
      else if(workspaceTitle&&workspaceTitle.getClientRects().length){
        workspaceTitle.tabIndex=-1;
        workspaceTitle.focus({
          preventScroll:true
        });
      }else if(!panel.hidden&&workspaceProfiles&&workspaceProfiles.getClientRects().length)workspaceProfiles.focus({
        preventScroll:true
      });
      else if(!panel.hidden)panel.focus({
        preventScroll:true
      });
      else trigger.focus({
        preventScroll:true
      });
    }
  }
  function dt472Sync(){
    var name=dt472Name(), nav=document.getElementById('lbab-ws-profiles');
    if(nav){
      var label=w('wsProfiles','Profiles');
      nav.setAttribute('aria-label',label+(name?' · '+name+' ('+w('active','Active')+')':''));
      nav.title=label+(name?' · '+name:'');
      var badge=nav.querySelector('.dt472-nav-badge');
      if(!badge){
        badge=wsText('span','dt472-nav-badge','');
        badge.setAttribute('aria-hidden','true');
        nav.append(badge);
      }badge.textContent='✓';
      badge.hidden=!name;
    }
  }
  function dt47Open(btn){
    if(equityPaused)return;
    var name=btn.dataset.lbabPreset;if(!presetNames.includes(name)&&!customProfile(name))return;
    if(dt47Origin===btn){dt47Close(true);return;}dt47Close(false);
    var active=prefs.preset===name, base=dt47Normalise(dt47Base()), recommended=dt47Recommended(name,base), selected={}, original=JSON.stringify(prefs);
    Object.keys(recommended).forEach(function(k){
      // Prefer explicitly chosen fonts and line spacing; visitors can opt in to replacing them.
      if(active){
        if(prefs[k]===true||(k==='size'&&(prefs.size>100||(prefs.profileRestore&&dtHas(prefs.profileRestore,'size'))))||((k==='contrastTheme'||k==='colour')&&prefs[k]!=='off'))selected[k]=prefs[k];
      }
      else if(!(k==='font'&&(base.mono||base.pageFont!=='original'))&&!(k==='spacing'&&base.pageLine>0)&&!(k==='textspacing'&&(base.pageLetter>0||base.pageWord>0))&&!(k==='contrastTheme'&&base.contrastTheme!=='off')&&!(k==='colour'&&base.colour!=='off'))selected[k]=recommended[k];
      else if((k==='contrastTheme'||k==='colour')&&base[k]!=='off')selected[k]=base[k];
    });
    dt47Origin=btn;
    btn.setAttribute('aria-expanded','true');
    btn.setAttribute('aria-controls','dt47-profile-preview');
    var box=document.createElement('section');
    dt47Preview=box;
    box.className='dt47-preview';
    box.id='dt47-profile-preview';
    box.setAttribute('aria-labelledby','dt47-profile-title');
    var title=wsText('h3','','');
    title.id='dt47-profile-title';
    title.tabIndex=-1;
    title.textContent=(active?w('dt47Customise','Customise profile'):w('dt47Preview','Profile preview'))+' · '+(profileTitles[name]||name);
    box.append(title,wsText('p','',w('dt47Intro','Choose the suggested tools. Your other preferences stay as they are. Nothing changes until you apply.')));
    var fields=document.createElement('div');fields.className='dt47-profile-fields';box.append(fields);
    var status=wsText('p','dt47-profile-status','');status.setAttribute('role','status');
    var actions=document.createElement('div');actions.className='dt47-profile-actions';
    var apply=wsButton(w('dt47Apply','Apply profile'),'lbab-control dt47-apply',function(){
      if(equityPaused)return;
      if(original!==JSON.stringify(prefs)){
        dt47Close(false);
        dt47Open(btn);
        dt473Announce(w('dt47Refresh','Preferences changed. Review the updated preview.'));
        return;
      }
      var next=dt47Plan(base,selected), owned={};
      Object.keys(next).forEach(function(k){
        if(k!=='contrast'&&k!=='profileRestore'&&next[k]!==base[k])owned[k]=[base[k],next[k]];
      });
      next.profileRestore=cleanProfileRestore(owned);
      next.preset=name;
      next.edited=Object.keys(recommended).some(function(k){
        return selected[k]!==recommended[k];
      });
      dt47Close(true);prefs=next;pageStart='';updatePreferences();dt473ProfileOn(name);
    });
    function refresh(){
      var next=dt47Plan(base,selected), changes=Object.keys(next).filter(function(k){
        return k!=='contrast'&&k!=='profileRestore'&&next[k]!==prefs[k];
      });
      status.textContent=changes.length?w('dt47Changes','Changes on apply:')+' '+changes.map(function(k){
        return dt47Label(k,next[k])+(typeof next[k]==='boolean'?(next[k]?' — '+w('wsOn','On'):' — '+w('wsOff','Off')):'');
      }).join(' · '):w('dt47NoChanges','No tool values will change.');
      // These conflicts are suspended by the existing rendering engine, not erased.
      if(next.font&&next.pageFont!=='original')status.textContent+=' '+w('dt47FontConflict','Readable font takes priority over the saved website font.');
      if(next.contrastTheme!=='off'&&next.pagePalette!=='original')status.textContent+=' '+w('dt47ColourConflict','High contrast takes priority over saved website colours.');
      apply.disabled=!Object.keys(selected).length;
    }
    Object.keys(recommended).forEach(function(k){
      var row=document.createElement('label');
      row.className='dt47-profile-option';
      var check=document.createElement('input');
      check.type='checkbox';
      check.checked=dtHas(selected,k);
      var values=k==='size'?[100,110,120,130,140,150,160,170,180,190,200]:k==='contrastTheme'?['bw','yellow','cream']:k==='colour'?['soft','gray','invert','prot','deut','trit']:null;
      var label=wsText('span','',dt47Label(k,check.checked?selected[k]:recommended[k]));
      row.append(check,label);
      fields.append(row);
      var select=null;
      if(values){
        select=document.createElement('select');
        select.setAttribute('aria-label',k==='size'?i18n.textSize||'Text size':k==='contrastTheme'?w('dt47Contrast','Contrast style'):w('dt47Colour','Colour adjustment'));
        values.forEach(function(v){
          var o=document.createElement('option');
          o.value=String(v);
          o.textContent=dt47Label(k,v);
          select.append(o);
        });
        select.value=String(check.checked?selected[k]:recommended[k]);
        select.disabled=!check.checked;
        fields.append(select);
        select.addEventListener('change',function(){
          selected[k]=k==='size'?Number(select.value):select.value;
          label.textContent=dt47Label(k,selected[k]);
          refresh();
        });
      }
      check.addEventListener('change',function(){
        if(check.checked)selected[k]=select?(k==='size'?Number(select.value):select.value):recommended[k];
        else delete selected[k];
        if(select)select.disabled=!check.checked;
        refresh();
      });
    });
    actions.append(apply,wsButton(w('dt47Cancel','Cancel'),'lbab-control',function(){dt47Close(true);}));
    if(active){
      actions.append(wsButton(w('dt47Remove','Turn off profile'),'lbab-control',dt472RemoveActive));
      if(!prefs.profileRestore)box.append(wsText('p','',w('dt47Legacy','This older profile has no saved starting values. Turning it off keeps the current tools; use Reset all to restore the original page.')));
    }
    actions.append(wsButton(w('dt47MyPanel','Build a My Panel from these tools'),'lbab-control',function(){
      if(equityPaused)return;
      var ids=Object.keys(selected).map(function(k){
        return k==='contrastTheme'?'contrast':k==='colour'?'website-colours':k;
      }).filter(myAvailable);
      if(!ids.length){
        status.textContent=w('dt47Choose','Choose at least one available tool.');
        return;
      }dt47Close(false);
      editingId=null;
      myCreated=false;
      myName=profileTitles[name]||'';
      myIds=Array.from(new Set(ids));
      myGrouped=true;
      routeTo('my-builder');
    }));
    box.append(status,actions);
    btn.closest('.dt473-profile-card').after(box);
    refresh();
    title.focus({
      preventScroll:true
    });
    box.scrollIntoView({
      block:'nearest'
    });
    placePanel();
  }

  panel.addEventListener('toggle', function () { if (!panel.hidden) placePanel(); }, true);
  panel.addEventListener('click', function (event) {
    var profileButton=event.target.closest('[data-lbab-preset]');
    if(profileButton){dt47Open(profileButton);return;}
    if(event.target.closest('.dt47-preview'))return;
    // Any change the visitor makes ends the "page started with a profile" state, so their choice is saved as usual.
    if (pageStart && !event.target.closest('.lbab-inline-nav,.lbab-drawer-navigation,[data-equity-group],[data-equity-home],[data-equity-pause],[data-equity-passport],[data-equity-export],[data-equity-import],[data-lbab-audience],[data-lbab-audience-launch],[data-lbab-info],[data-lbab-nav],[data-lbab-jump],[data-lbab-tab],[data-lbab-scope],[data-lbab-action="close"],[data-lbab-action^="speak"],[data-lbab-action^="note"]')) pageStart = '';
    var help = event.target.closest('[data-lbab-info]');
    if (help) {
      var helpId = help.getAttribute('aria-controls');
      var text = document.getElementById(helpId);
      if (text) {
        text.hidden = !text.hidden;
        help.setAttribute('aria-expanded', String(!text.hidden));
        if (!panel.hidden) placePanel();
      }
      return;
    }
    var navTab = event.target.closest('[data-lbab-nav]');
    if (navTab) { openNav(navTab.getAttribute('data-lbab-nav')); return; }
    var jump = event.target.closest('[data-lbab-jump]');
    if (jump) {
      var item = navItems[Number(jump.getAttribute('data-lbab-jump'))];
      if (item && item.el.isConnected) {
        jumpTo(item.el);
        if (navKind === 'images') showImageCard(item.el, true);
        
      } return;
      
    }
    var scopeBtn = event.target.closest('[data-lbab-scope]');
    if (scopeBtn) { prefs.scope = scopeBtn.getAttribute('data-lbab-scope'); updatePreferences(); return; }
    var colourBtn = event.target.closest('[data-lbab-colour]');
    if (colourBtn) {
      prefs.colour = colourBtn.getAttribute('data-lbab-colour');
      markEdited();
      updatePreferences(); return;
    }
    var audienceBtn=event.target.closest('[data-lbab-audience]');
    if(audienceBtn){
      if(audienceConfig.switch)setAudience(audienceBtn.getAttribute('data-lbab-audience'),true);
      return;
    }
    var launch=event.target.closest('[data-lbab-audience-launch]');
    if(launch){
      var kind=launch.getAttribute('data-lbab-audience-launch'),value=launch.getAttribute('data-lbab-audience-target');
      if(kind==='reader'){openReader(value);return;}
      if(kind==='variant'){openReader(value==='kids'?'kids':'focus',value);return;}
      if(kind==='collection'){
        showTab('dictionary',true);
        root.dispatchEvent(new CustomEvent('lbab:collection',{
          detail:value
        }));
        return;
      }
      if(kind==='tab'){showTab(value,true);return;}
      if(kind==='practice'){
        showTab('dictionary',true);
        root.dispatchEvent(new CustomEvent('lbab:practice',{
          detail:value
        }));
        return;
      }
      if(kind==='detail'){
        showTab('tools',true);
        var section=document.getElementById(value);
        var fold=section&&section.closest('details');
        if(fold){
          fold.open=true;
          var summary=fold.querySelector('summary');
          if(summary)summary.focus();
          fold.scrollIntoView({
            block:'nearest'
          });
        }return;
      }
    }
    var tabBtn = event.target.closest('[data-lbab-tab]');
    if (tabBtn) {
      showTab(tabBtn.getAttribute('data-lbab-tab'), tabBtn.getAttribute('role') !== 'tab');
      return;
      
    }
    var contrastBtn = event.target.closest('[data-lbab-contrast]');
    if (contrastBtn) {
      prefs.contrastTheme = contrastBtn.getAttribute('data-lbab-contrast');
      prefs.contrast = prefs.contrastTheme !== 'off';
      markEdited();
      updatePreferences(); return;
    }
    var themeBtn = event.target.closest('[data-lbab-theme]');
    if (themeBtn) {
      prefs.theme = themeBtn.getAttribute('data-lbab-theme');
      updatePreferences();
      return;
    }
    var target = event.target.closest('[data-lbab-action]');
    if (!target) return;
    var action = target.getAttribute('data-lbab-action');
    if (action === 'close') { closePanel(true); return; }
    if (action === 'reader') { openReader(target.getAttribute('data-lbab-reader-preset')); return; }
    if (action === 'speak') { startSpeech(); return; }
    if (action === 'speak-prev') { stepSentence(-1); return; }
    if (action === 'speak-next') { stepSentence(1); return; }
    if (action === 'rate-reset') { setRate(1); restartSpeech(); return; }
    if (action === 'localvoice') {
      if (config.localOnly === true) return;
      prefs.localvoice = !prefs.localvoice;
      stopSpeech('');
      fillVoices();
      updatePreferences();
      return;
      
    }
    if (action === 'follow') {
      prefs.follow = !prefs.follow;
      if (!prefs.follow) clearHighlights();
      updatePreferences();
      return;
      
    }
    if (action === 'note-add') { addSelectionToNotes(); return; }
    if (action === 'note-copy') { copyNotes(); return; }
    if (action === 'note-new') { addBlankNote(); return; }
    if (action === 'note-txt' || action === 'note-docx' || action === 'note-xlsx') {
      exportNotes(action.slice(5));
      return;
      
    }
    if (action === 'note-clear') { clearNotes(); return; }
    if (action === 'sound-mute') { muteAll(); return; }
    if (action === 'sound-dismiss') { alertDismissed = true; updateSoundAlert(); return; }
    if (action === 'speak-stop') { stopSpeech(); return; }
    if (action === 'speak-pause') {
      if (!speechSupported || !speaking) return;
      if (synth.paused) {
        synth.resume();
        setSpeechButtons(true, false);
        setSpeechStatus(i18n.reading || 'Reading aloud…');
        
      }
      else { synth.pause(); setSpeechButtons(true, true); setSpeechStatus(i18n.paused || 'Paused.'); }
      return;
    }
    if (action === 'larger' || action === 'smaller') {
      prefs.size = clamp(prefs.size + (action === 'larger' ? 10 : -10), 100, 200);
      markEdited();
      updatePreferences(); return;
    }
    if (bools.indexOf(action) !== -1) {
      if (action === 'contrast') {
        prefs.contrastTheme = prefs.contrastTheme === 'off' ? 'bw' : 'off';
        prefs.contrast = prefs.contrastTheme !== 'off';
      } else {
        if(action==='captions'&&!prefs.captions){
          var nativeLang=nativeCaptionLanguage(pageMedia());
          if(nativeLang)prefs.captionLanguage=nativeLang;
        }
        prefs[action] = !prefs[action];
        if(action==='mono'&&prefs.mono)prefs.font=false;
        if(action==='font'&&prefs.font)prefs.mono=false;
        if (action === 'guide') { prefs.guideManual = true; hideGuide(); }
        if (action === 'motion' && !prefs.motion) prefs.calm = false;
      }
      if(action==='font'||action==='mono')prefs.pageFont='original';
      if(action==='spacing')prefs.pageLine=0;
      if(action==='textspacing'){prefs.pageLetter=0;prefs.pageWord=0;}
      markEdited(); updatePreferences(); return;
    }
    if (action === 'top' || action === 'middle' || action === 'bottom') {
      var vh = viewport().h, bh = dimensions().h;
      var dy = action === 'top' ? 16 : action === 'middle' ? (vh - bh) / 2 : vh - bh - 16;
      setPosition(x, dy, true);
      return;
    }
    if (action === 'left' || action === 'right') {
      setPosition(action === 'left' ? 16 : viewport().w - dimensions().w - 16, y, true);
      return;
    }
    if (action === 'reset') {
      stopSpeech('');
      var keepLocal = prefs.localvoice || config.localOnly === true;
      prefs = Object.assign({}, defaults);
      prefs.localvoice = keepLocal; // a privacy choice is not a display setting
      forget(prefKey); forget(posKey);
      updatePreferences();
      defaultPosition(config.side === 'left' ? 'left' : 'right');
    }
  });
  document.addEventListener('keydown', function (event) {
    if(event.key==='Tab'&&workspaceFull&&!panel.hidden){
      var nodes=Array.from(root.querySelectorAll('#lbab-panel button:not([disabled]),#lbab-panel input:not([disabled]),#lbab-panel select:not([disabled]),#lbab-panel textarea:not([disabled]),#lbab-panel a[href],#lbab-panel summary,#lbab-panel [tabindex="0"],#dt-global-speech button:not([disabled]),#lbab-selection-read:not([hidden]),#lbab-selection-note:not([hidden])')).filter(function(n){
        return n.tabIndex>=0&&n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden';
      });
      if(nodes.length){
        var first=nodes[0],last=nodes[nodes.length-1];
        if(event.shiftKey&&(document.activeElement===first||!root.contains(document.activeElement))){
          event.preventDefault();
          last.focus();
        }else if(!event.shiftKey&&(document.activeElement===last||!root.contains(document.activeElement))){
          event.preventDefault();
          first.focus();
        }
      }
    }
    if (event.key === 'Escape') {
      if (imgCard && !imgCard.hidden) { closeImageCard(); return; }
      if(mobileUI&&!panel.hidden&&!event.defaultPrevented){
        if(mobileLayout&&!mobileLayout.hidden){
          event.preventDefault();
          dt458CloseMenu(true);
          return;
        }if(dt458Parent(currentRoute())){
          event.preventDefault();
          dt458Back();
          return;
        }
      }
      if (!panel.hidden && root.contains(document.activeElement) && !event.defaultPrevented) {
        event.preventDefault();
        closePanel(true);
        
      }
      else if(speaking && !document.querySelector('.dtr:not([hidden])'))stopSpeech('');
    }
    // Alt + Shift + D opens or closes the panel from anywhere on the page.
    if (event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyD') {
      event.preventDefault();
      if (panel.hidden) openPanel(); else closePanel(true);
    }
    // Alt + Shift + N adds the selected page text to My notes.
    if (event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyN') {
      event.preventDefault();
      addSelectionToNotes();
    }
  });
  // The panel stays open while the visitor selects or clicks page text; it closes with its Close button, Escape or the shortcut.
  window.addEventListener('resize', function () {
    dockFailed=false;dockRefresh=true;
    if(mobileUI!==mobileQuery.matches){
      if(mobileLayout)dt458CloseMenu(false);
      write(posKey,{
        x:x,
        y:y
      });
      mobileUI=mobileQuery.matches;
      posKey=mobileUI?mobilePosKey:desktopPosKey;
      root.toggleAttribute('data-dt-mobile',mobileUI);
      if(mobileUI){fullSync(false);workspaceFull=false;}if(savedOpenPosition)savedOpenPosition=null;
      var saved=read(posKey);
      if(saved&&valid(saved.x)&&valid(saved.y))setPosition(saved.x,saved.y,false);
      else defaultPosition(config.side==='left'?'left':'right');
      if(inlineNav)renderRoute(false);if(!panel.hidden)placePanel();
    }else setPosition(x,y,true);
    edgeTab();
    mobileSheetModal(!panel.hidden);placeWidthHandles();
  });
  window.addEventListener('resize', function () {syncAdminBar();}, { passive: true });
  window.addEventListener('scroll', function () {
    if(document.body.classList.contains('admin-bar'))syncAdminBar();
  }, {
    passive: true
  });
  syncAdminBar();
  window.addEventListener('orientationchange', function () { setPosition(x, y, true); });

  // Phase 1: integrate the dock with the actual legacy widget. No second preference or speech engine.
  var home=document.getElementById('lbab-equity-home'), pausedView=document.getElementById('lbab-equity-paused'), dockControls=document.getElementById('lbab-dock-controls'), safety=document.getElementById('lbab-equity-safety');
  var passport=document.getElementById('lbab-equity-passport');
  var legacyTabs=panel.querySelector('.lbab-tabs'), toolsPane=document.getElementById('lbab-tabpanel-tools');
  var groupSections={
    see:['reading','visual'],
    understand:['speech','reading'],
    hearing:['hearing'],
    calm:['motion','reading','visual'],
    interact:['reading','visual','nav','notes']
  };
  var detailActions={
    see:['font','spacing','zoom','align','center','mono','textspacing','darktext','contrast','grayscale'],
    understand:['guide','follow','clickread','imagereader'],
    hearing:['soundalert','captions','mute','stopauto'],
    calm:['images'],
    interact:['bigtargets','underline','highlight','cursor','focus']
  };
  var detailChanges=[], detailMoved=[], detailGrid=null, inlineSpeechMarker=null, inlineSpeech=null;
  function detailHide(n,hide){if(n.hidden!==hide){detailChanges.push([n,n.hidden]);n.hidden=hide;}}
  function filterDetail(key){
    var allowed=detailActions[key]||[];
    detailGrid=document.createElement('div');
    detailGrid.className='lbab-detail-cards';
    toolsPane.prepend(detailGrid);
    toolsPane.querySelectorAll('details.lbab-section:not([hidden])').forEach(function(d){
      var h=d.querySelector('.lbab-section-title'), section=h&&h.id.slice(13);
      // Keep the complete speech player on the desktop Read aloud tab only.
      // Mobile retains its existing accordion / legacy route behaviour.
      if(section==='speech'&&key==='understand'){if(!mobileUI)detailHide(d,true);return;}
      d.querySelectorAll(':scope > .lbab-option').forEach(function(o){
        var b=o.querySelector('[data-lbab-action]'),show=b&&allowed.indexOf(b.dataset.lbabAction)!==-1;
        if(key==='understand'&&b&&b.dataset.lbabAction==='localvoice'){detailHide(o,false);return;}
        detailHide(o,!show);
        if(show){
          var help=o.querySelector('.lbab-option-help');
          if(help)detailHide(help,false);
          var info=o.querySelector('.lbab-info');
          if(info)detailHide(info,true);
          var marker=document.createComment('detail-control');
          o.before(marker);
          detailMoved.push([o,marker]);
          detailGrid.append(o);
        }
      });
      if(section==='reading')Array.from(d.children).forEach(function(n){
        if(n.matches('summary,.lbab-option'))return;
        detailHide(n,n.matches('.lbab-guide-settings')?key!=='understand':key!=='see');
      });
      if(section==='visual'&&key!=='see')Array.from(d.children).forEach(function(n){
        if(!n.matches('summary,.lbab-option'))detailHide(n,true);
      });
      if(section==='hearing'&&key==='calm')Array.from(d.children).forEach(function(n){
        if(!n.matches('summary,.lbab-option'))detailHide(n,true);
      });
      if(!Array.from(d.children).some(function(n){
        return !n.matches('summary')&&!n.hidden;
      }))detailHide(d,true);
    });
    toolsPane.querySelectorAll('.lbab-group').forEach(function(g){
      var title=g.querySelector('.lbab-group-title');
      if(title)detailHide(title,true);
      if(!g.querySelector('details.lbab-section:not([hidden])'))detailHide(g,true);
    });
    if(key==='understand'){
      var guideSettings=toolsPane.querySelector('.lbab-guide-settings');
      if(guideSettings&&!guideSettings.hidden){
        var gd=guideSettings.closest('details.lbab-section');
        var gm=document.createComment('guide-settings');
        guideSettings.before(gm);
        detailMoved.push([guideSettings,gm]);
        detailGrid.append(guideSettings);
        if(gd&&!Array.from(gd.children).some(function(n){
          return !n.matches('summary')&&!n.hidden;
        })){
          detailHide(gd,true);
          var gg=gd.closest('.lbab-group');
          if(gg&&!gg.querySelector('details.lbab-section:not([hidden])'))detailHide(gg,true);
        }
      }
      var speech=toolsPane.querySelector('#lbab-speech');
      var speechGroup=speech&&speech.closest('.lbab-group');
      if(mobileUI&&speechGroup){
        var sm=document.createComment('speech-group');
        speechGroup.before(sm);
        detailMoved.push([speechGroup,sm]);
        toolsPane.prepend(speechGroup);
      }
      // The privacy toggle must remain in the speech player, not among unrelated tools.
    }
    panel.dataset.detailCategory=key;
  }
  var dockBack=dockControls&&dockControls.querySelector('.lbab-dock-back');
  var equityToast=null, equityToastText=null, equityToastTimer=0;
  function placeEquityNotice(){
    if(!equityToast||equityToast.hidden)return;
    var v=viewport(), anchor=panel.hidden?trigger:panel, a=anchor.getBoundingClientRect();
    var w=equityToast.offsetWidth,h=equityToast.offsetHeight, gap=6;
    var active=document.activeElement, f=active&&active!==document.body&&active!==document.documentElement&&!root.contains(active)?active.getBoundingClientRect():null;
    var x=Math.max(6,Math.min(v.w-w-6,(a.left+a.right-w)/2));
    var y=Math.max(6,Math.min(v.h-h-6,(a.top+a.bottom-h)/2));
    var edge=panel.hidden?root.dataset.edgeTab:root.dataset.dock;
    var positions={top:[x,a.bottom+gap],bottom:[x,a.top-h-gap],left:[a.right+gap,y],right:[a.left-w-gap,y]};
    var candidates=[positions[edge],positions.bottom,positions.top,positions.left,positions.right,[6,6],[v.w-w-6,6],[6,v.h-h-6],[v.w-w-6,v.h-h-6]].filter(Boolean);
    var chosen=candidates.find(function(pos){
      var r={
        left:pos[0],
        top:pos[1],
        right:pos[0]+w,
        bottom:pos[1]+h
      };
      return r.left>=0&&r.top>=0&&r.right<=v.w&&r.bottom<=v.h&&!overlap(r,a)&&(!f||!overlap(r,f));
    });
    if(!chosen)chosen=candidates.find(function(pos){
      var r={
        left:pos[0],
        top:pos[1],
        right:pos[0]+w,
        bottom:pos[1]+h
      };
      return r.left>=0&&r.top>=0&&r.right<=v.w&&r.bottom<=v.h&&(!f||!overlap(r,f));
    });
    chosen=chosen||[x,y];
    equityToast.style.left=Math.max(0,Math.min(v.w-w,chosen[0]))+'px';
    equityToast.style.top=Math.max(0,Math.min(v.h-h,chosen[1]))+'px';
  }
  function clearEquityNotice(){
    clearTimeout(equityToastTimer);if(equityToast)equityToast.hidden=true;
    var old=document.getElementById('lbab-equity-status');if(old)old.textContent='';
    var imported=document.getElementById('lbab-equity-import-status');if(imported)imported.textContent='';
  }
  function equityNotice(msg,persistent){
    clearTimeout(equityToastTimer);
    var el=document.getElementById('lbab-equity-status');if(el)el.textContent=msg||'';
    if(!equityToast)return;
    equityToastText.textContent=msg||'';equityToast.hidden=!msg;
    if(msg){
      placeEquityNotice();
      if(!persistent)equityToastTimer=setTimeout(function expire(){
        if(equityToast.contains(document.activeElement))equityToastTimer=setTimeout(expire,1000);
        else clearEquityNotice();
      },4000);
    }
  }
  function equityColour(){
    ['soft','gray','prot','deut','trit','invert'].forEach(function(c){
      document.documentElement.classList.toggle('lbab-cf-'+c,!equityPaused&&panel.hidden&&!root.hasAttribute('data-edge-tab')&&prefs.colour===c&&prefs.contrastTheme==='off');
    });
  }
  function equitySync(){syncMobileNav();
    equityColour();
    var u=panel.querySelector('[data-equity-undo]'), b=panel.querySelector('[data-equity-pause]');
    if(u)u.disabled=equityPaused||!equityHistory.length;
    if(b){
      b.setAttribute('aria-pressed',String(equityPaused));
      var full=equityPaused?(i18n.equityResume||'Resume on this site'):(i18n.equityPause||'Pause on this site');
      var label=b.querySelector('.lbab-inline-label');
      if(label)label.textContent=equityPaused?(i18n.resume||'Resume'):(i18n.pause||'Pause');
      else b.textContent=full;
      b.setAttribute('aria-label',full);
      b.title=full;
    }
    var note=document.getElementById('lbab-equity-colour-note');
    if(note)note.hidden=equityPaused||prefs.colour==='off';
  }
  function resetGroup(){
    if(inlineSpeechMarker&&inlineSpeech){
      inlineSpeechMarker.replaceWith(inlineSpeech);
      inlineSpeech=null;
      inlineSpeechMarker=null;
    }
    detailMoved.forEach(function(m){
      m[1].replaceWith(m[0]);
    });
    detailMoved=[];
    if(detailGrid){
      detailGrid.remove();
      detailGrid=null;
    }detailChanges.forEach(function(c){
      c[0].hidden=c[1];
    });
    detailChanges=[];
    panel.removeAttribute('data-detail-category');
    if(!toolsPane)return;
    toolsPane.querySelectorAll('.lbab-group,.lbab-section').forEach(function(n){
      n.hidden=false;
    });
  }
  function equityShowLegacy(name){
    if(!home)return;
    home.hidden=true;pausedView.hidden=true;if(passport)passport.hidden=true;resetGroup();
    panel.dataset.equityView='detail';if(dockBack)dockBack.hidden=false;
  }

  // 0.9.23: independent location, visibility and navigation. Legacy controls remain intact.
  var routeKey=(config.lab?'dtp_lab_':'')+'lbab-inline-route-v1';
  var workspaceTabs=null, layoutTab='location', layoutParts={}, forwardHistory=[], forwardButton=null, toolbarStyleKey=(config.lab?'dtp_lab_':'')+'lbab-toolbar-style-v1', toolbarStyle='vibrant', routeHistory=['home'], routeRendering=false, inlineNav=null, inlineMain=null, inlineGear=null, inlineBrand=null, inlineStatus=null;
  var routeViews=[{}], forwardViews=[], builderViewState=null;
  var workspaceAll=null,workspaceForMe=null,workspaceProfiles=null,workspaceClose=null,fullHeader=null,fullLead=null,fullActions=null;
  var mainCards=null, quickRow=null, shortcutPane=null, routeSettings=null, inlineBody=null, drawerNav=null, sideBrand=null;
  var workspace=null, workspaceGrid=null, workspaceHeader=null, workspaceTitle=null, workspaceDesc=null, workspaceSearch=null, workspaceTools=null, workspacePersonal=null, workspaceFullButton=null, workspaceFull=false, fullInert=[], fullObserver=null, densityKey=(config.lab?'dtp_lab_':'')+'lbab-workspace-density-v1';
  var panelModeKey=(config.lab?'dtp_lab_':'')+'lbab-panel-mode-v1';
  var panelMode=read(panelModeKey);
  if(['four','five','eight','full'].indexOf(panelMode)<0){
    panelMode='five';
    write(panelModeKey,panelMode);
  }
  var dashboard=null,dashboardCards=null,dashboardExtras=null,dashboardQuick=null,dashboardHint=null,modeSelects=[];
  var density=read(densityKey);if(['simple','standard','detailed'].indexOf(density)<0)density='standard';
  function w(key,fallback){return i18n[key]||fallback;}
  var wsGroups={
    see:['wsSee','See clearly','wsShortSee','See'],
    understand:['wsReading','Read & understand','wsShortRead','Read'],
    hearing:['wsHear','Hearing & captions','wsShortHear','Hear'],
    calm:['wsCalm','Calm & focus','wsShortCalm','Focus'],
    interact:['wsInteract','Easy interaction','wsShortInteract','Interact']
  };
  function groupTitle(key){var g=wsGroups[key];return g?w(g[0],g[1]):'';}
  function wsIcon(name){
    var paths={
      see:'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
      understand:'M3 4h6a3 3 0 0 1 3 3v13a3 3 0 0 0-3-3H3z M21 4h-6a3 3 0 0 0-3 3v13a3 3 0 0 1 3-3h6z',
      hearing:'M7 10a5 5 0 1 1 10 0c0 4-5 4-5 8a3 3 0 0 1-6 0 M10 10a2 2 0 1 1 4 0',
      calm:'M3 12h18 M12 3v18 M5 5l4 4 M19 19l-4-4 M19 5l-4 4 M5 19l4-4',
      interact:'M5 3l14 11-7 1-3 6z',
      navigator:'M4 5h16M4 12h16M4 19h16 M7 3v4 M12 10v4 M17 17v4',
      notes:'M5 3h11l3 3v15H5z M16 3v4h3 M8 11h8 M8 15h8 M8 18h5',
      search:'M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12 M15 15l6 6',
      layout:'M3 4h18v16H3z M3 9h18 M9 9v11',
      personal:'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M4 21a8 8 0 0 1 16 0',
      profiles:'M8 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6 M2 19v-2a6 6 0 0 1 12 0v2 M16 5a3 3 0 0 1 0 6 M17 13a5 5 0 0 1 5 5v1',
      spark:'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z'
    };
    var ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('width','22');
    svg.setAttribute('height','22');
    svg.setAttribute('fill','none');
    svg.setAttribute('stroke','currentColor');
    svg.setAttribute('stroke-width','1.8');
    svg.setAttribute('stroke-linejoin','round');
    svg.setAttribute('stroke-linecap','round');
    svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',paths[name]||paths.layout);
    svg.appendChild(path);
    return svg;
  }
  function wsDockIcon(d){
    var ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    function rect(x,y,w,h,fill){
      var r=document.createElementNS(ns,'rect');
      Object.entries({
        x:x,
        y:y,
        width:w,
        height:h,
        rx:1.5,
        fill:fill,
        stroke:'currentColor',
        'stroke-width':1.4
      }).forEach(function(a){
        r.setAttribute(a[0],a[1]);
      });
      svg.append(r);
    }rect(2,3,20,18,'none');
    var b={
      top:[4,5,16,4],
      bottom:[4,15,16,4],
      left:[4,5,5,14],
      right:[15,5,5,14],
      floating:[7,8,10,8]
    }[d];
    rect(b[0],b[1],b[2],b[3],'currentColor');
    return svg;
  }
  function wsButton(text,cls,fn){
    var b=document.createElement('button');
    b.type='button';
    b.className=cls;
    b.textContent=text;
    if(fn)b.addEventListener('click',fn);
    return b;
  }
  function wsText(tag,cls,text){
    var el=document.createElement(tag);
    el.className=cls;
    el.textContent=text;
    return el;
  }
  function wsCard(title,desc,key){
    var a=document.createElement('article');
    a.className='lbab-ws-card lbab-content-tile';
    a.dataset.contentAccent=key;
    a.dataset.wsSearch=(title+' '+desc).toLocaleLowerCase();
    var lead=document.createElement('div');
    lead.className='lbab-ws-cardhead';
    lead.append(wsIcon(key),wsText('h4','lbab-ws-title',title));
    a.append(lead,wsText('p','lbab-ws-description',desc));
    return a;
  }
  function wsLink(title,desc,r,key,container){
    if(!validRoute(r))return;
    var a=wsCard(title,desc,key);
    var b=wsButton(w('wsOpen','Open')+' →','lbab-ws-control',function(){
      routeTo(r);
    });
    b.setAttribute('aria-label',w('wsOpen','Open')+' '+title);
    b.dataset.wsRoute=r;
    a.append(b);
    container.append(a);
  }
  function wsAction(action,key,container){
    var src=sourceButton(action);if(!src)return;
    var title=choiceLabel(action)||src.textContent.trim();
    var help=document.getElementById('lbab-help-'+action);
    var desc=help?help.textContent.trim():w('wsSpeechDesc','Listen to text and control playback.');
    var a=wsCard(title,desc,key);
    var originalIcon=src.querySelector('svg');
    if(originalIcon)a.querySelector('.lbab-ws-cardhead svg').replaceWith(originalIcon.cloneNode(true));
    var b=wsButton(title,'lbab-ws-control',function(){
      if(!equityPaused&&!src.disabled){
        src.click();
        syncWorkspace();
      }
    });
    b.dataset.wsAction=action;b.setAttribute('aria-label',title);a.append(b);container.append(a);
    if(src.hasAttribute('aria-pressed')){
      a.classList.add('lbab-compact-option');
      b.classList.add('lbab-compact-switch');
    }
  }
  function wsSize(container){
    var a=wsCard(scaleOutput.closest('.lbab-scale-row').previousElementSibling.textContent.trim(),w('wsSizeDesc','Increase or decrease the size of page text.'),'see');
    var row=document.createElement('div');row.className='lbab-ws-scale';
    ['smaller','larger'].forEach(function(action,i){
      if(i){
        var o=wsText('output','lbab-ws-size',prefs.size+'%');
        row.append(o);
      }
      var b=wsButton(i?'A+':'A−','lbab-ws-control',function(){
        var src=sourceButton(action);
        if(src&&!src.disabled)src.click();
        syncWorkspace();
      });
      b.dataset.wsAction=action;
      b.setAttribute('aria-label',sourceButton(action).getAttribute('aria-label'));
      row.append(b);
    });
    a.append(row);container.append(a);
  }
  function wsQuick(container){
    var a=wsCard(w('wsQuick','Quick fix'),w('wsQuickDesc','Keep text at least 120% and add line spacing. Larger text and existing font choices are kept.'),'spark');
    a.classList.add('lbab-ws-quickfix');
    var b=wsButton(w('wsApply','Apply quick fix'),'lbab-ws-control',function(){
      if(equityPaused)return;
      if(prefs.size>=120&&prefs.spacing)return;
      prefs.size=Math.max(prefs.size,120);
      prefs.spacing=true;
      pageStart='';
      markEdited();
      updatePreferences();
      equityNotice(w('wsApplied','Quick fix applied. You can undo this change.'));
    });
    b.dataset.wsQuick='true';
    a.append(b);
    container.append(a);
  }
  function wsLabel(tab,fallback){
    var t=document.getElementById('lbab-tab-'+tab);
    return t?t.textContent.trim():fallback;
  }
  function syncWorkspace(){
    if(!workspaceGrid)return;
    if(mobileUI)dt457Sync();
    if(currentRoute()==='active'&&!equityPaused&&activeSignature!==activeStamp())wsActiveCards();
    panel.querySelectorAll('.lbab-ws-grid [data-ws-action]').forEach(function(b){
      var a=b.dataset.wsAction,src=sourceButton(a);
      if(!src)return;
      b.disabled=equityPaused||src.disabled||(a==='smaller'&&prefs.size<=100)||(a==='larger'&&prefs.size>=200);
      if(a==='speak-pause')b.textContent=src.querySelector('span').textContent;
      if(src.hasAttribute('aria-pressed')){
        var on=src.getAttribute('aria-pressed')==='true';
        b.setAttribute('aria-pressed',String(on));
        if(b.classList.contains('lbab-compact-switch')){
          var sw=wsText('span','lbab-switch','');
          sw.setAttribute('aria-hidden','true');
          b.replaceChildren(sw,wsText('span','lbab-switch-state',on?w('wsOn','On')+' ✓':w('wsOff','Off')));
        }else b.textContent=on?w('wsOn','On')+' ✓':w('wsOff','Off');
      }
    });
    panel.querySelectorAll('.lbab-ws-grid .lbab-ws-size').forEach(function(o){
      o.textContent=prefs.size+'%';
    });
    panel.querySelectorAll('.lbab-ws-grid [data-ws-quick]').forEach(function(b){
      var on=prefs.size>=120&&prefs.spacing;
      b.setAttribute('aria-pressed',String(on));
      b.textContent=on?w('wsOn','On')+' ✓':w('wsApply','Apply quick fix');
    });
  }
  function wsReadAloud(container,key){
    // One card for listening: Read and Stop side by side. Audio only starts when the visitor presses Read.
    if(!sourceButton('speak'))return;
    var a=wsCard(w('wsReadAloud','Read aloud'),w('wsSpeechDesc','Listen to text and control playback.'),key);
    if(container===workspaceGrid&&currentRoute()==='group:understand'){
      var speech=toolsPane.querySelector('#lbab-speech');
      if(speech){
        inlineSpeechMarker=document.createComment('inline-speech-home');speech.before(inlineSpeechMarker);
        inlineSpeech=speech;speech.open=true;speech.hidden=false;
        a.classList.add('lbab-ws-read-player');a.append(speech);container.append(a);return;
      }
    }
    var row=document.createElement('div');
    row.className='lbab-ws-pair';
    row.setAttribute('role','group');
    row.setAttribute('aria-label',w('wsReadAloud','Read aloud'));
    [['speak',w('wsRead','Read')],['speak-pause',w('pause','Pause')],['speak-stop',w('wsStop','Stop')]].forEach(function(p){
      var src=sourceButton(p[0]);if(!src)return;
      var b=wsButton(p[1],'lbab-ws-control',function(){
        if(!equityPaused&&!src.disabled){
          src.click();
          syncWorkspace();
        }
      });
      b.dataset.wsAction=p[0];b.setAttribute('aria-label',p[1]);row.append(b);
    });
    a.append(row);
    container.append(a);
  }

  // 0.9.45.7: mobile presentation only. Existing preference keys and handlers.
  var dt457SizingKey='size', dt457SizingRefresh=null;
  var dt457Sizing={
    size:['dt45TextSize','Font size',100,200,10,100,'%'],
    pageLine:['dt45Line','Line spacing',1.2,2.5,.1,1.5,'×'],
    pageWord:['dt45Word','Word spacing',0,.5,.05,0,' em'],
    pageLetter:['dt45Letter','Letter spacing',0,.2,.02,0,' em']
  };
  function dt457Sync(){
    if(!workspaceGrid||!mobileUI)return;
    workspaceGrid.querySelectorAll('[data-dt457-action]').forEach(function(b){
      var src=sourceButton(b.dataset.dt457Action);if(!src)return;
      var on=src.getAttribute('aria-pressed')==='true';
      b.setAttribute('aria-checked',String(on));b.disabled=equityPaused||src.disabled;
      b.querySelector('.dt457-state').textContent=on?w('wsOn','On').toUpperCase():w('wsOff','Off').toUpperCase();
    });
    if(dt457SizingRefresh&&workspaceGrid.querySelector('.dt457-sizing'))dt457SizingRefresh();
  }
  function dt457TextSizing(container){
    var a=document.createElement('section');a.className='dt457-sizing';
    a.append(wsText('h4','','Text sizing'));
    var choices=document.createElement('div');choices.className='dt457-sizing-tabs';
    choices.setAttribute('role','group');choices.setAttribute('aria-label','Text sizing');
    var range=document.createElement('input');range.type='range';range.id='dt457-text-range';
    var minus=wsButton('−','dt457-step',function(){change(Number(range.value)-Number(range.step));});
    var plus=wsButton('+','dt457-step',function(){change(Number(range.value)+Number(range.step));});
    var row=document.createElement('div');row.className='dt457-range-row';row.append(minus,range,plus);
    var output=wsText('output','','');output.htmlFor=range.id;
    var reset=wsButton(w('dt45Original','Reset'),'dt457-reset',function(){
      var k=dt457SizingKey;if(equityPaused)return;
      prefs[k]=defaults[k];if(k==='pageLine')prefs.spacing=false;
      if(k==='pageWord'||k==='pageLetter')prefs.textspacing=false;
      pageStart='';markEdited();updatePreferences();refresh();
    });reset.textContent='Reset';
    var foot=document.createElement('div');foot.className='dt457-range-foot';foot.append(output,reset);
    Object.keys(dt457Sizing).forEach(function(k){var spec=dt457Sizing[k];
      var b=wsButton(w(spec[0],spec[1]),'dt457-sizing-tab',function(){dt457SizingKey=k;refresh();});
      b.dataset.dt457Size=k;choices.append(b);
    });
    function change(v){
      if(equityPaused)return;var k=dt457SizingKey, spec=dt457Sizing[k];
      prefs[k]=Number(clamp(v,spec[2],spec[3]).toFixed(2));
      if(k==='pageLine')prefs.spacing=false;if(k==='pageWord'||k==='pageLetter')prefs.textspacing=false;
      pageStart='';markEdited();updatePreferences();refresh();
    }
    function refresh(){
      var k=dt457SizingKey,spec=dt457Sizing[k],val=prefs[k],label=w(spec[0],spec[1]);
      choices.querySelectorAll('button').forEach(function(b){
        b.setAttribute('aria-pressed',String(b.dataset.dt457Size===k));
      });
      range.min=spec[2];range.max=spec[3];range.step=spec[4];range.value=k==='pageLine'&&val===0?spec[5]:val;
      range.setAttribute('aria-label',label);
      var value=k==='pageLine'&&val===0?w('dt45Original','Original'):(k==='size'?val:val.toFixed(k==='pageLine'?1:2))+spec[6];
      range.setAttribute('aria-valuetext',value);
      minus.setAttribute('aria-label','Decrease '+label);plus.setAttribute('aria-label','Increase '+label);
      reset.setAttribute('aria-label','Reset '+label);
      minus.disabled=equityPaused||Number(range.value)<=spec[2];
      plus.disabled=equityPaused||Number(range.value)>=spec[3];
      range.disabled=reset.disabled=equityPaused;output.textContent=value;
    }
    range.addEventListener('input',function(){change(Number(range.value));});
    a.append(choices,row,foot);container.append(a);dt457SizingRefresh=refresh;refresh();
  }
  function dt457Tile(action,key,container){
    var src=sourceButton(action);if(!src)return;
    if(!src.hasAttribute('aria-pressed')){wsAction(action,key,container);return;}
    var title=choiceLabel(action)||src.textContent.trim(),help=document.getElementById('lbab-help-'+action);
    var b=wsButton('','dt457-tile',function(){if(!equityPaused&&!src.disabled){src.click();dt457Sync();}});
    b.dataset.dt457Action=action;b.setAttribute('role','switch');b.setAttribute('aria-label',title);
    if(help)b.setAttribute('aria-describedby',help.id);
    var ico=src.querySelector('svg');
    b.append(ico?ico.cloneNode(true):wsIcon(key),wsText('span','dt457-tool-name',title),wsText('span','dt457-state',''));
    container.append(b);
  }
  function dt457Link(title,r,key,container){
    if(!validRoute(r))return;
    var b=wsButton('','dt457-link',function(){routeTo(r);});b.dataset.dt457Route=r;
    b.append(wsIcon(r==='section:nav'?'navigator':r==='section:notes'?'notes':key),wsText('span',r==='section:notes'?'dt-notes-mobile-label':'',title),dt458Arrow('right','dt457-link-arrow'));
    if(r==='section:notes')b.setAttribute('data-dt-notes-shortcut','');
    container.append(b);
  }
  function dt457Move(selector,container){
    // Move real supplementary controls; resetGroup restores their original DOM slots.
    var el=toolsPane.querySelector(selector);if(!el)return;
    var marker=document.createComment('mobile original control');
    el.before(marker);
    detailMoved.push([el,marker]);
    container.append(el);
  }
  function dt457Group(key,container){
    var actions={
      see:['contrast','font','zoom','spacing','center','textspacing','darktext','mono','align','grayscale'],
      understand:['guide','localvoice','follow','clickread','imagereader'],
      hearing:['captions','soundalert','mute','stopauto'],
      calm:['motion','calm','mask','images'],
      interact:['bigtargets','focus','underline','cursor','highlight']
    };
    dt457SizingRefresh=null;
    if(key==='see')dt457TextSizing(container);
    if(key==='understand')wsReadAloud(container,key);
    (actions[key]||[]).forEach(function(a){dt457Tile(a,key,container);});
    if(key==='see'){
      ['.lbab-contrast-label','.lbab-contrast-grid','.lbab-colour-label','.lbab-colour-grid'].forEach(function(q){
        dt457Move(q,container);
      });
      dt457Link(w('dt45Typography','Typography Studio'),'typography',key,container);
      dt457Link(w('dt45WebsiteColours','Website Colour Studio'),'website-colours',key,container);
    }
    if(key==='understand'){
      dt457Move('.lbab-guide-settings',container);
      dt457Link(wsLabel('dictionary','Dictionary'),'tab:dictionary',key,container);
      dt457Link(w('wsReadingView','Reading view'),'tab:studios',key,container);
      dt457Link(notesLabel(),'section:notes',key,container);
    }
    if(key==='hearing')hearingCards(container);
    if(key==='interact')['nav','notes'].forEach(function(n){
      var el=document.getElementById('lbab-section-'+n);
      if(el)dt457Link(el.textContent.trim(),'section:'+n,key,container);
    });
  }

  // 0.9.46 advanced hearing cards share the existing workspace and preferences.
  function refreshHearingViews(){
    hearingViews=hearingViews.filter(function(v){
      return v.el.isConnected;
    });
    hearingViews.forEach(function(v){
      v.refresh();
    });
  }
  function hearingChange(k,v){
    if(equityPaused)return;
    var captionSetting=['captionLanguage','captionSize','captionTheme'].includes(k),enable=captionSetting&&!prefs.captions;
    if(enable&&k!=='captionLanguage'){
      var nativeLang=nativeCaptionLanguage(pageMedia());
      if(nativeLang)prefs.captionLanguage=nativeLang;
    }
    if(k==='captionLanguage')capForceLanguage=true;
    prefs[k]=v;if(enable)prefs.captions=true;
    pageStart='';markEdited();updatePreferences();
    if(enable)equityNotice(w('hearCaptionsTurnedOn','Captions turned on'));
  }
  function enableNativeCaptions(){
    if(equityPaused||prefs.captions)return;
    var nativeLang=nativeCaptionLanguage(pageMedia());if(nativeLang)prefs.captionLanguage=nativeLang;
    prefs.captions=true;
    pageStart='';
    markEdited();
    updatePreferences();
    equityNotice(w('hearCaptionsTurnedOn','Captions turned on'));
  }
  function hearingOption(select,value,label){
    var o=document.createElement('option');
    o.value=value;
    o.textContent=label;
    select.append(o);
  }
  function hearingSelect(card,label,key,choices){
    var l=wsText('label','dt-hearing-label',label),s=document.createElement('select');
    s.dataset.hearingPref=key;
    s.setAttribute('aria-label',label);
    choices.forEach(function(a){
      hearingOption(s,a[0],a[1]);
    });
    l.append(s);
    card.append(l);
    s.addEventListener('change',function(){
      hearingChange(key,typeof defaults[key]==='number'?Number(s.value):s.value);
    });
    return s;
  }
  function hearingName(m,i){
    return (m.getAttribute('aria-label')||m.getAttribute('title')||(m.closest('figure')&&m.closest('figure').querySelector('figcaption')||{}).textContent||((m.tagName==='VIDEO'?w('hearVideo','Video'):w('hearAudio','Audio'))+' '+(i+1))).trim().slice(0,120);
  }
  function hearingTrackName(t){
    return (t.label||t.language||w('hearUnknownLanguage','Unknown language'))+(t.label&&t.language?' ('+t.language+')':'');
  }
  function hearingTime(t){
    var sec=Math.max(0,Math.floor(t));
    return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
  }
  function hearingCard(container,title,desc,id){
    var card=wsCard(title,desc,'hearing');
    card.classList.add('dt-hearing-card');
    card.dataset.hearingCard=id;
    container.append(card);
    return card;
  }
  function hearingCards(container){
    var cap=hearingCard(container,w('hearLanguage','Caption language'),w('hearLanguageDesc','Choose an existing caption or subtitle language. Missing captions cannot be created.'),'language');
    var lang=hearingSelect(cap,w('hearLanguage','Caption language'),'captionLanguage',[]),capStatus=wsText('p','dt-hearing-status','');
    cap.append(capStatus);
    var nativeNotice=wsText('div','dt-hearing-native-notice',''),nativeText=wsText('p','dt-hearing-status',w('hearNativeCaptionNotice','This video is showing its own default captions. Turn on Show captions to choose language and style.'));
    nativeText.setAttribute('role','status');
    var nativeEnable=wsButton(w('hearEnableCaptions','Turn on Show captions'),'lbab-ws-control',function(){
      enableNativeCaptions();
      if(lang.isConnected)lang.focus({
        preventScroll:false
      });
    });
    nativeNotice.append(nativeText,nativeEnable);nativeNotice.hidden=true;
    if(currentRoute()==='group:hearing')container.prepend(nativeNotice);
    else container.insertBefore(nativeNotice,cap);
    var appearance=hearingCard(container,w('hearAppearance','Caption appearance'),w('hearAppearanceDesc','For native video captions where the browser supports styling.'),'appearance');
    var size=hearingSelect(appearance,w('hearSize','Caption size'),'captionSize',[[100,'100%'],[135,'135%'],[175,'175%'],[200,'200%']]);
    var theme=hearingSelect(appearance,w('hearColour','Caption colours'),'captionTheme',[['dark',w('hearDark','White on black')],['light',w('hearLight','Black on white')],['yellow',w('hearYellow','Yellow on black')]]);
    var preview=wsText('p','dt-hearing-preview',w('hearPreview','Caption preview'));
    preview.setAttribute('aria-hidden','true');
    appearance.append(preview);
    appearance.append(wsButton(w('hearResetAppearance','Reset caption appearance'),'lbab-ws-control',function(){
      if(equityPaused)return;
      var enable=!prefs.captions;
      if(enable){
        var nativeLang=nativeCaptionLanguage(pageMedia());
        if(nativeLang)prefs.captionLanguage=nativeLang;
        prefs.captions=true;
      }prefs.captionSize=defaults.captionSize;
      prefs.captionTheme=defaults.captionTheme;
      pageStart='';
      markEdited();
      updatePreferences();
      if(enable)equityNotice(w('hearCaptionsTurnedOn','Captions turned on'));
    }));
    var volume=hearingCard(container,w('hearVolume','Media volume'),w('hearVolumeDesc','Adjust native media on this site. Some devices, including iPhone, may use system volume instead.'),'volume');
    var rangeLabel=wsText('label','dt-hearing-label',w('hearVolume','Media volume')), range=document.createElement('input');
    range.type='range';
    range.min='0';
    range.max='100';
    range.step='5';
    range.setAttribute('aria-label',w('hearVolume','Media volume'));
    range.dataset.hearingVolume='';
    rangeLabel.append(range);
    volume.append(rangeLabel);
    var out=wsText('output','dt-hearing-status','');
    volume.append(out);
    range.addEventListener('input',function(){
      out.textContent=range.value+'%';
    });
    range.addEventListener('change',function(){
      hearingChange('hearingVolume',Number(range.value));
    });
    volume.append(wsButton(w('hearResetVolume','Use original volume'),'lbab-ws-control',function(){
      hearingChange('hearingVolume',-1);
    }));
    var overview=hearingCard(container,w('hearOverview','Media overview'),w('hearOverviewDesc','Find audio and video on this page. Embedded players may need their own controls.'),'overview');
    var list=wsText('div','dt-hearing-list',''),mediaLabel=wsText('label','dt-hearing-label',w('hearChooseMedia','Choose media')),mediaSelect=document.createElement('select');
    mediaSelect.setAttribute('aria-label',w('hearChooseMedia','Choose media'));
    mediaLabel.append(mediaSelect);
    overview.append(mediaLabel,list);
    var controls=wsText('div','dt-hearing-buttons',''),play=wsButton(w('hearPlay','Play media'),'lbab-ws-control',function(){
      var m=chosen();
      if(!m||equityPaused)return;
      explicitPlay.add(m);
      try{
        var res=m.play();
        if(res&&res.catch)res.catch(function(){
          explicitPlay.delete(m);
          list.textContent=w('hearPlayError','Playback could not start. Use the media player controls.');
        });
      }catch(e){
        explicitPlay.delete(m);
      }
    }),pause=wsButton(w('hearPause','Pause media'),'lbab-ws-control',function(){
      var m=chosen();
      if(m&&!equityPaused)m.pause();
    });
    controls.append(play,pause);
    overview.append(controls);
    var embedded=wsText('p','dt-hearing-status','');overview.append(embedded);
    overview.append(wsButton(w('hearRefresh','Refresh media list'),'lbab-ws-control',function(){
      scheduleMedia();
    }));
    var transcript=hearingCard(container,w('hearTranscript','Transcript viewer'),w('hearTranscriptDesc','Read text already supplied as captions or subtitles. No automatic transcription.'),'transcript');
    var trackLabel=wsText('label','dt-hearing-label',w('hearChooseTrack','Choose caption track')),trackSelect=document.createElement('select');
    trackSelect.setAttribute('aria-label',w('hearChooseTrack','Choose caption track'));
    trackLabel.append(trackSelect);
    transcript.append(trackLabel);
    var transcriptText=wsText('div','dt-hearing-transcript','');
    transcriptText.setAttribute('tabindex','0');
    transcriptText.setAttribute('aria-label',w('hearTranscript','Transcript viewer'));
    transcriptText.hidden=true;
    var notice=wsText('p','dt-hearing-status','');notice.setAttribute('role','status');
    var load=wsButton(w('hearLoad','Show transcript'),'lbab-ws-control',loadTranscript);
    transcript.append(load,notice,transcriptText);
    var medias=[],tracks=[],selected=null,selectedTrack=null,signature='',trackSignature='',langSignature='',generation=0,cleanup=null;
    function chosen(){return medias[Number(mediaSelect.value)]||null;}
    function stopLoad(){generation++;if(cleanup){cleanup();cleanup=null;}}
    function clearTranscript(){
      stopLoad();
      transcriptText.replaceChildren();
      transcriptText.hidden=true;
      notice.textContent='';
    }
    function selectTracks(){
      var m=chosen(), ts=m?captionTracks(m):[];
      var stamp=JSON.stringify(ts.map(function(t){
        return [t.label,t.language,t.kind];
      }));
      if(selected!==m||stamp!==trackSignature||ts.some(function(t,i){
        return tracks[i]!==t;
      })){
      clearTranscript();
        selected=m;
        trackSignature=stamp;
        tracks=ts;
        trackSelect.replaceChildren();
        tracks.forEach(function(t,i){
          hearingOption(trackSelect,String(i),hearingTrackName(t));
        });
        selectedTrack=tracks[0]||null;

      }trackSelect.disabled=!tracks.length;
      load.disabled=!tracks.length;
      if(!tracks.length)notice.textContent=w('hearNoSelectedTracks','No caption or subtitle track for the selected media.');
    }
    function loadTranscript(){
      clearTranscript();var m=chosen(), t=tracks[Number(trackSelect.value)];if(!m||!t||equityPaused)return;
      var token=generation,prev=t.mode,changed=prev==='disabled',elapsed=0,timer=0;
      if(changed){
        transcriptModes.set(t,capPrev.has(t)?capPrev.get(t):prev);
        try{
          t.mode='hidden';
        }catch(e){
          transcriptModes.delete(t);
          notice.textContent=w('hearUnavailable','Transcript unavailable.');
          return;
        }
      }
      cleanup=function(){
        clearTimeout(timer);
        if(changed){
          var original=transcriptModes.get(t);
          transcriptModes.delete(t);
          if(t.mode==='hidden')t.mode=capPrev.has(t)?'disabled':original;
        }
      };
      notice.textContent=w('hearLoading','Loading existing captions…');
      function finish(msg){if(cleanup){cleanup();cleanup=null;}notice.textContent=msg;}
      function readCues(){
        if(token!==generation||!transcript.isConnected||panel.hidden){
          if(token===generation)stopLoad();
          return;
        }
        var cues;try{cues=t.cues;}catch(e){finish(w('hearUnavailable','Transcript unavailable.'));return;}
        if(cues&&cues.length){
          var frag=document.createDocumentFragment();
          Array.from(cues).slice(0,2000).forEach(function(c){
            var line=wsText('p','dt-hearing-cue',''),time=wsText('span','dt-hearing-time',hearingTime(c.startTime)),text=wsText('span','dt-hearing-cue-text','');
          // Native VTTCue parses WebVTT markup. Text only, never insert track HTML.
          try{
              text.textContent=c.getCueAsHTML?c.getCueAsHTML().textContent:String(c.text||'');
            }catch(e){
              text.textContent=String(c.text||'');
            }
          if(t.language)text.lang=t.language;
            text.dir='auto';
            line.append(time,text);
            frag.append(line);
          });
          transcriptText.replaceChildren(frag);
          transcriptText.hidden=false;
          finish(cues.length>2000?w('hearLimit','Showing the first 2,000 captions.'):w('hearReady','Transcript ready.'));
          return;
        }
        var trackEl=Array.from(m.querySelectorAll('track')).find(function(el){return el.track===t;});
        if(elapsed>=10000||(trackEl&&trackEl.readyState===3)||(trackEl&&trackEl.readyState===2)){
          finish(w('hearUnavailable','No readable captions found for this track.'));
          return;
        }
        elapsed+=200;timer=setTimeout(readCues,200);
      }readCues();
    }
    mediaSelect.addEventListener('change',function(){
      selectTracks();
      refresh();
    });
    trackSelect.addEventListener('change',clearTranscript);
    function refresh(){
      var items=pageMedia(),newSignature=JSON.stringify(items.map(hearingName)),old=chosen();
      if(newSignature!==signature||items.length!==medias.length||items.some(function(m,i){
        return medias[i]!==m;
      })){
        signature=newSignature;
        medias=items;
        mediaSelect.replaceChildren();
        medias.forEach(function(m,i){
          hearingOption(mediaSelect,String(i),hearingName(m,i));
        });
        if(medias.includes(old))mediaSelect.value=String(medias.indexOf(old));
      }
      mediaSelect.disabled=!medias.length;var m=chosen();selectTracks();
      list.textContent=m?(m.paused?w('hearPaused','Paused'):w('hearPlaying','Playing'))+' · '+(m.muted?w('hearMuted','Muted'):Math.round(m.volume*100)+'%')+' · '+captionTracks(m).length+' '+w('hearTracks','caption tracks'):w('hearNoMedia','No native audio or video on this page.');
      play.disabled=!m||!m.paused;
      pause.disabled=!m||m.paused;
      var frames=Array.from(document.querySelectorAll('iframe[src]')).filter(function(el){
        return !el.closest('#lbab-root,.dtr,[data-lbab-ignore]')&&/youtube(?:-nocookie)?\.com|player\.vimeo\.com/i.test(el.getAttribute('src')||'');
      });
      embedded.textContent=frames.length?w('hearEmbedded','Embedded YouTube/Vimeo players found. Use their own controls; they will not be reloaded.'):'';
      var langs=new Map();
      items.forEach(function(m){
        captionTracks(m).forEach(function(t){
          var code=trackLanguage(t);
          if(code&&/^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/.test(code)&&!langs.has(code))langs.set(code,hearingTrackName(t));
        });
      });
      if(prefs.captionLanguage!=='auto'&&!langs.has(prefs.captionLanguage))langs.set(prefs.captionLanguage,prefs.captionLanguage+' · '+w('hearNotOnPage','Not on this page'));
      var stamp=JSON.stringify(Array.from(langs));
      if(stamp!==langSignature||!lang.options.length){
        langSignature=stamp;
        lang.replaceChildren();
        hearingOption(lang,'auto',w('hearAuto','Auto (page language)'));
        langs.forEach(function(label,code){
          hearingOption(lang,code,label);
        });
      }
      var nativeShowing=items.some(function(m){
        return showingTracks(m).length>0;
      }),nativeLang=nativeCaptionLanguage(items);
      var nativeOverride=items.some(function(m){return capOverrides.has(m);});
      lang.value=(!prefs.captions||nativeOverride)&&nativeLang?nativeLang:prefs.captionLanguage;
      nativeNotice.hidden=prefs.captions||!nativeShowing;
      capStatus.textContent=items.some(function(m){
        return captionTracks(m).length;
      })?(prefs.captions?w('hearCaptionOn','Captions are enabled where available.'):w('hearCaptionOff','Turn on Show captions to apply these settings.')):w('hearNoCaptions','No native caption tracks found.');
      if(!prefs.captions&&!nativeNotice.hidden)capStatus.textContent='';
      // 0.9.48 RC2: the native caption notice above already gives this instruction.
      if(prefs.captions&&nativeOverride)capStatus.textContent=w('hearNativeCaptionChoice','A player’s own caption selection is active. Choose a language here to apply it to supported players.');
      capStatus.hidden=!capStatus.textContent;
      size.value=String(prefs.captionSize);
      theme.value=prefs.captionTheme;
      preview.dataset.captionTheme=prefs.captionTheme;
      preview.style.fontSize=(16*prefs.captionSize/100)+'px';
      if(document.activeElement!==range||prefs.hearingVolume<0){
        range.value=String(prefs.hearingVolume<0?100:prefs.hearingVolume);
        out.textContent=prefs.hearingVolume<0?w('hearOriginalVolume','Original media volume'):prefs.hearingVolume+'%';
      }
    }
    hearingViews.push({el:cap,refresh:refresh});refresh();
  }
  function wsGroupCards(key,container,all,seen){
    if(mobileUI&&container===workspaceGrid&&currentRoute()==='group:'+key){dt457Group(key,container);return;}
    // Desktop tabs are separate destinations; the shared speech engine stays intact.
    if(!mobileUI&&key==='understand'&&container===workspaceGrid&&currentRoute()==='group:understand'){
      wsReadAloud(container,key);
      return;
    }
    var list={
      see:['spacing','contrast','font','center','textspacing','darktext','mono','align','zoom'],
      understand:['speak','speak-stop','guide','follow','clickread','imagereader'],
      hearing:['captions','soundalert','mute','stopauto'],
      calm:['motion','calm','mask'],
      interact:['bigtargets','focus','underline','cursor','highlight']
    };
    var basics={see:3,understand:3,hearing:4,calm:3,interact:3};
    if(key==='see'){
      wsLink(w('dt45Typography','Typography Studio'),w('dt45TypographyDesc','Choose website fonts and text spacing.'),'typography','see',container);
      wsLink(w('dt45WebsiteColours','Website Colour Studio'),w('dt45WebsiteColoursDesc','Personalise page colours, headings and media.'),'website-colours','see',container);
      if(!all)wsQuick(container);
      wsSize(container);
    }
    var actions=list[key]||[];
    if(!all&&density==='simple')actions=actions.slice(0,basics[key]);
    else if(!all&&density==='standard')actions=actions.slice(0,Math.max(basics[key],5));
    actions.forEach(function(a){
      if(a==='speak-stop'||(!all&&key==='understand'&&inlineSpeech&&['follow','clickread','imagereader'].indexOf(a)!==-1))return;
      if(seen){if(seen[a])return;seen[a]=1;}
      if(a==='speak'){wsReadAloud(container,key);return;}
      wsAction(a,key,container);
    });
    if(key==='hearing')hearingCards(container);
    if(key==='understand'){
      if(!all)wsLink(notesLabel(),w('wsNoteDesc','Save and organise personal reading notes.'),'section:notes',key,container);
      wsLink(wsLabel('dictionary','Dictionary'),w('wsDictDesc','Find word meanings and examples.'),'tab:dictionary',key,container);
      wsLink(wsLabel('studios','Studios'),w('wsStudioDesc','Open specialised reading and learning studios.'),'tab:studios',key,container);
    }
    if(key==='interact'){
      ['nav','notes'].forEach(function(n){
        var el=document.getElementById('lbab-section-'+n);
        if(el)wsLink(el.textContent.trim(),w(n==='nav'?'wsNavDesc':'wsNoteDesc',n==='nav'?'Find headings, links and page sections.':'Save and organise personal reading notes.'),'section:'+n,key,container);
      });
    }
    // One "More controls" door per group. The all-tools catalogue already lists every control, so it has none.
    if(!all&&key!=='hearing')wsLink(w('dockExpand','More controls'),(key==='calm'?w('wsFocusMoreDesc','Find additional distraction controls.'):w('wsMoreDesc','See all controls in this category.')),'detail:'+key,key,container);
  }
  var activeSignature='';
  function activeKeys(){
    var active=bools.filter(function(a){return a==='contrast'?prefs.contrastTheme!=='off':prefs[a]===true;});
    if(prefs.size>100)active.unshift('size');
    if(prefs.hearingVolume>=0)active.push('hearingVolume');
    if(prefs.colour!=='off')active.push('colour');
    if(dtTypeActive())active.push('typography');
    if(dtColorActive())active.push('website-colours');
    return active;
  }
  function activeStamp(){
    return JSON.stringify([activeKeys(),prefs.size,prefs.contrastTheme,prefs.colour,prefs.hearingVolume,prefs.preset]);
  }
  function wsActiveCards(){
    var active=activeKeys();activeSignature=activeStamp();workspaceGrid.replaceChildren();
    var name=dt472Name();
    if(name){
      var pc=wsCard(name+' · '+w('active','Active'),'','personal');
      pc.classList.add('dt472-active-profile-card');
      var pb=wsButton(w('wsTurnOff','Turn off'),'lbab-ws-control',dt472RemoveActive);
      pb.dataset.dt472Off='active';
      pb.setAttribute('aria-label',w('dt47Remove','Turn off profile')+' · '+name);
      pb.disabled=equityPaused;
      pc.append(pb);
      workspaceGrid.append(pc);
    }
    if(!active.length){
      if(!name)workspaceGrid.append(wsText('p','lbab-ws-intro',w('wsNoActive','No active display changes.')));
      return;
    }
    function off(keys){
      if(equityPaused)return;
      keys.forEach(function(a){
        if(a==='size')prefs.size=100;
        else if(a==='colour')prefs.colour='off';
        else if(a==='hearingVolume')prefs.hearingVolume=-1;
        else if(a==='typography')dtReset(dtTypeKeys);
        else if(a==='website-colours')dtReset(dtColorKeys);
        else if(a==='contrast'){prefs.contrast=false;prefs.contrastTheme='off';}
        else if(bools.indexOf(a)!==-1){
          prefs[a]=false;
          if(a==='guide')prefs.guideManual=true;
          if(a==='motion')prefs.calm=false;
        }
      });
      pageStart='';markEdited();updatePreferences();
      equityNotice(w('wsActiveChanged','Display preferences updated. You can undo this change.'));
      renderRoute(true);
    }
    active.forEach(function(a){
      var title=a==='hearingVolume'?w('hearVolume','Media volume')+' · '+prefs.hearingVolume+'%':a==='typography'?w('dt45Typography','Typography Studio'):a==='website-colours'?w('dt45WebsiteColours','Website Colour Studio'):a==='size'?scaleOutput.closest('.lbab-scale-row').previousElementSibling.textContent.trim()+' · '+prefs.size+'%':a==='colour'?(document.getElementById('lbab-colour-label')||{}).textContent||'Colour adjustments':choiceLabel(a)||a;
      var card=wsCard(title,'','personal');
      var b=wsButton(w('wsTurnOff','Turn off'),'lbab-ws-control',function(){
        off([a]);
      });
      b.dataset.activeOff=a;
      b.setAttribute('aria-label',w('wsTurnOff','Turn off')+' '+title);
      card.append(b);
      workspaceGrid.append(card);
    });
    var all=wsCard(w('wsOffAll','Turn off all display changes'),w('wsActiveUndo','Your notes, privacy settings and panel layout stay unchanged.'),'personal');
    var b=wsButton(w('wsOffAll','Turn off all display changes'),'lbab-ws-control',function(){
      off(active);
    });
    b.dataset.activeOff='all';
    all.append(b);
    workspaceGrid.append(all);
  }
  function wsCatalog(){
    var seenActions={};
    Object.keys(wsGroups).forEach(function(key){
      wsGroupCards(key,workspaceGrid,true,seenActions);
    });
    var seen=new Set(Array.from(workspaceGrid.querySelectorAll('[data-ws-action]')).map(function(b){
      return b.dataset.wsAction;
    }));
    toolsPane.querySelectorAll('.lbab-choice[data-lbab-action]').forEach(function(b){
      var a=b.dataset.lbabAction;
      if(!seen.has(a)){
        seen.add(a);
        wsAction(a,'layout',workspaceGrid);
      }
    });
    var noteCard=workspaceGrid.querySelector('[data-ws-route="section:notes"]');
    if(noteCard){
      var card=noteCard.closest('.lbab-ws-card');
      card.dataset.wsSearch+=' notes notlar my notes';
      workspaceGrid.prepend(card);
    }
    wsLink(wsLabel('experience','Learning experiences'),w('wsLearnDesc','Explore reading and learning activities.'),'tab:experience','personal',workspaceGrid);
    wsLink(wsLabel('profiles','Profiles'),w('wsProfileDesc','Choose a ready-made set of preferences.'),'tab:profiles','personal',workspaceGrid);
    wsLink(wsLabel('tools','All tools'),w('wsAllDesc','Explore all display and reading controls.'),'tab:tools','layout',workspaceGrid);
    wsLink((document.getElementById('lbab-equity-passport-title')||{}).textContent||'Access Passport',w('wsPassportDesc','Move selected display preferences between compatible sites.'),'passport','personal',workspaceGrid);
  }
  function fullSync(active){
    if(!root.isConnected)return;
    if(active){
      if(!workspaceFull||panel.hidden)return;
      panel.setAttribute('aria-modal','true');
      root.dataset.workspaceFull='true';
      if(fullHeader){
        fullHeader.hidden=false;
        workspaceClose.hidden=false;
        if(workspaceClose.parentNode!==fullHeader)fullHeader.append(workspaceClose);
      }if(equityToast&&equityToast.parentNode!==panel)panel.appendChild(equityToast);
      function protect(){
        Array.from(document.body.children).forEach(function(el){
          if(el===root||el.matches('script,style,link')||el.inert)return;
          el.inert=true;
          fullInert.push(el);
        });
      }
      protect();
      if(!fullObserver&&window.MutationObserver){
        fullObserver=new MutationObserver(protect);
        fullObserver.observe(document.body,{
          childList:true
        });
      }
    }else{
      if(fullObserver){
        fullObserver.disconnect();
        fullObserver=null;
      }fullInert.forEach(function(el){
        if(el.inert)el.inert=false;
      });
      fullInert=[];
      panel.setAttribute('aria-modal','false');
      root.removeAttribute('data-workspace-full');
      if(fullHeader){
        fullHeader.hidden=true;
        workspaceClose.hidden=true;
        if(workspaceClose.parentNode!==fullLead)fullLead.append(workspaceClose);
      }if(equityToast&&equityToast.parentNode!==root)root.appendChild(equityToast);
    }
  }
  function setWorkspaceFull(on){
    if(mobileUI){
      mobileMode=on?'full':'half';
      root.dataset.dtMobileMode=mobileMode;
      mobileSave();
      syncMobileNav();
      return;
    }closeMovePicker(false);
    cancelMoveDrag();
    workspaceFull=!!on;
    fullSync(workspaceFull);
    renderRoute(false);
    syncEffects();
    if(!panel.hidden){
      placePanel();
      var t=panel.querySelector('#dt-panel-close');
      if(t)t.focus({
        preventScroll:true
      });
    }
  }

  // Presentation modes are independent of the tools, dock, density and full-screen state.
  function panelModeControl(){
    var label=wsText('label','lbab-mode-control',''), select=document.createElement('select');
    label.append(wsText('span','lbab-mode-label',w('wsPanelMode','Panel mode')));
    [['four','wsPanelFour','4 cards'],['five','wsPanelFive','5 cards'],['eight','wsPanelEight','8 cards'],['full','wsPanelFull','Full panel']].forEach(function(v){
      var o=document.createElement('option');o.value=v[0];o.textContent=w(v[1],v[2]);select.append(o);
    });
    select.className='lbab-mode-select';select.value=panelMode;modeSelects.push(select);
    select.addEventListener('change',function(){
      if(['four','five','eight','full'].indexOf(select.value)<0)return;
      panelMode=select.value;write(panelModeKey,panelMode);equityHome(false);
    });
    label.append(select);return label;
  }
  var myKey=(config.lab?'dtp_lab_':'')+'lbab-my-panel-v1';
  var myStored=read(myKey), myCreated=!!(myStored&&Array.isArray(myStored.ids)&&myStored.ids.length), myGrouped=!(myStored&&myStored.grouped===false), myName=w('wsMyPanel','My Panel'), myIds=['size','speak','guide'];
  var myCatalog={
    typography:['see','Typography Studio','typography'],
    'website-colours':['see','Website Colour Studio','website-colours'],
    size:['see','Text size'],
    spacing:['see'],
    contrast:['see'],
    font:['see'],
    center:['see'],
    textspacing:['see'],
    darktext:['see'],
    mono:['see'],
    align:['see'],
    zoom:['see'],
    speak:['understand','Read aloud'],
    guide:['understand'],
    follow:['understand'],
    clickread:['understand'],
    imagereader:['understand'],
    dictionary:['understand','Dictionary','tab:dictionary'],
    captions:['hearing'],
    soundalert:['hearing'],
    mute:['hearing'],
    stopauto:['hearing'],
    motion:['calm'],
    calm:['calm'],
    mask:['calm'],
    bigtargets:['interact'],
    focus:['interact'],
    underline:['interact'],
    cursor:['interact'],
    highlight:['interact']
  };
  function myAvailable(id){
    return Object.prototype.hasOwnProperty.call(myCatalog,id)&&(id==='size'?!!sourceButton('larger'):myCatalog[id][2]?validRoute(myCatalog[id][2]):!!sourceButton(id));
  }
  if(myStored&&typeof myStored==='object'){
    if(typeof myStored.name==='string'&&myStored.name.trim())myName=myStored.name.trim().slice(0,60);
    if(Array.isArray(myStored.ids))myIds=Array.from(new Set(myStored.ids.filter(function(id){
      return typeof id==='string'&&Object.prototype.hasOwnProperty.call(myCatalog,id);
    }))).slice(0,40);
  }
  var myListKey=(config.lab?'dtp_lab_':'')+'lbab-my-panels-v2', myPanels=read(myListKey), editingId=null, activePanelId=null;
  if(!Array.isArray(myPanels)){
    myPanels=myCreated?[{
      id:'legacy',
      name:myName,
      ids:myIds.slice(),
      grouped:myGrouped
    }]:[];
    write(myListKey,myPanels);
  }
  myPanels=myPanels.filter(function(p){
    return p&&typeof p.id==='string'&&typeof p.name==='string'&&Array.isArray(p.ids);
  });
  function persistPanels(){
    if(!write(myListKey,myPanels))equityNotice(w('wsMyStorage','Panel saved for this session only. Browser storage is unavailable.'));
  }
  function loadPersonal(p){
    myName=p.name;
    myIds=p.ids.filter(function(id){
      return Object.prototype.hasOwnProperty.call(myCatalog,id);
    });
    myGrouped=p.grouped!==false;
    myCreated=true;
  }
  function openBuilder(p){
    editingId=p?p.id:null;
    if(p)loadPersonal(p);
    else{
      myName='';
      myIds=[];
      myGrouped=true;
      myCreated=false;
    }routeTo('my-builder');
  }
  function personalList(container){
    myPanels.forEach(function(p){
      var card=wsCard(p.name,p.ids.length+' '+w('wsMySelected','tools selected'),'personal');
      card.append(wsButton(w('wsMyUse','Use panel'),'lbab-ws-control',function(){
        loadPersonal(p);
        activePanelId=p.id;
        routeTo('my-view');
      }),wsButton(w('wsMyEdit','Edit panel'),'lbab-ws-control',function(){
        openBuilder(p);
      }),wsButton(w('wsMyDuplicate','Duplicate'),'lbab-ws-control',function(){
        myPanels.push({
          id:newPanelId(),
          name:p.name+' (copy)',
          ids:p.ids.slice(),
          grouped:p.grouped
        });
        persistPanels();
        renderRoute(false);
      }),wsButton(w('wsMyDelete','Delete'),'lbab-ws-control',function(){
        if(!window.confirm(w('wsMyDeleteConfirm','Delete this saved panel?')))return;
        myPanels=myPanels.filter(function(x){
          return x.id!==p.id;
        });
        persistPanels();
        renderRoute(false);
      }));
      container.append(card);
    });
  }
  function newPanelId(){return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);}
  function myLabel(id){
    var t=myCatalog[id];
    return id==='size'?w('wsMySize','Text size'):id==='speak'?w('wsReadAloud','Read aloud'):id==='dictionary'?wsLabel('dictionary','Dictionary'):choiceLabel(id)||(sourceButton(id)||{}).textContent||t[1]||id;
  }
  function myGrid(container){
    var ids=myIds.filter(myAvailable), grid=document.createElement('div');grid.className='lbab-my-groups';
    function add(target,id){
      var t=myCatalog[id];
      if(id==='size')wsSize(target);
      else if(id==='speak'){
        wsReadAloud(target,t[0]);
        var card=target.lastElementChild;
        if(card)card.append(wsButton(w('wsMyReadSettings','Reading settings'),'lbab-ws-control',function(){
          routeTo('group:understand');
        }));
      }else if(t[2])wsLink(myLabel(id),'',t[2],t[0],target);
      else wsAction(id,t[0],target);
    }
    var groups=Array.from(new Set(ids.map(function(id){
      return myCatalog[id][0];
    })));
    grid.dataset.grouped=String(myGrouped);
    if(myGrouped){
      groups.forEach(function(key){
        var section=document.createElement('section');
        section.className='lbab-my-group';
        section.dataset.myGroup=key;
        var h=wsText('h3','lbab-my-group-heading','');
        h.append(wsIcon(key),wsText('span','',w(wsGroups[key][2],wsGroups[key][3])));
        var items=document.createElement('div');
        items.className='lbab-ws-grid lbab-my-grid';
        ids.filter(function(id){
          return myCatalog[id][0]===key;
        }).forEach(function(id){
          add(items,id);
        });
        section.append(h,items);
        grid.append(section);
      });
    }
    else {grid.className='lbab-ws-grid lbab-my-grid';ids.forEach(function(id){add(grid,id);});}
    container.append(grid,wsButton(myCreated?w('wsMyEdit','Edit my panel'):w('wsMyCreate','Create your own panel'),'lbab-ws-control lbab-my-edit',function(){
      openBuilder(myPanels.find(function(p){
        return p.id===activePanelId;
      }));
    }));
    if(!ids.length)grid.append(wsText('p','',w('wsMyEmpty','Choose tools to build your panel.')));
  }
  function myBuilder(container){
    var draft=myIds.filter(myAvailable), name=document.createElement('input');
    name.type='text';
    name.maxLength=60;
    name.value=myName;
    var label=wsText('label','lbab-my-name',w('wsMyName','Panel name'));
    label.append(name);
    container.append(label);
    var layout=wsText('label','lbab-my-name',w('wsMyLayout','Panel layout')), layoutSelect=document.createElement('select');
    [['grouped',w('wsMyGrouped','By category')],['flat',w('wsMyFlat','All together')]].forEach(function(a){
      var o=document.createElement('option');
      o.value=a[0];
      o.textContent=a[1];
      layoutSelect.append(o);
    });
    layoutSelect.value=myGrouped?'grouped':'flat';
    layout.append(layoutSelect);
    container.append(layout);
    var chooser=document.createElement('div');chooser.className='lbab-my-chooser';container.append(chooser);
    var order=document.createElement('div');order.className='lbab-my-order';container.append(order);
    var status=wsText('p','lbab-my-status','');status.setAttribute('role','status');
    var save=wsButton(editingId?w('wsMyUpdate','Update panel'):w('wsMySave','Save panel'),'lbab-ws-control',function(){
      var next=name.value.trim();
      if(!next||!draft.length)return;
      var entry={
        id:editingId||newPanelId(),
        name:next,
        ids:draft.slice(),
        grouped:layoutSelect.value==='grouped'
      };
      var index=myPanels.findIndex(function(p){
        return p.id===entry.id;
      });
      if(index<0)myPanels.push(entry);
      else myPanels[index]=entry;
      persistPanels();
      editingId=null;
      resetRouteHistory(['home','my-list']);
      saveRoute();
      renderRoute(true);
    });
    function refresh(){
      chooser.querySelectorAll('input').forEach(function(c){
        c.checked=draft.indexOf(c.value)>=0;
      });
      order.replaceChildren(wsText('h4','',w('wsMyOrder','Arrange your tools')));
      draft.forEach(function(id,i){
        var row=document.createElement('div');
        row.className='lbab-my-order-row';
        row.append(wsText('span','',myLabel(id)));
        [-1,1].forEach(function(d){
          var b=wsButton(d<0?'↑':'↓','lbab-ws-control',function(){
            var j=i+d;
            var temp=draft[j];
            draft[j]=draft[i];
            draft[i]=temp;
            refresh();
            var rows=order.querySelectorAll('.lbab-my-order-row');
            var target=rows[j].querySelectorAll('button')[d<0?0:1];
            if(target.disabled)target=rows[j].querySelectorAll('button')[d<0?1:0];
            target.focus();
          });
          b.disabled=i+d<0||i+d>=draft.length;
          b.setAttribute('aria-label',(d<0?w('wsMyUp','Move up'):w('wsMyDown','Move down'))+' '+myLabel(id));
          row.append(b);
        });
        order.append(row);
      });
      save.disabled=!draft.length||!name.value.trim();
      status.textContent=String(draft.length)+' '+w('wsMySelected','tools selected');
    }
    Object.keys(wsGroups).forEach(function(group){
      var field=document.createElement('fieldset');
      field.append(wsText('legend','',groupTitle(group)));
      Object.keys(myCatalog).filter(function(id){
        return myCatalog[id][0]===group&&myAvailable(id);
      }).forEach(function(id){
        var l=document.createElement('label'),c=document.createElement('input');
        c.type='checkbox';
        c.value=id;
        c.addEventListener('change',function(){
          if(c.checked)draft.push(id);
          else draft=draft.filter(function(x){
            return x!==id;
          });
          refresh();
        });
        l.append(c,wsText('span','',myLabel(id)));
        field.append(l);
      });
      if(field.children.length>1)chooser.append(field);
    });
    name.addEventListener('input',refresh);
    container.append(status,save,wsButton(w('wsMoveCancel','Cancel'),'lbab-ws-control',routeBack));
    builderViewState=function(){
      return {name:name.value,ids:draft.slice(),grouped:layoutSelect.value==='grouped',editingId:editingId,created:myCreated};
    };
    refresh();
  }
  function dashboardLink(title,desc,route,key){
    if(!validRoute(route))return;
    var b=wsButton('','lbab-dashboard-shortcut',function(){routeTo(route);});
    b.dataset.dashboardRoute=route;b.dataset.dashboardIcon=key;
    b.append(wsIcon(key),wsText('strong','lbab-dashboard-title',title),wsText('small','lbab-dashboard-description',desc));
    dashboardExtras.append(b);
  }
  function syncDashboard(show){
    if(!dashboard)return;
    var viewMode=mobileUI?'five':panelMode;
    panel.dataset.panelMode=viewMode;
    panel.toggleAttribute('data-panel-home',show);
    panel.toggleAttribute('data-personal-view',currentRoute()==='my-view');
    modeSelects.forEach(function(s){
      s.value=viewMode;
    });
    var personal=currentRoute()==='my-view';
    var n=personal?Math.max(1,myGrouped?new Set(myIds.filter(myAvailable).map(function(id){
      return myCatalog[id][0];
    })).size:Math.min(5,myIds.filter(myAvailable).length)):viewMode==='four'||viewMode==='eight'?4:5;
    panel.style.setProperty('--lbab-adaptive-width',Math.min(1320,Math.max(420,n*250+24))+'px');
    dashboard.hidden=!show;
    var interactCard=mainCards.querySelector('[data-equity-group=interact]');
    if(interactCard)interactCard.setAttribute('aria-label',show&&viewMode==='four'?w('wsPanelMore','More — Interact')+' — '+groupTitle('interact'):groupTitle('interact'));
    if(!show){
      if(mainCards.parentNode!==inlineMain)inlineMain.insertBefore(mainCards,quickRow);
      dashboardQuick.replaceChildren();dashboardExtras.replaceChildren();
      return;
    }
    if(mainCards.parentNode!==dashboardCards)dashboardCards.append(mainCards);
    dashboard.querySelector('.lbab-dashboard-heading').textContent=viewMode==='my'?myName:w('wsPanelTitle','What would help you today?');
    if(viewMode==='my'){
      if(mainCards.parentNode!==inlineMain)inlineMain.insertBefore(mainCards,quickRow);
      dashboardExtras.replaceChildren();
      dashboardQuick.replaceChildren();
      dashboardExtras.hidden=true;
      dashboardQuick.hidden=false;
      dashboardHint.textContent=w('wsMyHint','Your chosen tools, ready to use.');
      myGrid(dashboardQuick);
      return;
    }
    var hints={
      four:['wsPanelFourHint','Four main cards, plus easy access to Interact.'],
      five:['wsPanelFiveHint','All five main categories.'],
      eight:['wsPanelEightHint','Five categories and three useful shortcuts.'],
      full:['wsPanelFullHint','All categories, shortcuts and quick adjustments.']
    };
    dashboardHint.textContent=w(hints[viewMode][0],hints[viewMode][1]);
    dashboardExtras.replaceChildren();dashboardQuick.replaceChildren();
    dashboardExtras.hidden=viewMode==='four'||viewMode==='five';
    if(!dashboardExtras.hidden){
      dashboardLink(wsLabel('dictionary','Dictionary'),w('wsPanelDictionaryHint','Look up words.'),'tab:dictionary','understand');
      dashboardLink(w('wsMyPanels','My Panels'),w('wsMyHint','Your chosen tools, ready to use.'),'my-list','personal');
      dashboardLink(w('wsLayout','Layout'),w('wsPanelLayoutHint','Change where tools appear.'),'settings','layout');
    }
    dashboardQuick.hidden=viewMode!=='full';
    if(!dashboardQuick.hidden){
      dashboardQuick.append(wsText('h4','lbab-dashboard-quick-title',w('wsPanelQuick','Quick adjustments')));
      var quick=document.createElement('div');quick.className='lbab-ws-grid lbab-dashboard-quick-grid';
      wsSize(quick);wsAction('contrast','see',quick);wsQuick(quick);
      wsLink(w('wsActive','My active tools'),w('wsPanelActiveHint','Manage changes you have made.'),'active','personal',quick);
      dashboardQuick.append(quick);
    }
  }


  // 0.9.44: local, independent colour and surface preferences.
  var appearanceKey=(config.lab?'dtp_lab_':'')+'lbab-appearance-v2';
  // 0.9.44.2: preset families with their own selected colours: [bar, button, text, edge, selected, selected text].
  var appearanceThemes={
    "Butter":["#fff1bd","#fffbea","#3d2e00","#9a7a1f","#2f5d50","#ffffff"],
    "Peach":["#ffe1cf","#fff6f0","#4a2213","#a85a33","#8c3a1e","#ffffff"],
    "Sand":["#ece2cf","#fbf7ef","#3b3020","#856a3e","#7a5a2b","#ffffff"],
    "Lemon & Navy":["#ffe46b","#fffdf0","#1b2a4a","#7e6810","#1b2a4a","#ffffff"],
    "Sage":["#dce8d5","#f6faf3","#22331c","#5e7f53","#35602d","#ffffff"],
    "Seafoam":["#d2efea","#f2fbfa","#0f3a36","#3f8a80","#136a61","#ffffff"],
    "Sky":["#d5e9f8","#f3f9fe","#12304a","#4a7da8","#1f5f99","#ffffff"],
    "Lavender":["#e5dff7","#f9f7fe","#2c2350","#6e5db5","#5641a8","#ffffff"],
    "Blush":["#f8dce5","#fff5f8","#4a1a2c","#a55a76","#9c2f57","#ffffff"],
    "Terracotta":["#8a4532","#f8e8de","#3a1a10","#4e2216","#ffd27a","#3a1a10"],
    "Deep Teal":["#1f4e52","#f4eedc","#22302f","#0f2f31","#f2b84b","#2a1d00"],
    "Charcoal Mint":["#30363c","#e6f4ed","#1e2b25","#15191c","#7ee0b0","#10261a"],
    "High Contrast":["#000000","#ffffff","#000000","#ffffff","#ffdf32","#000000"]
  };
  // Earlier theme names map to the nearest new family so saved choices keep working.
  var apLegacy={
    "Cloud":"Sky",
    "Mint":"Sage",
    "Pearl":"Sand",
    "Slate":"Charcoal Mint",
    "Ocean":"Sky",
    "Midnight":"Deep Teal",
    "Forest":"Sage",
    "Plum":"Lavender",
    "Warm Sand":"Sand",
    "Light":"Sky",
    "Sunflower":"Butter",
    "Lagoon":"Seafoam",
    "Rose & Sage":"Blush",
    "Sky & Cream":"Sky"
  };
  function apName(n){return Object.prototype.hasOwnProperty.call(apLegacy,n)?apLegacy[n]:n;}
  function apLum(c){
    var a=[1,3,5].map(function(i){
      var x=parseInt(c.slice(i,i+2),16)/255;
      return x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4);
    });
    return .2126*a[0]+.7152*a[1]+.0722*a[2];
  }
  function apRatio(a,b){var x=apLum(a),y=apLum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
  function apHex(c){
    return Array.isArray(c)&&(c.length===4||c.length===6)&&c.every(function(v){
      return typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
    });
  }
  function apFull(c){return c.length===6?c.slice():c.concat(['#205b46','#ffffff']);}
  function apColors(c){
    if(!apHex(c))return false;
    var f=apFull(c);
    return apRatio(f[1],f[2])>=4.5&&apRatio(f[5],f[4])>=4.5;
  }
  function apEdge(c){return Math.max(apRatio(c[1],c[0]),apRatio(c[3],c[0]));}
  function apBest(bg){return apRatio('#111111',bg)>=apRatio('#ffffff',bg)?'#111111':'#ffffff';}
  function apDefault(){
    var t=apName(config.toolbarTheme);
    var theme=Object.prototype.hasOwnProperty.call(appearanceThemes,t)?t:'Sage';
    return {
      theme:theme,
      style:['matte','soft','glass'].includes(config.toolbarStyle)?config.toolbarStyle:'soft',
      custom:appearanceThemes[theme].slice(),
      font:15,
      depth:3,
      radius:8
    };
  }
  var appearance=apDefault(),apStored=read(appearanceKey);
  if(apStored&&typeof apStored==='object'){
    var apSt=apName(apStored.theme);
    if(Object.prototype.hasOwnProperty.call(appearanceThemes,apSt)||apSt==='Custom')appearance.theme=apSt;
    if(['matte','soft','glass'].includes(apStored.style))appearance.style=apStored.style;
    if(apColors(apStored.custom))appearance.custom=apFull(apStored.custom);
    ['font','depth','radius'].forEach(function(k){
      var bounds={
        font:[15,22],
        depth:[0,6],
        radius:[0,18]
      }[k];
      if(Number.isInteger(apStored[k])&&apStored[k]>=bounds[0]&&apStored[k]<=bounds[1])appearance[k]=apStored[k];
    });
  }
  function apPaint(c){
    c=apFull(c);
    ['bar','face','ink','edge','sel','sel-ink'].forEach(function(k,i){
      root.style.setProperty('--ap-'+k,c[i]);
    });
    var barInk=apRatio(c[2],c[0])>=4.5?c[2]:apBest(c[0]);
    root.style.setProperty('--ap-bar-ink',barInk);
  }
  function applyAppearance(){
    var c=appearance.theme==='Custom'?appearance.custom:appearanceThemes[appearance.theme];
    root.dataset.appearance44='true';
    root.dataset.apTheme=appearance.theme;
    root.dataset.apStyle=appearance.style;
    root.dataset.toolbarStyle='soft';
    apPaint(c);
    root.style.setProperty('--ap-font',appearance.font+'px');
    root.style.setProperty('--ap-depth',(appearance.style==='matte'||appearance.theme==='High Contrast'?0:appearance.depth)+'px');
    root.style.setProperty('--ap-radius',appearance.radius+'px');
  }
  function commitAppearance(){applyAppearance();return write(appearanceKey,appearance);}
  var contentModeKey=(config.lab?'dtp_lab_':'')+'lbab-content-mode-v1';
  var contentMode=read(contentModeKey);
  if(['compact','structured','comfort'].indexOf(contentMode)<0)contentMode='structured';
  function applyContentMode(){root.dataset.contentMode=contentMode;}
  function renderAppearance(){
    function section(title){
      var el=document.createElement('section');
      el.className='lbab-ap-section lbab-content-card';
      var head=wsText('h4','lbab-ap-title lbab-content-heading',title);
      head.prepend(wsIcon('layout'));
      el.append(head);
      workspaceGrid.append(el);
      return el;
    }
    function refresh(){
      var active=document.activeElement, id=active&&active.dataset.apChoice;
      workspaceGrid.replaceChildren();
      renderAppearance();
      if(id){
        var target=Array.from(workspaceGrid.querySelectorAll('[data-ap-choice]')).find(function(x){
          return x.dataset.apChoice===id;
        });
        if(target)target.focus({
          preventScroll:true
        });
      }placePanel();
    }
    wsLink(w('dt45Typography','Typography Studio'),w('dt45TypographyDesc','Choose website fonts and text spacing.'),'typography','see',workspaceGrid);
    wsLink(w('dt45WebsiteColours','Website Colour Studio'),w('dt45WebsiteColoursDesc','Personalise page colours, headings and media.'),'website-colours','see',workspaceGrid);
    var themes=section('Colour themes'),grid=document.createElement('div');
    grid.className='lbab-ap-choices dt-theme-grid';
    themes.append(grid);
    Object.keys(appearanceThemes).forEach(function(k){
      var c=appearanceThemes[k],b=wsButton(k,'lbab-ap-choice',function(){
        appearance.theme=k;
        commitAppearance();
        refresh();
      });
      b.dataset.apChoice='theme-'+k;
      b.setAttribute('aria-pressed',String(appearance.theme===k));
      var preview=document.createElement('span');
      preview.className='lbab-ap-preview';
      preview.setAttribute('aria-hidden','true');
      preview.style.background=c[0];
      ['layout','see','personal','spark'].forEach(function(icon,i){
        var chip=document.createElement('span');
        chip.style.background=i===1?c[4]:c[1];
        chip.style.color=i===1?c[5]:c[2];
        chip.style.borderColor=i===1?c[4]:c[3];
        chip.append(wsIcon(icon));
        preview.append(chip);
      });
      b.prepend(preview);
      grid.append(b);
    });
    var styles=section('Button style'),sg=document.createElement('div');
    sg.className='lbab-ap-choices';
    styles.append(sg);
    [['matte','Matte'],['soft','Soft 3D'],['glass','Glass 3D']].forEach(function(a){
      var b=wsButton(a[1],'lbab-ap-choice',function(){
        appearance.style=a[0];
        commitAppearance();
        refresh();
      });
      b.dataset.apChoice='style-'+a[0];
      b.setAttribute('aria-pressed',String(appearance.style===a[0]));
      var demo=wsText('span','lbab-ap-style-demo','Aa');
      demo.dataset.demoStyle=a[0];
      demo.setAttribute('aria-hidden','true');
      b.prepend(demo);
      sg.append(b);
    });
    var cm=section(w('contentCardAppearance','Content card appearance'));
    cm.append(wsText('p','lbab-content-description',w('contentCardDesc','Choose spacing for tool cards.')));
    var cg=document.createElement('div');
    cg.className='lbab-ap-choices';
    cm.append(cg);
    [['compact','Compact'],['structured','Structured'],['comfort','Comfort']].forEach(function(a){
      var b=wsButton(a[1],'lbab-ap-choice',function(){
        contentMode=a[0];
        write(contentModeKey,contentMode);
        applyContentMode();
        cg.querySelectorAll('button').forEach(function(x){
          x.setAttribute('aria-pressed',String(x.dataset.apChoice==='content-'+contentMode));
        });
        placePanel();
      });
      b.dataset.apChoice='content-'+a[0];
      b.setAttribute('aria-pressed',String(contentMode===a[0]));
      cg.append(b);
    });
    var custom=section('Customise'),form=document.createElement('div');
    form.className='lbab-ap-form';
    custom.append(form);
    custom.append(wsText('p','lbab-ap-hint','Every change shows on the toolbar straight away. Readable colours are saved in this browser automatically.'));
    var draft=apFull(appearance.theme==='Custom'?appearance.custom:appearanceThemes[appearance.theme]);
    var fields=[];
    ['Toolbar background','Button background','Text and icons','Border and depth','Selected button','Selected text'].forEach(function(label,i){
      var l=document.createElement('label');
      l.textContent=label;
      var input=document.createElement('input');
      input.type='color';
      input.value=draft[i];
      l.append(input);
      form.append(l);
      fields.push(input);
      input.addEventListener('input',live);
      input.addEventListener('change',live);
    });
    var ranges={};
    [['font','Text size',15,22],['depth','3D depth',0,6],['radius','Corner radius',0,18]].forEach(function(a){
      var l=document.createElement('label');
      var t=wsText('span','',a[1]+' ('+appearance[a[0]]+' px)');
      var input=document.createElement('input');
      input.type='range';
      input.min=a[2];
      input.max=a[3];
      input.value=appearance[a[0]];
      input.addEventListener('input',function(){
        t.textContent=a[1]+' ('+input.value+' px)';
        live();
      });
      l.append(t,input);
      form.append(l);
      ranges[a[0]]=input;
    });
    var status=wsText('p','lbab-ap-status','');status.setAttribute('role','status');custom.append(status);
    function values(){return fields.map(function(f){return f.value.toLowerCase();});}
    function report(c){
      var t=apRatio(c[1],c[2]),s2=apRatio(c[5],c[4]),e=apEdge(c),ok=t>=4.5&&s2>=4.5;
      status.dataset.state=ok?(e>=3?'ok':'edge'):'low';
      status.textContent='Text '+t.toFixed(1)+':1, selected text '+s2.toFixed(1)+':1 (both need 4.5:1). Button edges '+e.toFixed(1)+':1 against the bar (3:1 recommended). '+(ok?(e>=3?'Readable: saved.':'Readable: saved. Edges are faint; Fix contrast can darken them.'):'Hard to read: shown as a preview only, not saved. Use Fix contrast or pick another colour.');
      return ok;
    }
    function live(){
      var c=values();
      Object.keys(ranges).forEach(function(k){
        appearance[k]=Number(ranges[k].value);
      });
      apPaint(c);
      root.dataset.apTheme='Custom';
      root.style.setProperty('--ap-font',appearance.font+'px');
      root.style.setProperty('--ap-depth',(appearance.style==='matte'?0:appearance.depth)+'px');
      root.style.setProperty('--ap-radius',appearance.radius+'px');
      grid.querySelectorAll('button').forEach(function(b){
        b.setAttribute('aria-pressed','false');
      });
      if(!report(c))return;
      appearance.theme='Custom';
      appearance.custom=c;
      if(!commitAppearance())status.textContent+=' Browser storage unavailable; session only.';
    }
    report(draft);
    var fix=wsButton('Fix contrast','lbab-ap-choice',function(){
      var c=values();
      if(apRatio(c[1],c[2])<4.5)c[2]=apBest(c[1]);
      if(apRatio(c[5],c[4])<4.5)c[5]=apBest(c[4]);
      if(apEdge(c)<3)c[3]=apBest(c[0])==='#111111'?'#4a4a4a':'#e6e6e6';
      fields.forEach(function(f,i){
        f.value=c[i];
      });
      live();
    });
    fix.dataset.apChoice='fix';
    custom.append(fix);
    var reset=wsButton('Reset appearance','lbab-ap-choice',function(){
      appearance=apDefault();
      forget(appearanceKey);
      applyAppearance();
      refresh();
    });
    reset.dataset.apChoice='reset';
    custom.append(reset);
  }

  // Shared structured cards for both studios. Native controls and labels remain keyboard accessible.
  function renderWebsiteStudio(route){
    var type=route==='typography', keys=type?dtTypeKeys:dtColorKeys, inputs={}, presetButtons=[], status, sample;
    function card(title,desc){
      var c=wsCard(title,desc,'see');
      c.classList.add('lbab-dt45-card');
      workspaceGrid.append(c);
      return c;
    }
    function label(c,title,input){
      var l=wsText('label','lbab-dt45-label',title);
      input.setAttribute('aria-label',title);
      l.append(input);
      c.append(l);
      return l;
    }
    function change(k,v){
      if(equityPaused)return;
      prefs[k]=v;
      pageStart='';
      markEdited();
      updatePreferences();
      refresh();
    }
    function select(c,k,title,options){
      var e=document.createElement('select');
      options.forEach(function(a){
        var o=document.createElement('option');
        o.value=a[0];
        o.textContent=a[1];
        e.append(o);
      });
      label(c,title,e);
      inputs[k]=e;
      e.addEventListener('change',function(){
        if(k==='pageFont'){
          prefs.font=false;
          prefs.mono=false;
        }change(k,e.value);
      });
    }
    function range(c,k,title,min,max,step,format,original){
      var e=document.createElement('input');
      e.type='range';
      e.min=min;
      e.max=max;
      e.step=step;
      var l=label(c,title,e),o=wsText('output','lbab-dt45-value','');
      l.prepend(o);
      inputs[k]=e;
      e.addEventListener('input',function(){
        if(k==='pageLine')prefs.spacing=false;
        if(k==='pageLetter'||k==='pageWord')prefs.textspacing=false;
        if(k==='mediaSat'||k==='mediaBright'){
          prefs.grayscale=false;
          prefs.colour='off';
        }change(k,Number(e.value));
      });
      e.dtRefresh=function(){
        e.value=prefs[k]===0&&original?original:prefs[k];
        o.textContent=prefs[k]===0&&original?w('dt45Original','Original'):format(prefs[k]);
      };
      if(original)c.append(wsButton(w('dt45Original','Original'),'lbab-ws-control',function(){
        change(k,0);
      }));
    }
    function check(c,k,title){
      var e=document.createElement('input');
      e.type='checkbox';
      var l=label(c,title,e);
      l.classList.add('lbab-dt45-check');
      inputs[k]=e;
      e.addEventListener('change',function(){
        change(k,e.checked);
      });
    }
    function refresh(){
      Object.keys(inputs).forEach(function(k){
        var e=inputs[k];
        if(e.dtRefresh)e.dtRefresh();
        else if(e.type==='checkbox')e.checked=!!prefs[k];
        else e.value=prefs[k];
      });
      presetButtons.forEach(function(b){
        b.setAttribute('aria-pressed',String(prefs.pagePalette===b.dataset.pagePalette));
      });
      if(sample){
        sample.style.fontFamily=dtFonts[prefs.pageFont]||'';
        sample.style.fontWeight=prefs.pageWeight==='original'?'':prefs.pageWeight;
        sample.style.lineHeight=prefs.pageLine||'';
        sample.style.letterSpacing=prefs.pageLetter?prefs.pageLetter+'em':'';
        sample.style.wordSpacing=prefs.pageWord?prefs.pageWord+'em':'';
        sample.style.fontSize=(prefs.size*0.16)+'px';
      }
      if(status){
        var c=[prefs.pageBg,prefs.pageHeading,prefs.pageInk,prefs.pageLink];
        status.textContent=prefs.pagePalette==='original'?w('dt45OriginalColours','Original website colours.'):(prefs.pagePalette==='custom'?'Custom · ':prefs.pagePalette+' · ')+w('dt45Contrast','Text / heading / link contrast')+': '+[c[2],c[1],c[3]].map(function(v){
          return apRatio(c[0],v).toFixed(1)+':1';
        }).join(' · ');
        if(prefs.pagePalette!=='original'&&(prefs.contrastTheme!=='off'||prefs.darktext||prefs.colour!=='off'))status.textContent+=' '+w('dt45Suspended','Paused by another colour or contrast tool.');
      }
    }
    if(type){
      var f=card(w('dt45Font','Font family'),w('dt45FontDesc','Choose a local font. If it is not installed, the browser uses the listed fallback.'));
      select(f,'pageFont',w('dt45Font','Font family'),[['original',w('dt45Original','Original')],['system','System UI'],['arial','Arial'],['verdana','Verdana'],['tahoma','Tahoma'],['trebuchet','Trebuchet MS'],['georgia','Georgia'],['times','Times New Roman'],['courier','Courier New'],['atkinson','Atkinson Hyperlegible (local)'],['lexend','Lexend (local)'],['opendyslexic','OpenDyslexic (local)'],['noto','Noto Sans (local)']]);
      select(f,'fontScope',w('dt45FontScope','Font applies to'),[['all',w('dt45AllText','Page text')],['content',w('dt45Main','Main content')],['headings',w('dt45Headings','Headings only')],['paragraphs',w('dt45Paragraphs','Paragraphs only')]]);
      var sz=card(w('dt45TextSize','Text size'),w('dt45TextSizeDesc','Increase text without changing toolbar labels.'));
      range(sz,'size',w('dt45TextSize','Text size'),100,200,10,function(v){
        return v+'%';
      });
      select(sz,'pageWeight',w('dt45Weight','Body text weight'),[['original',w('dt45Original','Original')],['400',w('dt45Regular','Regular')],['500',w('dt45Medium','Medium')],['600',w('dt45Semibold','Semibold')],['700',w('dt45Bold','Bold')]]);
      var sp=card(w('dt45Spacing','Text spacing'),w('dt45SpacingDesc','Adjust line, letter and word spacing independently.'));
      range(sp,'pageLine',w('dt45Line','Line height'),1.2,2.5,.1,function(v){return v.toFixed(1)+'×';},1.5);
      range(sp,'pageLetter',w('dt45Letter','Letter spacing'),0,.2,.02,function(v){
        return v.toFixed(2)+' em';
      });
      range(sp,'pageWord',w('dt45Word','Word spacing'),0,.5,.05,function(v){return v.toFixed(2)+' em';});
      var pr=card(w('dt45Preview','Reading preview'),w('dt45PreviewDesc','Example text for comparison. Font availability depends on this device.'));
      sample=wsText('p','lbab-dt45-sample','Aa Bb Cc — Learning through discovery. Every person reads in a different way.');
      pr.append(sample);
      pr.append(wsButton(w('dt45ResetType','Reset typography'),'lbab-ws-control',function(){
        dtReset(dtTypeKeys);
        prefs.size=100;
        prefs.font=false;
        prefs.mono=false;
        prefs.spacing=false;
        prefs.textspacing=false;
        pageStart='';
        markEdited();
        updatePreferences();
        refresh();
      }));
    }else{
      var pc=card(w('dt45Presets','Website colour presets'),w('dt45PresetsDesc','Change page colours, not the toolbar. Forms, images and marked brand elements are excluded.'));
      var grid=document.createElement('div');grid.className='lbab-dt45-presets';pc.append(grid);
      ['original'].concat(Object.keys(dtPagePalettes)).forEach(function(k){
        var b=wsButton(k==='original'?w('dt45Original','Original'):k,'lbab-ws-control lbab-dt45-preset',function(){
          if(equityPaused)return;
          var c=dtPagePalettes[k];
          if(c)applyPalette(k,c);
          else{
            prefs.pagePalette='original';
            pageStart='';
            markEdited();
            updatePreferences();
            refresh();
          }syncDraft();
        });
        b.dataset.pagePalette=k;
        var c=dtPagePalettes[k];
        if(c){
          var demo=wsText('span','lbab-dt45-swatch','Aa');
          demo.style.backgroundColor=c[0];
          demo.style.color=c[1];
          demo.setAttribute('aria-hidden','true');
          b.prepend(demo);
        }presetButtons.push(b);
        grid.append(b);
      });
      var cc=card(w('dt45Custom','Custom website colours'),w('dt45CustomDesc','Valid colour combinations apply immediately. Low-contrast drafts never replace the last readable colours.'));
      var fields=[], colourKeys=['pageBg','pageHeading','pageInk','pageLink'];
      [[w('dt45Background','Page background')],[w('dt45Heading','Heading colour')],[w('dt45Body','Text colour')],[w('dt45Link','Link colour')]].forEach(function(a,i){
        var e=document.createElement('input');
        e.type='color';
        label(cc,a[0],e);
        fields.push(e);
        e.addEventListener('input',draftChanged);
        e.addEventListener('change',draftChanged);
      });
      status=wsText('p','lbab-dt45-status','');status.setAttribute('role','status');cc.append(status);
      function syncDraft(){fields.forEach(function(e,i){e.value=prefs[colourKeys[i]];});}
      function applyPalette(k,c){
        if(equityPaused||!dtColorsOkay(c))return;
        prefs.pagePalette=k;
        colourKeys.forEach(function(n,i){
          prefs[n]=c[i];
        });
        prefs.contrastTheme='off';
        prefs.contrast=false;
        prefs.darktext=false;
        prefs.colour='off';
        pageStart='';
        markEdited();
        updatePreferences();
        refresh();
      }
      function draftChanged(){
        var c=fields.map(function(e){
          return e.value;
        });
        if(dtColorsOkay(c)){
          applyPalette('custom',c);
        }else status.textContent=w('dt45Unsafe','Not applied: text, headings and links must each reach 4.5:1 against the selected background.');
      }
      cc.append(wsButton(w('dt45Fix','Fix contrast'),'lbab-ws-control',function(){
        var c=fields.map(function(e){
          return e.value;
        });
        for(var i=1;i<4;i++)if(apRatio(c[0],c[i])<4.5)c[i]=apBest(c[0]);
        applyPalette('custom',c);
        syncDraft();
      }));
      var h=card(w('dt45Highlight','Heading highlighter'),w('dt45HighlightDesc','Outline headings without altering the page structure.'));
      check(h,'headingMark',w('dt45Highlight','Heading highlighter'));
      var m=card(w('dt45Media','Media colour adjustment'),w('dt45MediaDesc','Adjust images and videos only. Existing contrast, grayscale or page filters take priority.'));
      range(m,'mediaSat',w('dt45Saturation','Colour saturation'),0,150,5,function(v){
        return v+'%';
      });
      range(m,'mediaBright',w('dt45Brightness','Brightness'),60,120,5,function(v){
        return v+'%';
      });
      m.append(wsButton(w('dt45ResetColours','Reset website colours'),'lbab-ws-control',function(){
        dtReset(dtColorKeys);
        pageStart='';
        markEdited();
        updatePreferences();
        refresh();
        syncDraft();
      }));
      syncDraft();
    }
    refresh();
  }

  function layoutRoute(r){
    return ['settings','personal','section:appearance','section:position','toolbar-appearance'].includes(r);
  }
  function syncWorkspaceTabs(r){
    if(!workspaceTabs)return;
    workspaceTabs.replaceChildren();workspaceTabs.hidden=true;workspaceTabs.removeAttribute('data-read-tabs');
    if(mobileUI&&(r.indexOf('group:')===0||dt458Parent(r)))return;
    var choices=[], selected=r;
    if(layoutRoute(r)){
      choices=[['location',w('wsTabLocation','Panel location'),'settings'],['appearance',w('wsTabAppearance','Panel appearance'),'section:appearance'],['size',w('wsTabSize','Panel size'),'settings'],['detail',w('wsDetailLevel','Control detail level'),'personal'],['advanced',w('wsAdvancedLayout','Advanced layout'),'settings'],['bubble',w('wsTabBubble','Bubble position'),'section:position']];
      selected=r==='settings'?layoutTab:(choices.find(function(a){return a[2]===r;})||[''])[0];
      Object.keys(layoutParts).forEach(function(k){layoutParts[k].hidden=k!==layoutTab;});
    }else if(['typography','website-colours','my-appearance'].includes(r)){
      choices=[['my-appearance',w('dt45ToolbarAppearance','My Appearance'),'my-appearance'],['typography',w('dt45Typography','Typography Studio'),'typography'],['website-colours',w('dt45WebsiteColours','Website Colour Studio'),'website-colours']];
    }else if(r==='my-list'||r==='my-builder'||r==='my-view'){
      choices=[['my-list',w('wsMyPanels','My Panels'),'my-list'],['my-builder',r==='my-builder'&&editingId?w('wsMyEdit','Edit panel'):w('wsMyCreate','Create your own panel'),'my-builder']];
      if(r==='my-view')choices.push(['my-view',myName,'my-view']);
    }else{
      var k=r.indexOf('group:')===0||r.indexOf('detail:')===0?r.split(':')[1]:['tab:dictionary','tab:studios','section:notes'].includes(r)?'understand':r==='section:nav'?'interact':null;
      if(k){
        choices=[['group:'+k,groupTitle(k),'group:'+k]];
        if(k!=='hearing')choices.push(['detail:'+k,w('dockExpand','More controls'),'detail:'+k]);
        if(k==='understand'){
          workspaceTabs.setAttribute('data-read-tabs','');
          choices[0][1]=w('wsReadAloud','Read aloud');
          choices[1][1]=w('wsReadingTools','Reading tools');
          choices.push(['tab:dictionary',wsLabel('dictionary','Dictionary'),'tab:dictionary']);
          choices.push(['tab:studios',w('wsReadingView','Reading view'),'tab:studios']);
          choices.push(['section:notes',notesLabel(),'section:notes']);
        }
        if(k==='interact')['nav','notes'].forEach(function(a){
          var el=document.getElementById('lbab-section-'+a);
          if(el)choices.push(['section:'+a,el.textContent.trim(),'section:'+a]);
        });
      }
    }
    choices=choices.filter(function(a){return validRoute(a[2]);});if(choices.length<2)return;
    workspaceTabs.hidden=false;
    choices.forEach(function(a){var b=wsButton(a[1],'lbab-workspace-tab',function(){
      if(a[2]==='my-builder'&&r!=='my-builder'){openBuilder(null);return;}
      routeTo(a[2],a[2]==='settings'?a[0]:undefined);
      var active=workspaceTabs.querySelector('[aria-pressed=true]');
        if(active)active.focus({
          preventScroll:true
        });

      });
      b.dataset.workspaceTab=a[0];
      if(a[0]==='section:notes')b.setAttribute('data-dt-notes-shortcut','');
      b.setAttribute('aria-pressed',String(selected===a[0]));
      workspaceTabs.append(b);
    });
  }
  function wsRender(r){
    if(!workspace)return;
    workspace.toggleAttribute('data-dt457-group',mobileUI&&r.indexOf('group:')===0);
    workspace.hidden=true;
    workspaceSearch.hidden=true;
    workspace.querySelector('.lbab-ws-empty').hidden=true;
    builderViewState=null;
    workspaceGrid.replaceChildren();
    workspacePersonal.hidden=true;
    workspaceTools.hidden=true;
    if((!equityPaused&& (r.indexOf('group:')===0||r==='more'||r==='active'||r.indexOf('detail:')===0||r==='typography'||r==='website-colours'))||r==='my-appearance'||r==='toolbar-appearance'||r==='personal'||r==='settings'||(!equityPaused&&['my-builder','my-list','my-view'].includes(r))){
      workspace.hidden=false;
      if(r.indexOf('group:')===0){
        var k=r.slice(6);
        workspaceTitle.textContent=groupTitle(k);
        var src=mainCards.querySelector('[data-equity-group="'+k+'"] small');
        workspaceDesc.textContent=src?src.textContent:'';
        wsGroupCards(k,workspaceGrid,false);
      }
      else if(r.indexOf('detail:')===0){
        workspaceTitle.textContent=groupTitle(r.slice(7));
        workspaceDesc.textContent=r==='detail:calm'?w('wsFocusMoreDesc','Find additional distraction controls.'):w('wsDetailDesc','Every control for this group.');
      }
      else if(r==='active'){
        workspaceTitle.textContent=w('wsActive','My active tools');
        workspaceDesc.textContent=w('wsActiveDesc','Turn off individual display changes, or turn them all off. Undo restores your previous preferences.');
        wsActiveCards();
      }
      else if(r==='more'){
        workspaceTitle.textContent=w('wsAll','All tools');
        workspaceDesc.textContent=w('wsAllDesc','Explore all display and reading controls.');
        workspaceSearch.hidden=false;
        workspaceSearch.value='';
        wsCatalog();
      }
      else if(r==='my-list'){
        workspaceTitle.textContent=w('wsMyPanels','My Panels');
        workspaceDesc.textContent=w('wsMyLocal','Saved in this browser. Other people using this browser profile can see these panels.');
        personalList(workspaceGrid);
      }
      else if(r==='my-view'){
        var active=myPanels.find(function(p){
          return p.id===activePanelId;
        });
        if(active)loadPersonal(active);
        workspaceTitle.textContent=myName;
        workspaceDesc.textContent='';
        myGrid(workspaceGrid);
      }
      else if(r==='my-builder'){
        workspaceTitle.textContent=myCreated?w('wsMyEdit','Edit my panel'):w('wsMyCreate','Create your own panel');
        workspaceDesc.textContent=w('wsMyEmpty','Choose tools to build your panel.');
        myBuilder(workspaceGrid);
      }
      else if(r==='typography'||r==='website-colours'){
        workspaceTitle.textContent=r==='typography'?w('dt45Typography','Typography Studio'):w('dt45WebsiteColours','Website Colour Studio');
        workspaceDesc.textContent=w('dt45Local','Changes affect this website in your browser only.');
        renderWebsiteStudio(r);
      }
      else if(r==='toolbar-appearance'||r==='my-appearance'){
        workspaceTitle.textContent='My Appearance';
        workspaceDesc.textContent='Choose a theme or customise your toolbar. Preferences are stored in this browser.';
        renderAppearance();
      }
      else if(r==='personal'){
        workspaceTitle.textContent=w('wsDetailLevel','Control detail level');
        workspaceDesc.textContent=w('wsDensityDesc','Choose how much detail to show.');
        workspacePersonal.hidden=false;
        workspacePersonal.querySelectorAll('button').forEach(function(b){
          b.setAttribute('aria-pressed',String(b.dataset.wsDensity===density));
        });
      }
      else{
        workspaceTitle.textContent=layoutTab==='size'?w('wsTabSize','Panel size'):layoutTab==='advanced'?w('wsAdvancedLayout','Advanced layout'):w('wsTabLocation','Panel location');
        workspaceDesc.textContent=layoutTab==='location'?w('wsLayoutDesc','Choose how the toolbar sits on the screen.'):'';
        workspaceTools.hidden=false;
        workspaceFullButton.textContent=workspaceFull?w('wsExitFull','Exit full screen'):w('wsFull','Full screen');
        workspaceFullButton.setAttribute('aria-pressed',String(workspaceFull));
        workspaceFullButton.hidden=workspaceFull;
      }
    }
    // One clear way out of the drawer: Back in the bar. Full screen has its own single exit in the header.
    if(workspaceClose){
      workspaceClose.hidden=!workspaceFull;
      workspaceClose.textContent=w('wsExitFull','Exit full screen');
    }
    root.dataset.wsDensity=density;syncWorkspaceTabs(r);syncWorkspace();
  }

  function validRoute(r){
    if(typeof r!=='string')return false;
    if(r==='typography'||r==='website-colours'||r==='my-appearance'||r==='toolbar-appearance'||r==='home'||r==='settings'||r==='more'||r==='passport'||r==='personal'||r==='active'||['my-builder','my-list','my-view'].includes(r))return r!=='passport'||!!passport;
    if(r.indexOf('group:')===0||r.indexOf('detail:')===0)return Object.prototype.hasOwnProperty.call(groupSections,r.split(':')[1]);
    if(r.indexOf('section:')===0)return ['nav','notes','appearance','position'].indexOf(r.slice(8))!==-1;
    if(r.indexOf('tab:')===0)return panelTabOrder().indexOf(r.slice(4))!==-1;
    return false;
  }
  function currentRoute(){return routeHistory[routeHistory.length-1]||'home';}
  function saveRoute(){if(!mobileUI)write(routeKey,routeHistory);}
  // The route stack is local to the toolbar, never the browser's page history.
  // View state is session-only; saved preferences and site content are untouched.
  function captureRouteView(){
    var view={
      layout:layoutTab,
      scroll: inlineBody?inlineBody.scrollTop:0,
      panelScroll:panel.scrollTop,
      mainScroll:inlineMain?inlineMain.scrollLeft:0,
      search:currentRoute()==='more'&&workspaceSearch?workspaceSearch.value:'',
      builder:currentRoute()==='my-builder'&&builderViewState?builderViewState():null,
      activePanel:currentRoute()==='my-view'?activePanelId:null,
      folds:{}
    };
    if(inlineBody)inlineBody.querySelectorAll('details').forEach(function(fold){
      if(!fold.getClientRects().length)return;
      var title=fold.querySelector('.lbab-section-title[id]');
      var id=fold.id||(title&&title.id);
      if(id)view.folds[id]=fold.open;
    });
    routeViews[routeHistory.length-1]=view;
  }
  function restoreRouteView(){
    var view=routeViews[routeHistory.length-1]||{};
    if(currentRoute()==='settings')layoutTab=view.layout||'location';
    if(currentRoute()==='my-builder'&&view.builder){
      myName=view.builder.name;myIds=view.builder.ids.slice();myGrouped=view.builder.grouped;
      editingId=view.builder.editingId;myCreated=view.builder.created;
    }
    if(currentRoute()==='my-view'&&view.activePanel)activePanelId=view.activePanel;
    renderRoute(true);
    Object.keys(view.folds||{}).forEach(function(id){
      var el=document.getElementById(id),fold=el&&el.closest('details');
      if(fold&&fold.getClientRects().length)fold.open=view.folds[id];
    });
    if(currentRoute()==='more'&&workspaceSearch&&view.search){
      workspaceSearch.value=view.search;
      workspaceSearch.dispatchEvent(new Event('input',{bubbles:true}));
    }
    if(inlineBody)inlineBody.scrollTop=view.scroll||0;
    panel.scrollTop=view.panelScroll||0;
    if(inlineMain)inlineMain.scrollLeft=view.mainScroll||0;
  }
  function resetRouteHistory(routes){
    routeHistory=routes.slice();
    routeViews=routes.map(function(){return {};});
    forwardHistory=[];
    forwardViews=[];
  }
  function routeTo(r,nextLayout){
    if(!validRoute(r)||(equityPaused&&!layoutRoute(r)&&r!=='my-appearance'))return;
    if(currentRoute()===r&&(r!=='settings'||!nextLayout||nextLayout===layoutTab))return;
    captureRouteView();
    forwardHistory=[];forwardViews=[];
    if(r==='settings')layoutTab=nextLayout||layoutTab;
    routeHistory.push(r);routeViews.push({layout:layoutTab});
    if(routeHistory.length>12){routeHistory.splice(1,1);routeViews.splice(1,1);}
    saveRoute();renderRoute(true);
  }
  function routeBack(){
    if(routeHistory.length<2)return;
    if(currentRoute()==='tab:profiles'&&dt47Preview){dt47Close(true);return;}
    captureRouteView();
    forwardHistory.push(routeHistory.pop());
    forwardViews.push(routeViews.pop());
    saveRoute();restoreRouteView();
  }
  function routeForward(){
    if(!forwardHistory.length)return;
    var next=forwardHistory[forwardHistory.length-1];
    if(!validRoute(next)||(equityPaused&&!layoutRoute(next)&&next!=='my-appearance'))return;
    captureRouteView();
    routeHistory.push(forwardHistory.pop());
    routeViews.push(forwardViews.pop()||{});
    saveRoute();restoreRouteView();
  }
  function sourceButton(action){
    var selector='[data-lbab-action="'+action+'"]';
    return (inlineSpeech&&inlineSpeech.querySelector(selector))||toolsPane.querySelector(selector);
  }
  function addQuick(label,kind,value,icon){
    var b=document.createElement('button');b.type='button';b.className='lbab-inline-item';
    if(icon){
      var i=document.createElement('span');
      i.className='lbab-inline-symbol';
      i.setAttribute('aria-hidden','true');
      i.textContent=icon;
      b.appendChild(i);
    }
    var t=document.createElement('span');t.textContent=label;b.appendChild(t);
    b.dataset.inlineKind=kind;b.dataset.inlineValue=value;quickRow.appendChild(b);
    return b;
  }
  function groupQuick(key){
    quickRow.replaceChildren();
    var options={
      see:['spacing','center','contrast','font'],
      understand:['speak','speak-stop','guide'],
      calm:['motion','calm'],
      interact:['bigtargets','focus','underline']
    };
    if(key==='see'){
      var minus=addQuick('A−','action','smaller');
      minus.setAttribute('aria-label',sourceButton('smaller').getAttribute('aria-label'));
      inlineStatus=document.createElement('output');
      inlineStatus.className='lbab-inline-scale';
      inlineStatus.setAttribute('aria-live','polite');
      quickRow.appendChild(inlineStatus);
      var plus=addQuick('A+','action','larger');
      plus.setAttribute('aria-label',sourceButton('larger').getAttribute('aria-label'));
    }else inlineStatus=null;
    (options[key]||[]).forEach(function(a){
      var src=sourceButton(a);
      if(src){
        var label=choiceLabel(a)||src.textContent.trim();
        addQuick(label,'action',a);
      }
    });
    if(key==='understand'){
      var dictionaryTab=document.getElementById('lbab-tab-dictionary');
      if(dictionaryTab)addQuick(dictionaryTab.textContent.trim(),'route','tab:dictionary');
    }
    var moreText=document.getElementById('lbab-dock-size').textContent.trim();
    addQuick(i18n.dockExpand||moreText,'route','detail:'+key,'…');
  }
  function syncInline(){
    if(!quickRow)return;
    if(inlineStatus)inlineStatus.textContent=prefs.size+'%';
    quickRow.querySelectorAll('[data-inline-kind="action"]').forEach(function(b){
      var a=b.dataset.inlineValue,src=sourceButton(a);
      if(!src)return;
      b.disabled=equityPaused||src.disabled||(a==='smaller'&&prefs.size<=100)||(a==='larger'&&prefs.size>=200);
      if(bools.indexOf(a)!==-1)b.setAttribute('aria-pressed',String(a==='contrast'?prefs.contrastTheme!=='off':!!prefs[a]));
    });
  }
  function hideRoutes(){
    home.hidden=true;pausedView.hidden=true;passport.hidden=true;dockControls.hidden=true;
    shortcutPane.hidden=true;mainCards.hidden=true;quickRow.hidden=true;
    panelTabOrder().forEach(function(n){
      var pane=document.getElementById('lbab-tabpanel-'+n);
      var tab=document.getElementById('lbab-tab-'+n);
      if(pane)pane.hidden=true;
      if(tab){
        tab.setAttribute('aria-selected','false');
        tab.tabIndex=-1;
      }
    });
    resetGroup();
  }
  function renderRoute(focus){
    if(!inlineNav)return;
    dismissSelection();
    var r=currentRoute();
    if(r!=='tab:profiles'||equityPaused)dt47Close(false);
    var accent='';
    if(r.indexOf('group:')===0||r.indexOf('detail:')===0)accent=r.split(':')[1];
    else if(r==='tab:dictionary'||r==='tab:studios')accent='understand';
    else if(r==='section:notes'||r==='section:nav')accent='interact';
    panel.dataset.wsBackAccent=accent||'neutral';
    if(workspace)workspace.dataset.contentAccent=accent||'neutral';
    if(r!=='tab:dictionary'&&speechMap&&speechMap.dictionary&&speaking)stopSpeech('');
    hideRoutes();
    var isSettings=r==='settings', isGroup=r.indexOf('group:')===0, dashboardHome=r==='home'&&!workspaceFull&&!equityPaused, inline=!workspaceFull&&equityPaused&&!layoutRoute(r)&&r!=='my-appearance';
    syncDashboard(dashboardHome);
    [inlineBrand,sideBrand].forEach(function(b){
      if(b){
        if(r==='home')b.setAttribute('aria-current','page');
        else b.removeAttribute('aria-current');
      }
    });
    panel.dataset.inlineView=inline?'compact':'expanded';
    panel.dataset.equityView=r==='home'&&!dashboardHome?'home':'detail';
    inlineBody.hidden=inline;
    mainCards.hidden=false;
    mainCards.querySelectorAll('[data-equity-group]').forEach(function(b){
      b.setAttribute('aria-expanded',String(r==='group:'+b.dataset.equityGroup||r==='detail:'+b.dataset.equityGroup));
      b.disabled=equityPaused;
    });
    workspaceAll.setAttribute('aria-expanded',String(r==='more'));
    workspaceForMe.setAttribute('aria-pressed',String(['my-list','my-view','my-builder'].includes(r)));
    workspaceForMe.disabled=equityPaused;
    workspaceProfiles.disabled=equityPaused||!validRoute('tab:profiles');
    workspaceProfiles.setAttribute('aria-expanded',String(!equityPaused&&r==='tab:profiles'));
    var activeNav=document.getElementById('lbab-ws-active');
    if(activeNav){
      activeNav.disabled=equityPaused;
      activeNav.setAttribute('aria-expanded',String(r==='active'));
    }
    dockBack.hidden=currentRoute()==='home';dockBack.disabled=routeHistory.length<2;
    inlineBrand.hidden=false;
    inlineGear.setAttribute('aria-expanded',String(layoutRoute(r)));
    var ap=document.getElementById('lbab-ws-appearance');
    if(ap)ap.setAttribute('aria-pressed',String(r==='my-appearance'||r==='toolbar-appearance'));
    if(equityPaused&&!layoutRoute(r)&&r!=='my-appearance'){
      quickRow.hidden=true;inlineStatus=null;
      if(workspaceFull){inlineBody.hidden=false;pausedView.hidden=false;}
    }else if(r==='home'){mainCards.hidden=false;if(workspaceFull)r='more';}
    else if(isSettings){dockControls.hidden=false;}
    else if(r==='passport'){passport.hidden=false;}
    else if(r.indexOf('tab:')===0||r.indexOf('detail:')===0||r.indexOf('section:')===0){
      routeRendering=true;
      try{
        showTab(r.indexOf('tab:')===0?r.slice(4):'tools',false);
      }finally{
        routeRendering=false;
      }
      if(r.indexOf('detail:')===0||r.indexOf('section:')===0){
        var sections=r.indexOf('section:')===0?[r.slice(8)]:groupSections[r.slice(7)];
        toolsPane.querySelectorAll('.lbab-group').forEach(function(g){
          var found=false;
          g.querySelectorAll('details.lbab-section').forEach(function(d){
            var h=d.querySelector('.lbab-section-title');
            var show=h&&sections.indexOf(h.id.replace('lbab-section-',''))!==-1;
            d.hidden=!show;
            if(show){
              found=true;
              d.open=true;
            }
          });
          g.hidden=!found;
        });
        if(r.indexOf('detail:')===0)filterDetail(r.slice(7));
      }
    }
    // Legacy tabs must not reset the Back button or mark the view as home.
    dockBack.hidden=currentRoute()==='home';dockBack.disabled=routeHistory.length<2;inlineBrand.hidden=false;
    wsRender(r);
    syncInline();
    syncDrawerNavigation();
    syncMobileNav();
    inlineBody.scrollTop=0;
    inlineMain.scrollTop=0;
    inlineMain.scrollLeft=0;
    if(!panel.hidden){
      placePanel();
      if(focus){
        var dest=inline?(mainCards.hidden?quickRow:mainCards):inlineBody;
        var first=Array.from(dest.querySelectorAll('button:not([disabled]),select,input,summary,[tabindex="0"]')).find(function(n){
          return n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden';
        });
        if(!inline&&workspace&&!workspace.hidden){
          var preferred=workspace.querySelector('.lbab-ws-search:not([hidden])')||workspaceGrid.querySelector('button:not([disabled])')||workspacePersonal.querySelector('button:not([disabled])');
          if(preferred&&preferred.getClientRects().length)first=preferred;
        }
        if(first&&first.getClientRects().length)first.focus({preventScroll:true});
        else if(mobileUI&&mobileNav)mobileNav.querySelector('button').focus({preventScroll:true});
        else if(!dockBack.hidden)dockBack.focus({preventScroll:true});
        else panel.focus({preventScroll:true});
      }
    }
  }
  // Move the existing Back control, rather than adding a second navigation action.
  var sideRailControls=null;
  function syncSideRail(side){
    if(!sideRailControls)return;
    var c=sideRailControls;
    if(c.side!==side){
      c.side=side;
      if(side){
        c.tools.append(c.active);
        // 0.9.48 RC3: My Panels, My Appearance and My notes stay in the side rail as direct navigation.
        c.actions.insertBefore(c.myPanels,c.pause);
        c.actions.insertBefore(c.appearance,c.pause);
        c.actions.insertBefore(document.getElementById('lbab-ws-notes'),c.pause);
        c.actions.insertBefore(c.undo,c.pause);
        c.size.prepend(c.mode);
      }else{
        c.lead.insertBefore(c.mode,c.grip);
        c.actions.append(c.all,c.profiles,c.myPanels,c.appearance,document.getElementById('lbab-ws-notes'),c.undo,c.pause,c.active,c.gear);
      }
    }
    var hideTools=!side||currentRoute()!=='more',hideLayout=!side||currentRoute()!=='settings'||!c.layout.children.length;
    if(c.tools.hidden!==hideTools)c.tools.hidden=hideTools;
    if(c.layout.hidden!==hideLayout)c.layout.hidden=hideLayout;
  }
  var dt4510UndoTip=null,dt4510UndoButton=null,dt4510UndoTitle='';
  function dt4510HideUndoTip(){if(dt4510UndoTip)dt4510UndoTip.hidden=true;}
  function dt4510SideUndo(){return !mobileUI&&!workspaceFull&&['left','right'].includes(root.dataset.dock);}
  function dt4510ShowUndoTip(){
    if(!dt4510UndoTip||!dt4510SideUndo()||panel.hidden)return;
    var b=dt4510UndoButton.getBoundingClientRect(),p=panel.getBoundingClientRect(),rail=panel.querySelector('.lbab-inline-nav').getBoundingClientRect();
    dt4510UndoTip.hidden=false;
    var w=dt4510UndoTip.offsetWidth,h=dt4510UndoTip.offsetHeight;
    var x=root.dataset.dock==='left'?rail.right-p.left+8:rail.left-p.left-w-8;
    dt4510UndoTip.style.left=Math.max(4,Math.min(p.width-w-4,x))+'px';
    dt4510UndoTip.style.top=Math.max(4,Math.min(p.height-h-4,b.top-p.top+(b.height-h)/2))+'px';
  }
  function dt4510SyncUndoTip(){
    if(!dt4510UndoButton)return;
    if(dt4510SideUndo())dt4510UndoButton.removeAttribute('title');else dt4510UndoButton.title=dt4510UndoTitle;
    dt4510HideUndoTip();
  }
  function syncDrawerNavigation(){
    if(!root.isConnected||!drawerNav||!fullLead||!sideBrand)return;
    var side=['left','right'].indexOf(root.dataset.dock)!==-1&&!workspaceFull&&!mobileUI;
    dt4510SyncUndoTip();
    syncSideRail(side||(!mobileUI&&!workspaceFull&&!root.hasAttribute('data-dock')&&!panel.hidden&&panel.clientWidth<1100));
    sideBrand.hidden=!side;inlineBrand.hidden=side;
    // One shared, sticky control for floating, docked, full-screen and mobile views.
    var r=currentRoute(), canBack=r!=='home'&&routeHistory.length>1;
    var visible=canBack&&(!equityPaused||layoutRoute(r)||r==='my-appearance'||workspaceFull);
    drawerNav.hidden=!visible;
    dockBack.hidden=!visible;dockBack.disabled=!canBack;
    if(forwardButton){
      forwardButton.hidden=!visible||!forwardHistory.length;
      forwardButton.disabled=!forwardHistory.length;
    }
    if(dockBack.parentNode!==drawerNav)drawerNav.prepend(dockBack);
  }
  function equityHome(focus){
    activePanelId=null;
    resetRouteHistory(['home']);
    saveRoute();
    renderRoute(focus);
  }
  function equityGroup(key){if(!equityPaused&&groupSections[key]){routeTo('group:'+key);}}
  // Mobile shell shares the existing routes and preference engine. No duplicate tool controls.
  function mobileSave(){
    write(mobileKey,{
      mode:mobileMode,
      locked:mobileLocked,
      snap:mobileSnap
    });
    mobileSheetModal(!panel.hidden);
    setTimeout(function(){
      mobileSheetModal(!panel.hidden);
    },350);
  }
  function syncMobileNav(){
    dt472Sync();syncNotesNavigation();
    if(!mobileNav)return;var r=currentRoute();
    mobileRouteButtons.forEach(function(a){
      var selected=a[0]==='home'?r==='home'||r.indexOf('group:')===0||r.indexOf('detail:')===0:a[0]==='my-list'?['my-list','my-builder','my-view'].includes(r):a[0]==='my-appearance'?['my-appearance','typography','website-colours','toolbar-appearance'].includes(r):r===a[0];
      a[1].setAttribute('aria-pressed',String(selected));
      a[1].disabled=equityPaused&&a[0]!=='my-appearance';
    });
    mobileModeButtons.forEach(function(a){a[1].setAttribute('aria-pressed',String(a[0]===mobileMode));});
    syncMobileSections();
    dt458SyncExtras();
    if(mobileUI&&!mobileLayout.hidden)panel.style.setProperty('--dt458-menu-top',mobileNav.offsetHeight+'px');
    var u=mobileFooter.querySelector('[data-mobile-undo]'),p=mobileLayout.querySelector('[data-mobile-pause]');
    u.disabled=equityPaused||!equityHistory.length;
    p.textContent=equityPaused?w('resume','Resume'):w('pause','Pause');
    p.setAttribute('aria-pressed',String(equityPaused));
  }
  var mobileSections=null, mobileSectionButtons=[], mobileWorkspaceAnchor=null, mobileProfileAnchor=null, mobileProfilePane=null;
  function syncMobileSections(){
    if(!mobileSections)return;
    var r=currentRoute(), isGroup=r.indexOf('group:')===0, isProfiles=r==='tab:profiles';
    var show=mobileUI&&!equityPaused&&!workspaceFull&&(r==='home'||isGroup||isProfiles);
    mobileSections.hidden=!show;
    // Move the original controls, never clone them. Restore exact desktop locations.
    var openEntry=show&&mobileSectionButtons.find(function(entry){return r===entry[0];});
    var groupInPlace=openEntry&&isGroup&&openEntry[1].nextElementSibling===workspaceTabs&&workspaceTabs.nextElementSibling===workspace;
    var profileInPlace=openEntry&&isProfiles&&mobileProfilePane&&openEntry[1].nextElementSibling===mobileProfilePane;
    if(!groupInPlace&&workspace.parentNode===mobileSections)mobileWorkspaceAnchor.after(workspaceTabs,workspace);
    if(!profileInPlace&&mobileProfilePane&&mobileProfilePane.parentNode===mobileSections)mobileProfileAnchor.after(mobileProfilePane);
    mobileSectionButtons.forEach(function(entry){
      var open=show&&r===entry[0];entry[1].setAttribute('aria-expanded',String(open));
      if(open){
        if(isGroup&&!groupInPlace)entry[1].after(workspaceTabs,workspace);
        else if(isProfiles&&mobileProfilePane&&!profileInPlace)entry[1].after(mobileProfilePane);
      }
    });
  }
  function initMobileSections(){
    mobileSections=document.createElement('div');
    mobileSections.className='dt-mobile-sections';
    mobileSections.hidden=true;
    var readShortcut=wsButton('','dt-mobile-read-page',function(){
      var src=sourceButton('speak');
      if(src&&!src.disabled)src.click();
    });
    readShortcut.append(wsIcon('understand'),wsText('span','',w('dtMobileReadPage','Read page')));
    mobileSections.append(readShortcut);
    if(!workspace.id)workspace.id='dt-mobile-shared-tools';
    mobileWorkspaceAnchor=document.createComment('mobile workspace original position');
    workspaceTabs.before(mobileWorkspaceAnchor);
    mobileProfilePane=document.getElementById('lbab-tabpanel-profiles');
    if(mobileProfilePane){
      mobileProfileAnchor=document.createComment('mobile profiles original position');
      mobileProfilePane.before(mobileProfileAnchor);
    }
    var options=[['tab:profiles','Smart Profiles','personal'],['group:see','See','see'],['group:understand','Read','understand'],['group:hearing','Hear','hearing'],['group:calm','Focus','calm'],['group:interact','Interact','interact']];
    options.forEach(function(a){
      if(!validRoute(a[0]))return;
      var b=wsButton('','dt-mobile-section',function(){
        if(currentRoute()===a[0])equityHome(false);
        else routeTo(a[0]);
      });
      b.dataset.section=a[2];
      var label=a[2]==='personal'?wsLabel('profiles','Smart Profiles'):w(wsGroups[a[2]][2],a[1]);
      b.dataset.dt458Label=label;
      var badge=wsText('span','dt458-count','');
      badge.hidden=true;
      badge.setAttribute('aria-hidden','true');
      b.append(wsIcon(a[2]),wsText('span','',label),badge,dt458Arrow('down','dt-mobile-chevron'));
      b.setAttribute('aria-expanded','false');
      b.setAttribute('aria-controls',a[2]==='personal'?'lbab-tabpanel-profiles':workspace.id);
      mobileSections.append(b);
      mobileSectionButtons.push([a[0],b]);
    });
    inlineBody.insertBefore(mobileSections,workspaceTabs);
  }
  // 0.9.45.8: presentation only; reuse the existing routes and preference engine.
  var dt458MenuToggle=null,dt458MenuShade=null,dt458Reset=null;
  function dt458Arrow(dir,cls){
    var ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
    Object.entries({
      viewBox:'0 0 20 20',
      width:20,
      height:20,
      fill:'none',
      stroke:'currentColor',
      'stroke-width':2,
      'stroke-linecap':'round',
      'stroke-linejoin':'round',
      'aria-hidden':'true',
      focusable:'false',
      class:cls||''
    }).forEach(function(a){
      svg.setAttribute(a[0],a[1]);
    });
    p.setAttribute('d',dir==='left'?'M16 10H4m6-6-6 6 6 6':dir==='right'?'M7 4l6 6-6 6':'M4 7l6 6 6-6');
    svg.append(p);
    return svg;
  }
  function dt458Parent(r){
    if(r==='section:notes')return routeHistory[routeHistory.length-2]==='group:interact'?'group:interact':'group:understand';
    if(r==='section:nav')return 'group:interact';
    if(r==='tab:dictionary'||r==='tab:studios')return 'group:understand';
    if(r==='typography'||r==='website-colours')return 'group:see';
    if(r.indexOf('detail:')===0)return 'group:'+r.slice(7);
    return null;
  }
  function dt458Back(){routeBack();}
  function dt458CloseMenu(focus){
    if(!mobileLayout||!dt458MenuToggle)return;
    mobileLayout.hidden=true;
    dt458MenuShade.hidden=true;
    dt458MenuToggle.setAttribute('aria-expanded','false');
    inlineBody.inert=false;
    mobileFooter.inert=false;
    if(focus&&mobileUI&&!panel.hidden)dt458MenuToggle.focus({
      preventScroll:true
    });
  }
  function dt458OpenMenu(){
    mobileLayout.hidden=false;
    dt458MenuShade.hidden=false;
    dt458MenuToggle.setAttribute('aria-expanded','true');
    panel.style.setProperty('--dt458-menu-top',mobileNav.offsetHeight+'px');
    inlineBody.inert=true;
    mobileFooter.inert=true;
    var first=mobileLayout.querySelector('button:not(:disabled)');
    if(first)first.focus({
      preventScroll:true
    });
  }
  function dt458Counts(){
    var active=new Set(activeKeys()), result={
      personal:prefs.preset!=='standard'&&prefs.preset!=='custom'?1:0
    };
    var groups={
      see:['size','contrast','font','zoom','spacing','center','textspacing','darktext','mono','align','grayscale','colour','typography','website-colours'],
      understand:['guide','localvoice','follow','clickread','imagereader'],
      hearing:['captions','soundalert','mute','stopauto','hearingVolume'],
      calm:['motion','calm','mask','images'],
      interact:['bigtargets','focus','underline','cursor','highlight']
    };
    Object.keys(groups).forEach(function(k){
      result[k]=groups[k].filter(function(a){
        return active.has(a);
      }).length;
    });
    return result;
  }
  function dt458Profiles(){
    if(!mobileProfilePane)return;
    mobileProfilePane.querySelectorAll('[data-lbab-preset]').forEach(function(b){
      var k=b.dataset.lbabPreset, on=k===prefs.preset, strong=b.querySelector('strong'), state=b.querySelector('.dt458-profile-state'), chips=b.closest('.lbab-presets').querySelector('.dt458-profile-chips[data-profile="'+k+'"]');
    if(!mobileUI){
        b.removeAttribute('role');
        b.removeAttribute('aria-checked');
        b.setAttribute('aria-pressed',String(on));
        if(state)state.remove();
        if(chips)chips.remove();
        if(strong&&strong.dataset.dt458Original){
          strong.textContent=strong.dataset.dt458Original;
          delete strong.dataset.dt458Original;
        }return;
      }
    b.removeAttribute('role');b.removeAttribute('aria-checked');b.setAttribute('aria-pressed',String(on));
    if(state)state.remove();
    if(!on){if(chips)chips.remove();return;}
    if(!chips){
        chips=document.createElement('div');
        chips.className='dt458-profile-chips';
        chips.dataset.profile=k;
        b.closest('.dt473-profile-card').after(chips);
      }
    var items=Array.from(document.querySelectorAll('#lbab-ps-list li')).map(function(li){
        return li.textContent;
      });
      var signature=JSON.stringify(items);
      if(chips.dataset.signature!==signature){
        chips.dataset.signature=signature;
        chips.replaceChildren();
        items.forEach(function(t){
          chips.append(wsText('span','','✓ '+t));
        });
      }
  });}
  function dt458SyncExtras(){
    if(!mobileSections)return;
    var r=currentRoute(), parent=mobileUI?dt458Parent(r):null;
    panel.toggleAttribute('data-dt458-subpage',!!parent);
    var counts=dt458Counts();
    mobileSectionButtons.forEach(function(a){
      var b=a[1],n=counts[b.dataset.section]||0, badge=b.querySelector('.dt458-count'),label=b.dataset.dt458Label;
      var name=b.dataset.section==='personal'?dt472Name():'';
      badge.hidden=!n&&!name;
      badge.textContent=name?'✓ '+name:n+' on';
      b.setAttribute('aria-label',label+(name?', '+name+' ('+w('active','Active')+')':n?', '+n+(n===1?' tool on':' tools on'):''));
    });
    dt458Profiles();
    if(dt458Reset){
      var done=mobileUI&&r!=='home'&&!equityPaused;
      dt458Reset.textContent=done?'Done':'Reset all tools';
      dt458Reset.dataset.done=String(done);
    }
  }
  function initMobileNav(){
    var backdrop=document.createElement('div');
    backdrop.className='dt457-backdrop';
    backdrop.setAttribute('aria-hidden','true');
    backdrop.addEventListener('click',function(){
      if(mobileUI&&mobileMode==='half'&&!panel.hidden)closePanel(true);
    });
    panel.before(backdrop);
    mobileNav=document.createElement('div');mobileNav.className='dt-mobile-nav';
    var header=document.createElement('div');header.className='dt-mobile-header';
    var brand=wsButton('','dt-mobile-brand',function(){
      equityHome(true);
    });
    brand.setAttribute('aria-label','Display Tools — '+w('wsDashboard','Dashboard'));
    brand.append(inlineBrand.querySelector('svg').cloneNode(true),wsText('span','',trigger.querySelector('.lbab-trigger-label').textContent.trim()));
    var mobileMark=inlineBrand.querySelector('svg').cloneNode(true);
    mobileMark.classList.add('dt-mobile-mark');
    trigger.querySelector('.lbab-trigger-icon').append(mobileMark);
    var close=wsButton('×','dt-mobile-close',function(){
      closePanel(true);
    });
    close.setAttribute('aria-label',w('panelClose','Close display tools'));
    close.setAttribute('aria-keyshortcuts','Escape');
    header.append(brand,close);
    mobileNav.append(header);
    var tabs=document.createElement('div');
    tabs.className='dt-mobile-tabs';
    tabs.setAttribute('role','group');
    tabs.setAttribute('aria-label','Mobile navigation');
    function link(container,r,label,icon){
      if(!validRoute(r))return;
      var b=wsButton('','dt-mobile-button',function(){
        dt458CloseMenu(false);
        if(r==='home')equityHome(true);
        else if(currentRoute()===r)dt458MenuToggle.focus({
          preventScroll:true
        });
        else routeTo(r);
      });
      if(icon)b.append(wsIcon(icon));
      b.append(wsText('span','',label));
      container.append(b);
      mobileRouteButtons.push([r,b]);
      return b;
    }
    link(tabs,'more',w('wsAll','All tools'),'search');
    link(tabs,'my-list',w('wsMyPanels','My Panels'),'layout');
    mobileFooter=document.createElement('div');mobileFooter.className='dt-mobile-footer';
    var row=document.createElement('div');row.className='dt-mobile-tabs';
    link(row,'my-appearance','Appearance','spark');
    link(row,'active',w('wsActiveShort','Active tools'),'personal');
    var mobileNotes=link(row,'section:notes',notesLabel(),'notes');
    mobileNotes.querySelector('span').classList.add('dt-notes-mobile-label');
    mobileNotes.setAttribute('data-dt-notes-shortcut','');
    var actions=document.createElement('div');actions.className='dt-mobile-tabs';
    var undo=wsButton(w('inlineUndo','Undo'),'dt-mobile-button',function(){
      equityUndo();
      syncMobileNav();
    });
    undo.dataset.mobileUndo='true';
    var pause=wsButton(w('pause','Pause'),'dt-mobile-button',function(){
      dt458CloseMenu(true);
      equityPause();
      syncMobileNav();
    });
    pause.dataset.mobilePause='true';
    var mobileLayoutToggle=dt458MenuToggle=wsButton(w('dt458Menu','Menu'),'dt-mobile-button',function(){
      if(mobileLayout.hidden)dt458OpenMenu();
      else dt458CloseMenu(true);
    });
    mobileLayoutToggle.setAttribute('aria-label','Display Tools menu');
    mobileLayoutToggle.setAttribute('aria-expanded','false');
    mobileLayoutToggle.setAttribute('aria-controls','dt-mobile-layout');
    actions.append(undo);
    mobileFooter.append(actions);
    header.insertBefore(mobileLayoutToggle,close);
    mobileLayout=document.createElement('div');
    mobileLayout.id='dt-mobile-layout';
    mobileLayout.className='dt-mobile-layout';
    mobileLayout.hidden=true;
    mobileLayout.setAttribute('aria-label','Display Tools menu');
    mobileLayout.append(wsText('strong','dt458-menu-heading','Go to'),tabs,row,wsText('strong','dt458-menu-heading','Panel'),pause);
    mobileLayout.append(wsText('strong','','Panel size'));
    var sizes=document.createElement('div');
    sizes.className='dt-mobile-tabs';
    [['compact','Compact'],['half','Half screen'],['full','Full screen']].forEach(function(a){
      var b=wsButton(a[1],'dt-mobile-button',function(){
        mobileMode=a[0];
        root.dataset.dtMobileMode=mobileMode;
        mobileSave();
        syncMobileNav();
        dt458CloseMenu(true);
      });
      sizes.append(b);
      mobileModeButtons.push([a[0],b]);
    });
    mobileLayout.append(sizes,wsText('strong','dt458-menu-heading','Launcher'),wsText('span','','Launcher position'));
    var positions=document.createElement('div');
    positions.className='dt-mobile-positions';
    [['Top left',0,0],['Top right',1,0],['Middle left',0,.5],['Middle right',1,.5],['Bottom left',0,1],['Bottom right',1,1]].forEach(function(a){
      positions.append(wsButton(a[0],'dt-mobile-button',function(){
        var v=viewport(),b=dimensions(),bw=b.w||52,bh=b.h||52;
        setPosition(a[1]===0?edge:v.w-bw-edge,edge+(v.h-bh-edge*2)*a[2],true);
        savedOpenPosition={
          x:x,
          y:y
        };
        dt458CloseMenu(true);
      }));
    });
    mobileLayout.append(positions);
    [['Lock launcher','locked'],['Snap to screen edge','snap']].forEach(function(a){
      var l=document.createElement('label'),c=document.createElement('input');
      c.type='checkbox';
      c.checked=a[1]==='locked'?mobileLocked:mobileSnap;
      c.addEventListener('change',function(){
        if(a[1]==='locked')mobileLocked=c.checked;
        else mobileSnap=c.checked;
        mobileSave();
        dt458CloseMenu(true);
      });
      l.append(c,document.createTextNode(a[0]));
      mobileLayout.append(l);
    });
    mobileLayout.append(wsButton('Reset launcher position','dt-mobile-button',function(){
      defaultPosition(config.side==='left'?'left':'right');
      savedOpenPosition={
        x:x,
        y:y
      };
      dt458CloseMenu(true);
    }));
    dt458MenuShade=document.createElement('div');
    dt458MenuShade.className='dt458-menu-shade';
    dt458MenuShade.hidden=true;
    dt458MenuShade.setAttribute('aria-hidden','true');
    dt458MenuShade.addEventListener('click',function(){
      dt458CloseMenu(true);
    });
    panel.append(dt458MenuShade,mobileLayout);
    mobileLayout.addEventListener('keydown',function(e){
      if(e.key!=='Tab')return;
      var list=Array.from(mobileLayout.querySelectorAll('button:not(:disabled),input:not(:disabled)'));
      if(!list.length)return;
      if(e.shiftKey&&document.activeElement===list[0]){
        e.preventDefault();
        list[list.length-1].focus();
      }else if(!e.shiftKey&&document.activeElement===list[list.length-1]){
        e.preventDefault();
        list[0].focus();
      }
    });
    var reset=panel.querySelector('.lbab-reset');
    if(reset){
      var b=dt458Reset=wsButton('Reset all tools','dt-mobile-button dt-mobile-reset',function(){
        if(b.dataset.done==='true'){
          routeBack();
        }else{
          reset.click();
          syncMobileNav();
        }
      });
      actions.append(b);
    }
    var statement=panel.querySelector('.lbab-statement a');
    if(statement){
      var st=statement.cloneNode(true);
      st.classList.add('dt-mobile-statement');
      mobileFooter.append(st);
    }
    panel.insertBefore(mobileNav,inlineBody);
    panel.append(mobileFooter);
    initMobileSections();
    syncMobileNav();
  }
  function initInline(){
    inlineBody=panel.querySelector('.lbab-panel-body');
    mainCards=home.querySelector('.lbab-equity-cards');
    shortcutPane=home.querySelector('.lbab-equity-shortcuts');
    inlineNav=document.createElement('div');inlineNav.className='lbab-inline-nav';
    inlineMain=document.createElement('div');inlineMain.className='lbab-inline-main';
    var actions=document.createElement('div');actions.className='lbab-inline-actions';
    var lead=document.createElement('div');lead.className='lbab-inline-lead';
    var shortLabels={
      see:i18n.inlineDisplay||'Display',
      understand:i18n.inlineReading||'Reading',
      calm:i18n.inlineFocusGroup||'Focus',
      interact:i18n.inlineInteract||'Interact'
    };
    mainCards.querySelectorAll('[data-equity-group]').forEach(function(b){
      var key=b.dataset.equityGroup,g=wsGroups[key],label=b.querySelector('strong'),full=groupTitle(key);
      b.setAttribute('aria-label',full);
      b.title=full;
      label.textContent=full;
      label.className='lbab-ws-full-label';
      var oldIcon=b.querySelector('svg');
      if(oldIcon)oldIcon.replaceWith(wsIcon(key));
      var short=wsText('span','lbab-ws-short-label',w(g[2],g[3]));
      b.append(short);
      if(key==='interact')b.append(wsText('span','lbab-dashboard-more',w('wsPanelMore','More — Interact')));
    });
    var grip=document.getElementById('lbab-dock-grip');
    var brandName=trigger.querySelector('.lbab-trigger-label').textContent.trim();
    function brandHome(cls){
      var b=wsButton('',cls+' lbab-brand-home',function(){equityHome(true);});
      b.setAttribute('aria-label',brandName+' — '+w('wsDashboard','Dashboard'));
      b.title=brandName+' — '+w('wsBrandHome','Main menu');
      var emblem=document.createElementNS('http://www.w3.org/2000/svg','svg');
      emblem.setAttribute('viewBox','0 0 48 48');
      emblem.setAttribute('aria-hidden','true');
      emblem.setAttribute('focusable','false');
      emblem.classList.add('lbab-brand-mark');
      // Static, local vector mark; no external assets or user HTML.
      emblem.innerHTML='<rect x="1" y="1" width="46" height="46" rx="10" fill="#f4f8ef"/><path d="M7 19Q24 1 41 19Q24 37 7 19Z" fill="none" stroke="#204b3b" stroke-width="1.8"/><text x="24" y="23" text-anchor="middle" font-size="12" font-weight="800" fill="#204b3b">Aa</text>'+['#397ca9','#388969','#a66b23','#7857af','#b25c4c'].map(function(c,i){
        return '<circle cx="'+(10+i*7)+'" cy="38" r="2.8" fill="'+c+'"/>';
      }).join('');
      var copy=wsText('span','lbab-brand-copy','');
      copy.append(wsText('span','lbab-brand-name',brandName),wsText('span','lbab-brand-destination',w('wsDashboard','Dashboard')));
      b.append(emblem,copy);return b;
    }
    inlineBrand=brandHome('lbab-inline-brand');
    sideBrand=brandHome('lbab-side-brand');sideBrand.hidden=true;
    drawerNav=document.createElement('div');
    drawerNav.className='lbab-drawer-navigation';
    drawerNav.setAttribute('role','group');
    drawerNav.setAttribute('aria-label',w('navigation','Navigation'));
    drawerNav.hidden=true;
    forwardButton=wsButton(w('wsForward','Forward')+' →','lbab-history-forward',routeForward);
    drawerNav.append(forwardButton);
    lead.append(inlineBrand,sideBrand,grip,dockBack);
    quickRow=document.createElement('div');
    quickRow.className='lbab-inline-quick';
    inlineMain.append(mainCards,quickRow);
    inlineGear=document.createElement('button');
    inlineGear.type='button';
    inlineGear.className='lbab-inline-icon lbab-inline-settings';
    inlineGear.textContent='⚙';
    inlineGear.setAttribute('aria-label',w('wsLayout','Layout'));
    inlineGear.title=w('wsLayout','Layout');
    inlineGear.addEventListener('click',function(){
      if(!layoutRoute(currentRoute())){
        routeTo('settings','location');
      }
    });
    var pin=document.getElementById('lbab-dock-pin'), hide=document.getElementById('dt-panel-close');
    var undo=safety.querySelector('[data-equity-undo]'), pause=safety.querySelector('[data-equity-pause]');
    [pin,undo,pause].forEach(function(b){
      b.classList.add('lbab-inline-icon');
      b.setAttribute('aria-label',b.textContent.trim());
      b.title=b.textContent.trim();
    });
    dt4510UndoButton=undo;dt4510UndoTitle=undo.title;
    dt4510UndoTip=wsText('span','dt4510-undo-tip',dt4510UndoTitle);
    dt4510UndoTip.hidden=true;
    dt4510UndoTip.setAttribute('aria-hidden','true');
    panel.append(dt4510UndoTip);
    ['pointerenter','focus'].forEach(function(e){undo.addEventListener(e,dt4510ShowUndoTip);});
    ['pointerleave','blur','click'].forEach(function(e){undo.addEventListener(e,dt4510HideUndoTip);});
    window.addEventListener('resize',dt4510HideUndoTip,{passive:true});
    var pinSvg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    pinSvg.setAttribute('viewBox','0 0 24 24');
    pinSvg.setAttribute('width','21');
    pinSvg.setAttribute('height','21');
    pinSvg.setAttribute('fill','none');
    pinSvg.setAttribute('stroke','currentColor');
    pinSvg.setAttribute('stroke-width','1.8');
    pinSvg.setAttribute('stroke-linecap','round');
    pinSvg.setAttribute('stroke-linejoin','round');
    pinSvg.setAttribute('aria-hidden','true');
    pinSvg.setAttribute('focusable','false');
    var pinPath=document.createElementNS('http://www.w3.org/2000/svg','path');
    pinPath.setAttribute('d','M15 4l5 5-3 1-2 5 1 2-9-9 2 1 5-2 1-3zM11 13l-7 7');
    pinSvg.appendChild(pinPath);
    pin.appendChild(pinSvg);
    dockBack.setAttribute('aria-label',i18n.inlineBack||dockBack.textContent.trim());
    dockBack.title=i18n.inlineBack||'Back';
    dockBack.classList.add('lbab-inline-icon');
    dockBack.setAttribute('aria-label',w('inlineBack','Back'));
    dockBack.textContent=w('inlineBack','Back');
    function actionLabel(b,label){
      var t=document.createElement('span');t.className='lbab-inline-label';t.textContent=label;
      Array.from(b.childNodes).forEach(function(n){if(n.nodeType===3)b.removeChild(n);});
      b.appendChild(t);
    }
    actionLabel(undo,i18n.inlineUndo||'Undo');
    actionLabel(pause,i18n.pause||'Pause');
    actionLabel(pin,i18n.inlinePin||'Keep open');
    var gearSymbol=document.createElement('span');
    gearSymbol.className='lbab-inline-gear-symbol';
    gearSymbol.setAttribute('aria-hidden','true');
    gearSymbol.textContent='⚙';
    actionLabel(inlineGear,w('wsLayout','Layout'));inlineGear.prepend(gearSymbol);
    // The X is a direct child of the panel, outside every scrolling region.
    panel.prepend(hide);
    hide.append(wsText('span','dt-side-hide-label',w('inlineHide','Hide')));
    hide.removeAttribute('title'); // Visible X / Hide and accessible name already describe the action.
    workspaceAll=wsButton(w('wsAll','All tools'),'lbab-ws-navbutton',function(){
      routeTo('more');
    });
    workspaceAll.replaceChildren(wsIcon('search'),wsText('span','lbab-ws-navlabel',w('wsAll','All tools')));
    workspaceAll.setAttribute('aria-label',w('wsAll','All tools'));
    workspaceAll.id='lbab-ws-all';
    workspaceForMe=wsButton(w('wsMyPanels','My Panels'),'lbab-ws-navbutton',function(){
      if(!equityPaused)routeTo('my-list');
    });
    workspaceForMe.replaceChildren(wsIcon('personal'),wsText('span','lbab-ws-navlabel',w('wsMyPanels','My Panels')));
    workspaceForMe.id='lbab-ws-forme';
    // 0.9.47.1: direct desktop access to the existing profile view.
    workspaceProfiles=wsButton(w('wsProfiles','Profiles'),'lbab-ws-navbutton',function(){
      routeTo('tab:profiles');
    });
    workspaceProfiles.id='lbab-ws-profiles';
    workspaceProfiles.replaceChildren(wsIcon('profiles'),wsText('span','lbab-ws-navlabel',w('wsProfiles','Profiles')));
    workspaceProfiles.setAttribute('aria-label',w('wsProfiles','Profiles'));
    workspaceProfiles.setAttribute('aria-controls','lbab-tabpanel-profiles');
    workspaceProfiles.setAttribute('aria-expanded','false');
    // Exit full screen lives in the persistent bar (where Back sits; Back is hidden in full screen) so it is reachable from every route, including Dictionary.
    workspaceClose=wsButton(w('wsExitFull','Exit full screen'),'lbab-ws-close lbab-inline-icon',function(){
      if(workspaceFull)setWorkspaceFull(false);
    });
    workspaceClose.id='lbab-ws-exit-full';
    workspaceClose.hidden=true;
    lead.append(workspaceClose);
    var activeButton=wsButton(w('wsActive','My active tools'),'lbab-ws-navbutton',function(){
      routeTo('active');
    });
    activeButton.id='lbab-ws-active';
    activeButton.replaceChildren(wsIcon('personal'),wsText('span','lbab-ws-navlabel',w('wsActiveShort','Active tools')));
    activeButton.setAttribute('aria-label',w('wsActive','My active tools'));
    var appearanceButton=wsButton('My Appearance','lbab-ws-navbutton',function(){
      routeTo('my-appearance');
    });
    appearanceButton.id='lbab-ws-appearance';
    appearanceButton.replaceChildren(wsIcon('spark'),wsText('span','lbab-ws-navlabel','My Appearance'));
    var notesNav=wsButton('','lbab-ws-navbutton',openMyNotes);
    notesNav.id='lbab-ws-notes';
    notesNav.setAttribute('data-dt-notes-shortcut','');
    notesNav.append(wsIcon('notes'),wsText('span','lbab-ws-navlabel',say('noteTitle','My notes')),wsText('span','dt-notes-badge',''));
    notesNav.hidden=true;
    actions.append(workspaceAll,workspaceProfiles,workspaceForMe,appearanceButton,notesNav,undo,pause,activeButton,inlineGear);
    /* 0.9.48 RC3 order: All tools, Profiles, My Panels, My Appearance, My notes, Undo, Pause. */syncNotesNavigation();
    fullLead=lead;
    fullActions=actions;
    fullHeader=document.createElement('div');
    fullHeader.className='lbab-full-exit-row';
    fullHeader.hidden=true;
    workspace=document.createElement('section');workspace.className='lbab-ws-workspace';workspace.hidden=true;
    workspaceHeader=document.createElement('div');workspaceHeader.className='lbab-ws-header';
    var titles=document.createElement('div');
    workspaceTitle=wsText('h3','lbab-ws-heading','');
    workspaceDesc=wsText('p','lbab-ws-intro','');
    titles.append(workspaceTitle,workspaceDesc);
    workspaceHeader.append(titles);
    workspaceSearch=document.createElement('input');
    workspaceSearch.type='search';
    workspaceSearch.className='lbab-ws-search';
    workspaceSearch.placeholder=w('wsSearch','Search tools');
    workspaceSearch.setAttribute('aria-label',w('wsSearch','Search tools'));
    workspaceSearch.hidden=true;
    workspaceSearch.addEventListener('input',function(){
      var q=workspaceSearch.value.toLocaleLowerCase().trim(),n=0;
      workspaceGrid.querySelectorAll('.lbab-ws-card').forEach(function(a){
        a.hidden=!!q&&a.dataset.wsSearch.indexOf(q)<0;
        if(!a.hidden)n++;
      });
      workspaceEmpty.hidden=n!==0;
    });
    var workspaceEmpty=wsText('p','lbab-ws-empty',w('wsNoResults','No matching tools.'));
    workspaceEmpty.hidden=true;
    workspaceGrid=document.createElement('div');workspaceGrid.className='lbab-ws-grid';
    workspacePersonal=document.createElement('div');
    workspacePersonal.className='lbab-ws-personal';
    workspacePersonal.hidden=true;
    [['simple','wsSimple','Simple'],['standard','wsStandard','Standard'],['detailed','wsDetailed','Detailed']].forEach(function(v){
      var b=wsButton(w(v[1],v[2]),'lbab-ws-control',function(){
        density=v[0];
        write(densityKey,density);
        root.dataset.wsDensity=density;
        workspacePersonal.querySelectorAll('button').forEach(function(t){
          t.setAttribute('aria-pressed',String(t.dataset.wsDensity===density));
        });
      });
      b.dataset.wsDensity=v[0];
      var label=b.textContent, preview=wsText('span','lbab-density-preview','');
      preview.setAttribute('aria-hidden','true');
      preview.dataset.densityPreview=v[0];
      for(var i=0;i<(v[0]==='simple'?2:v[0]==='standard'?4:6);i++)preview.append(wsText('i','lbab-density-tile',''));
      var desc={
        simple:['wsSimpleDesc','Larger controls, fewer items at first.'],
        standard:['wsStandardDesc','A balanced set of everyday tools.'],
        detailed:['wsDetailedDesc','More controls visible in each category.']
      }[v[0]];
      b.replaceChildren(preview,wsText('strong','lbab-density-name',label),wsText('span','lbab-density-desc',w(desc[0],desc[1])));
      workspacePersonal.append(b);
    });
    workspacePersonal.append(wsText('p','lbab-ws-intro',w('wsDensityHint','All preferences remain available in All tools.')));
    workspaceTools=document.createElement('div');
    workspaceTools.className='lbab-ws-layout';
    workspaceTools.hidden=true;
    workspaceFullButton=wsButton(w('wsFull','Full screen'),'lbab-ws-control',function(){
      setWorkspaceFull(!workspaceFull);
    });
    var sizePart=document.createElement('div');
    sizePart.className='lbab-layout-part';
    sizePart.append(workspaceFullButton,wsButton(w('wsResetPanelSize','Reset panel size'),'lbab-ws-control',resetPanelDimensions));
    layoutParts.size=sizePart;
    workspaceTools.append(sizePart);
    
    var advanced=document.createElement('details');
    advanced.className='lbab-layout-advanced';
    advanced.append(wsText('summary','',w('wsAdvancedLayout','Advanced layout')));
    var bp=document.getElementById('lbab-section-position');
    if(bp)advanced.append(wsButton(bp.textContent.trim(),'lbab-ws-control',function(){
      routeTo('section:position');
    }));
    workspace.append(workspaceHeader,workspaceSearch,workspaceEmpty,workspaceGrid,workspacePersonal,workspaceTools);
    var sideTools=document.createElement('div'),sideLayout=document.createElement('div');
    sideTools.className=sideLayout.className='dt-side-drawer-actions';sideTools.hidden=sideLayout.hidden=true;
    workspaceHeader.after(sideTools,sideLayout);
    inlineBody.insertBefore(workspace,home);
    dashboard=document.createElement('section');dashboard.className='lbab-dashboard';dashboard.hidden=true;
    var dashHead=document.createElement('div');dashHead.className='lbab-dashboard-header';
    var dashTitle=document.createElement('div');
    dashTitle.append(wsText('h3','lbab-dashboard-heading',w('wsPanelTitle','What would help you today?')));
    dashboardHint=wsText('p','lbab-dashboard-hint','');dashTitle.append(dashboardHint);
    dashHead.append(dashTitle);
    dashHead.hidden=true;
    var toolbarMode=panelModeControl();
    toolbarMode.classList.add('lbab-toolbar-mode');
    lead.insertBefore(toolbarMode,grip);
    dashboardCards=document.createElement('div');dashboardCards.className='lbab-dashboard-cards';
    dashboardExtras=document.createElement('div');
    dashboardExtras.className='lbab-dashboard-extras';
    dashboardExtras.hidden=true;
    dashboardQuick=document.createElement('div');
    dashboardQuick.className='lbab-dashboard-quick';
    dashboardQuick.hidden=true;
    dashboard.append(dashHead,dashboardCards,dashboardExtras,dashboardQuick);
    inlineBody.insertBefore(dashboard,home);
    inlineBody.insertBefore(drawerNav,inlineBody.firstChild);
    workspaceTabs=document.createElement('div');
    workspaceTabs.className='lbab-workspace-tabs';
    workspaceTabs.setAttribute('role','group');
    workspaceTabs.setAttribute('aria-label',w('wsTabSections','Workspace sections'));
    workspaceTabs.hidden=true;
    inlineBody.insertBefore(workspaceTabs,workspace);
    var live=document.getElementById('lbab-equity-status');
    if(live){
      live.classList.add('lbab-inline-live');
      root.appendChild(live);
    }
    var importStatus=document.getElementById('lbab-equity-import-status');
    if(importStatus){
      importStatus.removeAttribute('aria-live');
      importStatus.removeAttribute('role');
      importStatus.hidden=true;
    }
    equityToast=document.createElement('div');
    equityToast.className='lbab-equity-toast';
    equityToast.id='lbab-equity-toast';
    equityToast.hidden=true;
    equityToastText=document.createElement('span');
    equityToastText.id='lbab-equity-toast-text';
    equityToast.appendChild(equityToastText);
    var dismiss=document.createElement('button');
    dismiss.type='button';
    dismiss.textContent='×';
    dismiss.setAttribute('aria-label',i18n.inlineDismiss||'Dismiss message');
    equityToast.appendChild(dismiss);
    dismiss.addEventListener('click',function(){
      clearEquityNotice();
      if(panel.hidden)trigger.focus({
        preventScroll:true
      });
      else if(!dockBack.hidden)dockBack.focus({
        preventScroll:true
      });
      else inlineGear.focus({
        preventScroll:true
      });
    });
    root.appendChild(equityToast);
    root.addEventListener('click',function(e){if(!equityToast.contains(e.target))clearEquityNotice();},true);
    window.addEventListener('resize',placeEquityNotice);
    window.addEventListener('scroll',placeEquityNotice,true);
    document.addEventListener('focusin',placeEquityNotice);
    // Show scroll affordance only where there is more content; never intercept keyboard scrolling.
    function updateOverflow(){
      var horizontal=inlineMain.scrollWidth>inlineMain.clientWidth+2;
      var atStart=Math.abs(inlineMain.scrollLeft)<2;
      var atEnd=Math.abs(inlineMain.scrollLeft)>=inlineMain.scrollWidth-inlineMain.clientWidth-2;
      inlineMain.dataset.moreStart=String(horizontal&&!atStart);
      inlineMain.dataset.moreEnd=String(horizontal&&!atEnd);
    }
    inlineMain.addEventListener('scroll',updateOverflow,{passive:true});
    if(window.MutationObserver)new MutationObserver(updateOverflow).observe(inlineMain,{
      childList:true,
      subtree:true,
      attributes:true,
      attributeFilter:['hidden']
    });
    if(window.ResizeObserver)new ResizeObserver(updateOverflow).observe(inlineMain);
    inlineMain.addEventListener('focusin',function(e){
      var t=e.target;
      requestAnimationFrame(function(){
        if(document.activeElement!==t||!inlineMain.contains(t))return;
        if(inlineMain.scrollWidth>inlineMain.clientWidth+2){
          var a=t.getBoundingClientRect(),b=inlineMain.getBoundingClientRect();
          var dx=a.right>b.right-4?a.right-b.right+4:a.left<b.left+4?a.left-b.left-4:0;
          if(dx)inlineMain.scrollBy({left:dx,behavior:'instant'});
        }
        if(['left','right'].includes(root.dataset.dock)&&inlineMain.scrollHeight>inlineMain.clientHeight+2){
          var a=t.getBoundingClientRect(),b=inlineMain.getBoundingClientRect();
          if(a.top<b.top+2||a.bottom>b.bottom-2)t.scrollIntoView({
            block:'nearest',
            inline:'nearest',
            behavior:'instant'
          });
        }
        updateOverflow();
      });
    });
    sideRailControls={
      side:false,
      tools:sideTools,
      layout:sideLayout,
      size:sizePart,
      mode:toolbarMode,
      lead:lead,
      grip:grip,
      actions:actions,
      all:workspaceAll,
      myPanels:workspaceForMe,
      profiles:workspaceProfiles,
      appearance:appearanceButton,
      undo:undo,
      pause:pause,
      active:activeButton,
      gear:inlineGear
    };
    inlineNav.append(lead,inlineMain,actions);
    panel.insertBefore(inlineNav,inlineBody);
    panel.insertBefore(fullHeader,inlineNav);
    syncDockButtons();
    initWorkspaceResize();
    autoFitButton=wsButton(w('wsAutoFit','Fit panel to content'),'lbab-ws-control',function(){
      var d=sizingDirection();
      if(d==='left'||d==='right')return;
      fitStore[d]=!effectiveFit(d);
      write(fitKey,fitStore);
      placePanel();
    });
    autoFitButton.id='lbab-ws-autofit';
    advanced.append(autoFitButton,pin);
    var locationPart=document.createElement('div');
    locationPart.className='lbab-layout-part';
    locationPart.append(dockControls);
    layoutParts.location=locationPart;
    var advancedPart=document.createElement('div');
    advancedPart.className='lbab-layout-part';
    advanced.open=true;
    advancedPart.append(advanced);
    layoutParts.advanced=advancedPart;
    workspaceTools.append(locationPart,advancedPart);
    inlineBody.insertBefore(shortcutPane,home);
    document.getElementById('lbab-dock-size').hidden=true;
    panel.dataset.inlineReady='true';
    if(window.ResizeObserver){
      new ResizeObserver(function(){
        panel.toggleAttribute('data-wide-toolbar',panel.clientWidth>=1100);
      }).observe(panel);
    }applyAppearance();
    applyContentMode();
    var appearanceSection=document.getElementById('lbab-section-appearance');
    if(appearanceSection)appearanceSection.closest('details').append(wsButton(w('wsToolbarAppearance','Toolbar appearance'),'lbab-ws-control',function(){
      routeTo('toolbar-appearance');
    }));
    initEffectControls();
    quickRow.addEventListener('click',function(e){
      var b=e.target.closest('[data-inline-kind]');
      if(!b||b.disabled)return;
      if(b.dataset.inlineKind==='route')routeTo(b.dataset.inlineValue);
      else if(!equityPaused){
        var src=sourceButton(b.dataset.inlineValue);
        if(src&&!src.disabled)src.click();
        syncInline();
      }
    });
    // Keep the same existing speech control as the source of truth.
    if(window.MutationObserver&&speechStop){
      new MutationObserver(function(){
        syncInline();
        syncWorkspace();
      }).observe(speechStop,{
        attributes:true,
        attributeFilter:['disabled']
      });
    }
    var stored=read(routeKey);
    if(!mobileUI&&Array.isArray(stored)&&stored[0]==='home'&&stored.length<=12&&stored.every(validRoute)&&!stored.some(function(r){
      return r.indexOf('my-')===0;
    }))resetRouteHistory(stored);
    initMobileNav();renderRoute(false);
  }
  // Only portable presentation preferences: never include notes, form data, voice IDs, account or policy state.
  var portableBools=['center','mono','font','spacing','textspacing','align','bigtargets','focus','underline','cursor','motion','follow'];
  function portableValues(){
    var o={};
    portableBools.forEach(function(k){
      o[k]=prefs[k]===true;
    });
    o.size=prefs.size;
    o.rate=prefs.rate;
    o.contrastTheme=prefs.contrastTheme;
    return o;
  }
  function passportClean(obj){
    if(!obj||typeof obj!=='object'||Array.isArray(obj)||obj.schema!=='nuvipello-access-passport'||obj.version!==1||!obj.preferences||typeof obj.preferences!=='object'||Array.isArray(obj.preferences))return null;
    var raw=obj.preferences, out={}, count=0;
    for(var i=0;i<portableBools.length;i++){
      var k=portableBools[i];
      if(Object.prototype.hasOwnProperty.call(raw,k)){
        if(typeof raw[k]!=='boolean')return null;
        out[k]=raw[k];
        count++;
      }
    }
    if(Object.prototype.hasOwnProperty.call(raw,'size')){
      if(!valid(raw.size)||raw.size<100||raw.size>200||raw.size%10!==0)return null;
      out.size=raw.size;
      count++;
    }
    if(Object.prototype.hasOwnProperty.call(raw,'rate')){
      if(!valid(raw.rate)||raw.rate<.5||raw.rate>2)return null;
      out.rate=Math.round(raw.rate*100)/100;
      count++;
    }
    if(Object.prototype.hasOwnProperty.call(raw,'contrastTheme')){
      if(['off','bw','cream','yellow'].indexOf(raw.contrastTheme)<0)return null;
      out.contrastTheme=raw.contrastTheme;
      count++;
    }
    return count?out:null;
  }
  function showPassport(){if(!equityPaused&&passport)routeTo('passport');}
  function passportStatus(msg,persistent){
    var status=document.getElementById('lbab-equity-import-status');
    if(status)status.textContent=msg;
    equityNotice(msg,persistent);
  }
  function importPassport(){
    if(equityPaused)return;
    var input=document.getElementById('lbab-equity-import-file'), file=input&&input.files&&input.files[0];
    if(!file||file.size>8192){
      passportStatus(i18n.equityImportSelect||'Choose a JSON preference file (up to 8 KB).',true);
      return;
    }
    var reader=new FileReader();
    reader.onerror=function(){
      passportStatus(i18n.equityImportError||'Unsupported file. Nothing changed.',true);
    };
    reader.onload=function(){
      if(equityPaused||panel.hidden||passport.hidden)return;
      var vals=null;try{vals=passportClean(JSON.parse(reader.result));}catch(e){}
      if(!vals){passportStatus(i18n.equityImportError||'Unsupported file. Nothing changed.',true);return;}
      Object.keys(vals).forEach(function(k){
        prefs[k]=vals[k];
      });
      prefs.contrast=prefs.contrastTheme!=='off';
      if(prefs.mono)prefs.font=false;
      if(!prefs.motion)prefs.calm=false;
      pageStart='';
      markEdited();
      stopSpeech('');
      updatePreferences();
      input.value='';
      passportStatus(i18n.equityImportOk||'Preferences imported. You can undo this change.');
    };
    reader.readAsText(file);
  }

  // One visible Move control: drag, or activate to choose a position without dragging.
  var movePicker=null, moveGrip=null, moveTargets=null, moveSession=null, moveClickUntil=0;
  function closeMovePicker(restore){
    if(!movePicker||movePicker.hidden)return;
    if(movePicker.open)movePicker.close();
    movePicker.hidden=true;moveGrip.setAttribute('aria-expanded','false');
    if(restore&&!panel.hidden)moveGrip.focus({preventScroll:true});
  }
  function cancelMoveDrag(){
    if(!moveSession)return;
    var id=moveSession.id;moveSession=null;
    if(moveTargets)moveTargets.hidden=true;clearDockHint();
    if(moveGrip&&moveGrip.hasPointerCapture(id))moveGrip.releasePointerCapture(id);
  }
  function initMoveControl(){
    moveGrip=document.getElementById('lbab-dock-grip');
    moveGrip.replaceChildren(wsText('span','lbab-move-symbol','✥'),wsText('span','lbab-move-label',w('wsMove','Move')));
    moveGrip.firstChild.setAttribute('aria-hidden','true');
    moveGrip.firstChild.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M3 12h18M8 7l4-4 4 4M8 17l4 4 4-4M7 8l-4 4 4 4M17 8l4 4-4 4"/></svg>';
    moveGrip.setAttribute('aria-label',w('wsMove','Move'));
    moveGrip.title=w('wsMoveHelp','Drag to an edge or click to choose a position.');
    moveGrip.setAttribute('aria-expanded','false');moveGrip.setAttribute('aria-controls','lbab-move-picker');
    movePicker=document.createElement('dialog');
    movePicker.id='lbab-move-picker';
    movePicker.className='lbab-move-picker';
    movePicker.hidden=true;
    movePicker.setAttribute('role','dialog');
    movePicker.setAttribute('aria-modal','true');
    movePicker.setAttribute('aria-labelledby','lbab-move-heading');
    moveGrip.setAttribute('aria-haspopup','dialog');
    var title=wsText('h3','lbab-move-heading',w('wsMoveTitle','Move Display Tools'));
    title.id='lbab-move-heading';
    var desc=wsText('p','lbab-move-description',w('wsMoveHelp','Drag to an edge or click to choose a position.'));
    var grid=document.createElement('div');grid.className='lbab-move-options';
    moveTargets=document.createElement('div');
    moveTargets.className='lbab-move-targets';
    moveTargets.hidden=true;
    moveTargets.setAttribute('aria-hidden','true');
    var names=[['top','↑','wsMoveTop','Top'],['bottom','↓','wsMoveBottom','Bottom'],['left','←','wsMoveLeft','Left'],['right','→','wsMoveRight','Right'],['floating','◉','wsMoveFloating','Floating panel']];
    function commit(d){
      closeMovePicker(false);chooseDock(d);
      // Keep current route, expanded/compact state, dimensions and preferences.
      if(!panel.hidden){moveGrip.focus({preventScroll:true});equityNotice(w('wsMoveDone','Tools moved.'));}
    }
    names.forEach(function(a){
      var b=wsButton('', 'lbab-move-option',function(){commit(a[0]);});
      b.dataset.moveChoice=a[0];
      var sym=wsText('span','lbab-move-option-symbol',a[1]);
      sym.setAttribute('aria-hidden','true');
      b.append(sym,wsText('span','lbab-move-option-label',w(a[2],a[3])));grid.append(b);
      if(a[0]!=='floating'){
        var t=wsText('span','lbab-move-target',a[1]+' '+w(a[2],a[3]));
        t.dataset.moveTarget=a[0];
        moveTargets.append(t);
      }
    });
    var cancel=wsButton(w('wsMoveCancel','Cancel'),'lbab-move-cancel',function(){closeMovePicker(true);});
    movePicker.append(title,desc,grid,cancel);root.append(movePicker,moveTargets);
    function openPicker(){
      if(!movePicker.hidden){closeMovePicker(true);return;}
      if(panel.hidden||workspaceFull)return;
      grid.querySelectorAll('button').forEach(function(b){
        b.setAttribute('aria-pressed',String(b.dataset.moveChoice===dock));
      });
      movePicker.hidden=false;movePicker.showModal();moveGrip.setAttribute('aria-expanded','true');
      (grid.querySelector('[aria-pressed=true]')||grid.firstElementChild).focus({preventScroll:true});
    }
    moveGrip.addEventListener('click',function(e){
      if(Date.now()<moveClickUntil&&e.detail!==0){
        e.preventDefault();
        return;
      }openPicker();
    });
    moveGrip.addEventListener('pointerdown',function(e){
      if(e.button!==0||workspaceFull)return;
      moveClickUntil=0;moveSession={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
      try{moveGrip.setPointerCapture(e.pointerId);}catch(err){}
    });
    moveGrip.addEventListener('pointermove',function(e){
      var s=moveSession;if(!s||s.id!==e.pointerId)return;
      if(!s.moved&&Math.hypot(e.clientX-s.x,e.clientY-s.y)<8)return;
      s.moved=true;closeMovePicker(false);moveTargets.hidden=false;
      var d=edgeDock(e.clientX,e.clientY);
      moveTargets.querySelectorAll('[data-move-target]').forEach(function(t){
        t.dataset.active=String(t.dataset.moveTarget===d);
      });
      e.preventDefault();
    });
    moveGrip.addEventListener('pointerup',function(e){
      var s=moveSession;if(!s||s.id!==e.pointerId)return;
      var d=s.moved?edgeDock(e.clientX,e.clientY):null;
      if(s.moved)moveClickUntil=Date.now()+500;
      cancelMoveDrag();if(d)commit(d);
    });
    moveGrip.addEventListener('pointercancel',function(){
      if(moveSession&&moveSession.moved)moveClickUntil=Date.now()+500;
      cancelMoveDrag();
    });
    moveGrip.addEventListener('lostpointercapture',cancelMoveDrag);
    window.addEventListener('blur',cancelMoveDrag);
    // Native modal: background is inert; a backdrop press dismisses without activating the page.
    movePicker.addEventListener('click',function(e){
      if(e.target!==movePicker)return;
      var r=movePicker.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeMovePicker(true);
    });
    movePicker.addEventListener('cancel',function(e){e.preventDefault();closeMovePicker(true);});
    document.addEventListener('keydown',function(e){
      if(!root.isConnected)return;
      if(!movePicker.hidden&&e.key==='Tab'){
        var buttons=Array.from(movePicker.querySelectorAll('button:not([disabled])'));
        if(!buttons.length)return;
        var i=buttons.indexOf(document.activeElement);
        if(i<0||(e.shiftKey&&i===0)||(!e.shiftKey&&i===buttons.length-1)){
          e.preventDefault();buttons[e.shiftKey?buttons.length-1:0].focus();
        }
        return;
      }
      if(e.key!=='Escape')return;
      if(moveSession){
        cancelMoveDrag();
        moveClickUntil=Date.now()+500;
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if(!movePicker.hidden){closeMovePicker(true);e.preventDefault();e.stopImmediatePropagation();}
    },true);
    // The native content scrollbar is the only scroll affordance. Keep the side
    // rail route-independent; category shortcuts live in Dashboard / All tools.
    function updateRailLayout(){
      var desktop=!mobileUI&&!panel.hidden,side=['left','right'].includes(root.dataset.dock)&&!workspaceFull;
      var narrowFloat=desktop&&!workspaceFull&&!root.hasAttribute('data-dock')&&panel.clientWidth<1100;
      panel.toggleAttribute('data-dt-float-compact',narrowFloat);
      panel.toggleAttribute('data-dt-rail-compact',desktop&&side);
      if(desktop)syncSideRail(side||narrowFloat);
    }
    var railFrame=0;
    function scheduleRailLayout(){
      if(!railFrame)railFrame=requestAnimationFrame(function(){
        railFrame=0;
        updateRailLayout();
      });
    }
    if(window.ResizeObserver){
      var ro=new ResizeObserver(scheduleRailLayout);
      [panel,inlineNav].forEach(function(el){
        if(el)ro.observe(el);
      });
    }
    if(window.MutationObserver){
      var railObserver=new MutationObserver(scheduleRailLayout);
      railObserver.observe(root,{
        attributes:true,
        attributeFilter:['data-dock','data-dt-mobile','data-workspace-full']
      });
      railObserver.observe(panel,{
        attributes:true,
        attributeFilter:['hidden','data-panel-mode','data-inline-view']
      });
    }
    scheduleRailLayout();
  }

  if(home&&dockControls&&safety&&dockBack){
    dockReady=true;dockControls.hidden=false;safety.hidden=false;
    syncPin();syncCompact();edgeTab();
    document.getElementById('lbab-dock-size').addEventListener('click',function(){
      dockCompact=!dockCompact;
      syncCompact();
      saveDockState();
      placePanel();
    });
    document.getElementById('lbab-dock-pin').addEventListener('click',function(){
      dockPinned=!dockPinned;
      syncPin();
      saveDockState();
    });
    document.getElementById('dt-panel-close').addEventListener('click',function(){closePanel(true);});
    document.getElementById('lbab-dock-balloon').addEventListener('click',function(){
      chooseDock('floating');
      dockRecall=false;
      if(currentRoute()==='settings')routeBack();
      closePanel(true);
      edgeTab();
      saveDockState();
      equityColour();
    });
    document.addEventListener('focusin',dockFocusProtect);
    function autoHide(e){
      if(mobileUI||panel.hidden||workspaceFull||dockPinned||dock==='floating'||root.contains(e.target)||isSelectionAction(e.target)||(e.type==='focusin'&&(e.target===document.body||e.target===document.documentElement)))return;
      dockRecall=true;
      closePanel(false);
    }
    document.addEventListener('pointerdown',function(e){
      if(!root.contains(e.target))dockPointerTime=Date.now();
    },true);
    document.addEventListener('keydown',function(){dockPointerTime=0;},true);
    document.addEventListener('click',function(e){
      var inside=e.composedPath?e.composedPath().indexOf(root)!==-1:root.contains(e.target);
      if(!inside)requestAnimationFrame(function(){
        autoHide(e);
        dockPointerTime=0;
      });
    },true);
    document.addEventListener('focusin',function(e){if(Date.now()-dockPointerTime>=700)autoHide(e);});
    if(window.ResizeObserver){
      dockObserver=new ResizeObserver(function(){
        if(!panel.hidden&&dock!=='floating')queueDock();
      });
      dockObserver.observe(panel);
    }
    if(window.MutationObserver){
      dockMutations=new MutationObserver(function(records){
        if(panel.hidden||dock==='floating')return;
        if(records.some(function(r){
          return !root.contains(r.target)&&!(r.target.closest&&r.target.closest('.dtr'));
        })){
          dockRefresh=true;
          queueDock();
        }
      });
      dockMutations.observe(document.body,{
        childList:true,
        subtree:true
      });
    }
    if(window.visualViewport)window.visualViewport.addEventListener('resize',function(){
      if(!panel.hidden){
        dockRefresh=true;
        placePanel();
      }edgeTab();
    });
    
    if(legacyTabs)legacyTabs.hidden=true;
    syncDockButtons();
    var footerReset=panel.querySelector('.lbab-reset');if(footerReset)footerReset.style.display='none';
    // Keep reset available inside All tools rather than on the compact landing page.
    var pos=toolsPane.querySelector('#lbab-section-position');
    if(pos&&footerReset){
      pos.closest('details').appendChild(footerReset);
      footerReset.style.display='';
    }
    var note=document.createElement('p');
    note.id='lbab-equity-colour-note';
    note.className='lbab-explainer';
    note.textContent=i18n.equityColourNote||'Page-wide colour filters are suspended while the dock is open, or while high contrast is selected.';
    note.hidden=true;
    var vis=toolsPane.querySelector('#lbab-section-visual');if(vis)vis.closest('details').appendChild(note);
    panel.querySelectorAll('[data-dock-choice]').forEach(function(b){
      b.addEventListener('click',function(){
        var d=b.getAttribute('data-dock-choice');
        chooseDock(d);
      });
    });
    panel.addEventListener('click',function(e){
      var b=e.target.closest('[data-equity-group],[data-equity-home],[data-equity-undo],[data-equity-pause]');
      if(!b)return;
      if(b.hasAttribute('data-equity-group'))equityGroup(b.getAttribute('data-equity-group'));
      else if(b.hasAttribute('data-equity-home'))routeBack();
      else if(b.hasAttribute('data-equity-undo'))equityUndo();
      else equityPause();
    });
    panel.addEventListener('click',function(e){
      var t=e.target.closest('[data-equity-passport],[data-equity-export],[data-equity-import]');
      if(!t||equityPaused)return;
      if(t.hasAttribute('data-equity-passport'))showPassport();
      else if(t.hasAttribute('data-equity-export'))saveBlob(new Blob([JSON.stringify({
        schema:'nuvipello-access-passport',
        version:1,
        preferences:portableValues()
      },null,2)],{
        type:'application/json'
      }),'nuvipello-access-passport.json');
      else importPassport();
    });
    initInline();initMoveControl();edgeTab();equitySync();
    if(!mobileUI&&dockWasOpen&&dock!=='floating'){openPanel(true);}
    window.DisplayTools.equity={
      version:1,
      state:function(){
        return {
          requested:Object.assign({},equityPaused?equityHeld:prefs),
          paused:equityPaused,
          dock:dock,
          actualDock:root.dataset.dock||null,
          pinned:dockPinned,
          edgeRecall:dockRecall,
          reserved:dockLayout?dockLayout.amount:0,
          experience:'full',
          density:density,
          workspaceFull:workspaceFull,
          colourApplied:!equityPaused&&panel.hidden&&!root.hasAttribute('data-edge-tab')&&prefs.contrastTheme==='off'?prefs.colour:'off',
          route:currentRoute(),
          navigation:routeHistory.slice()
        };
      }
    };
  }

  // Shared, non-modal playback transport. The reader provides its own controls.
  var speechFloat=null,speechFloatLive=null,speechFloatFrame=0,speechFloatPause=null,speechFloatRate=null,speechFloatState=null;
  function speechFloatIcon(path){
    var svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),p=document.createElementNS(svg.namespaceURI,'path');
    Object.entries({
      viewBox:'0 0 24 24',
      width:22,
      height:22,
      fill:'none',
      stroke:'currentColor',
      'stroke-width':2,
      'stroke-linecap':'round',
      'stroke-linejoin':'round',
      'aria-hidden':'true',
      focusable:'false'
    }).forEach(function(a){
      svg.setAttribute(a[0],a[1]);
    });
    p.setAttribute('d',path);
    svg.appendChild(p);
    return svg;
  }
  function queueSpeechFloat(){
    if(!speechFloat||speechFloatFrame)return;
    speechFloatFrame=requestAnimationFrame(function(){
      speechFloatFrame=0;
      positionSpeechFloat();
    });
  }
  function positionSpeechFloat(){
    if(!speechFloat)return;
    var active=coreSpeechState==='playing'||coreSpeechState==='paused', reader=document.documentElement.classList.contains('dtr-open');
    speechFloat.hidden=!active||reader;
    if(speechFloat.hidden){
      if(root.hasAttribute('data-dt-speech-reserve'))root.removeAttribute('data-dt-speech-reserve');
      if(root.style.getPropertyValue('--dt-speech-space'))root.style.removeProperty('--dt-speech-space');
      return;
    }
    var v=viewport(), gap=8, safeBottom=Math.max(mobileUI?0:8,v.h-(window.visualViewport?window.visualViewport.height+window.visualViewport.offsetTop:v.h)+(mobileUI?0:8));
    var topEdge=Math.max(8,adminOffset||0), pr=panel.hidden?null:panel.getBoundingClientRect(), lr=panel.hidden?trigger.getBoundingClientRect():null;
    var width=mobileUI?v.w:Math.min(460,v.w-16), full=pr&&(workspaceFull||(mobileUI&&mobileMode==='full'));
    if(pr&&!full&&!mobileUI&&(dock==='left'||dock==='right')){
      var room=dock==='left'?v.w-pr.right-16:pr.left-16;
      if(room>=152)width=Math.min(width,room);
    }
    speechFloat.style.width=Math.round(width)+'px';var h=speechFloat.offsetHeight;
    var centered=(v.w-width)/2,bottom=v.h-h-safeBottom,points=[[centered,bottom]];
    if(pr&&!full){
      if(dock==='left'&&!mobileUI)points.unshift([pr.right+(v.w-pr.right-width)/2,bottom]);
      if(dock==='right'&&!mobileUI)points.unshift([(pr.left-width)/2,bottom]);
      points.push([centered,pr.top-h-gap],[centered,pr.bottom+gap],[pr.right+gap,bottom],[pr.left-width-gap,bottom]);
    }
    if(lr){points.push([centered,lr.top-h-gap],[gap,bottom],[v.w-width-gap,bottom]);}
    var obstacles=[pr,lr].filter(Boolean),p=points.find(function(p){
      var a={
        left:p[0],
        right:p[0]+width,
        top:p[1],
        bottom:p[1]+h
      };
      return a.left>=-1&&a.right<=v.w+1&&a.top>=topEdge&&a.bottom<=v.h-safeBottom+1&&!obstacles.some(function(o){
        return overlap(a,o);
      });
    });
    if(full||(pr&&mobileUI&&(!p||root.hasAttribute('data-dt-speech-reserve')))){
      // Full-screen and very tall mobile sheets must reserve space; there is no outside page area.
      var space=h+safeBottom;
      if(root.style.getPropertyValue('--dt-speech-space')!==space+'px')root.style.setProperty('--dt-speech-space',space+'px');
      if(!root.hasAttribute('data-dt-speech-reserve'))root.setAttribute('data-dt-speech-reserve','');
      p=[centered,bottom];

    }else{
      if(root.hasAttribute('data-dt-speech-reserve'))root.removeAttribute('data-dt-speech-reserve');
      if(root.style.getPropertyValue('--dt-speech-space'))root.style.removeProperty('--dt-speech-space');
    }
    if(!p)p=[centered,Math.max(topEdge,bottom)];
    // tiny desktop viewport: keep Stop reachable rather than hide it.
    speechFloat.style.left=Math.round(p[0])+'px';speechFloat.style.top=Math.round(p[1])+'px';
  }
  function initSpeechFloat(){
    if(!speechSupported)return;
    var core=window.DisplayTools.core;
    speechFloat=document.createElement('div');
    speechFloat.id='dt-global-speech';
    speechFloat.hidden=true;
    speechFloat.setAttribute('role','group');
    speechFloat.setAttribute('aria-label',say('globalSpeech','Reading playback controls'));
    speechFloatLive=wsText('span','dt-global-speech-live','');
    speechFloatLive.setAttribute('role','status');
    speechFloatLive.setAttribute('aria-live','polite');
    speechFloatLive.setAttribute('aria-atomic','true');
    root.appendChild(speechFloatLive);
    speechFloatState=wsText('span','dt-global-speech-state','');
    speechFloatState.setAttribute('aria-hidden','true');
    speechFloat.appendChild(speechFloatState);
    var controls=document.createElement('div');
    controls.className='dt-global-speech-controls';
    speechFloat.appendChild(controls);
    function button(label,path,fn){
      var b=wsButton('','dt-global-speech-btn',fn);
      b.setAttribute('aria-label',label);
      b.title=label;
      if(path)b.appendChild(speechFloatIcon(path));
      controls.appendChild(b);
      return b;
    }
    button(say('prevSentence','Previous sentence'),'M5 5v14m14-14L8 12l11 7z',function(){
      core.prevSentence();
    });
    speechFloatPause=button(say('pause','Pause'),'M9 5v14M15 5v14',function(){
      if(core.isPaused())core.resumeSpeech();
      else core.pauseSpeech();
    });
    button(say('stop','Stop'),'M6 6h12v12H6z',function(){core.stopSpeech();});
    button(say('nextSentence','Next sentence'),'M19 5v14M5 5l11 7-11 7z',function(){core.nextSentence();});
    speechFloatRate=button('Reading speed',null,function(){
      var n=core.getRate();
      core.setRate(n<1?1:n<1.25?1.25:.75);
      syncSpeechFloat(coreSpeechState);
    });
    button(say('openReadSettings','Open Read aloud settings'),'M3 4h7l2 3 2-3h7v16h-7l-2-2-2 2H3zM12 7v11',function(){
      openPanel(true);
      routeTo('group:understand');
      var target=panel.querySelector('#lbab-speech');
      if(target){
        target.open=true;
        target.scrollIntoView({
          block:'nearest'
        });
      }panel.focus({
        preventScroll:true
      });
    });
    speechFloat.addEventListener('keydown',function(e){
      if(e.key==='Escape'){
        e.preventDefault();
        e.stopPropagation();
        core.stopSpeech();
      }
    },true);
    root.insertBefore(speechFloat,selBtn&&selBtn.parentNode===root?selBtn:null);
    core.onSpeechState(syncSpeechFloat);
    if(window.ResizeObserver){
      var ro=new ResizeObserver(queueSpeechFloat);
      ro.observe(panel);
      ro.observe(trigger);
      ro.observe(speechFloat);
    }
    if(window.MutationObserver){
      var mo=new MutationObserver(queueSpeechFloat);
      mo.observe(root,{
        attributes:true,
        attributeFilter:['class','data-dock','data-dt-mobile','data-dt-mobile-mode','data-workspace-full','style']
      });
      mo.observe(panel,{
        attributes:true,
        attributeFilter:['hidden','style']
      });
      mo.observe(document.documentElement,{
        attributes:true,
        attributeFilter:['class']
      });
    }
    window.addEventListener('resize',queueSpeechFloat);
    window.addEventListener('scroll',queueSpeechFloat,{
      passive:true
    });
    if(window.visualViewport){
      window.visualViewport.addEventListener('resize',queueSpeechFloat);
      window.visualViewport.addEventListener('scroll',queueSpeechFloat);
    }
  }
  var floatLastState='stopped';
  function syncSpeechFloat(state){
    if(!speechFloat)return;
    var core=window.DisplayTools.core,active=state==='playing'||state==='paused',paused=state==='paused',reader=document.documentElement.classList.contains('dtr-open');
    var label=paused?say('paused','Paused'):active?say('globalReading','Reading…'):state==='finished'?say('done','Finished reading'):say('stopped','Stopped');
    if(state!==floatLastState){floatLastState=state;speechFloatLive.textContent=reader?'':label;}
    speechFloatState.textContent=label;
    speechFloatPause.setAttribute('aria-pressed',String(paused));
    var action=paused?say('resume','Resume'):say('pause','Pause');
    speechFloatPause.setAttribute('aria-label',action);
    speechFloatPause.title=action;
    speechFloatPause.querySelector('path').setAttribute('d',paused?'M5 3l15 9-15 9z':'M9 5v14M15 5v14');
    var rate=core.getRate();
    speechFloatRate.textContent=String(rate)+'×';
    speechFloatRate.setAttribute('aria-label','Reading speed: '+rate+'×. Change speed');
    var restore=!active&&speechFloat.contains(document.activeElement);
    positionSpeechFloat();
    if(restore&&!reader){
      (panel.hidden?trigger:panel).focus({
        preventScroll:true
      });
    }
  }
  initSpeechFloat();

})();
