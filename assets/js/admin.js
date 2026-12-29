/* Display Tools admin: section tabs. Without JavaScript every section is shown one after another. */
(function () {
  'use strict';
  var root = document.getElementById('lbab-admin');
  if (!root) return;

  // Colour swatches fill the colour field (the field itself still works on its own).
  var colour = document.getElementById('lbab-accent');
  var swatches = Array.prototype.slice.call(root.querySelectorAll('[data-lbab-swatch]'));
  function markSwatches() {
    var v = colour ? colour.value.toLowerCase() : '';
    swatches.forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-lbab-swatch') === v));
      
    });
  }
  swatches.forEach(function (b) {
    b.addEventListener('click', function () {
      if (colour) {
        colour.value = b.getAttribute('data-lbab-swatch');
        markSwatches();
        
      }
    });
  });
  if (colour) colour.addEventListener('input', markSwatches);

  var tabs = Array.prototype.slice.call(root.querySelectorAll('[data-lbab-admin-tab]'));
  if (!tabs.length) return;
  root.classList.add('lbab-admin-js');
  var KEY = 'lbab-admin-navigation-v2:' + location.pathname;
  var form = root.querySelector('.lbab-adm-form');
  var navigation = root.querySelector('[data-lbab-admin-navigation]');
  var back = root.querySelector('[data-lbab-admin-back]'), forward = root.querySelector('[data-lbab-admin-forward]');
  var home = root.querySelector('[data-lbab-admin-home]'), current = root.querySelector('[data-lbab-admin-current]');
  var dirty = root.querySelector('[data-lbab-admin-dirty]');
  var submitRow = root.querySelector('.lbab-admin-submit');
  var dashboard = tabs.some(function(t){
    return t.dataset.lbabAdminTab === 'modules';
  }) ? 'modules' : 'general';
  var validNames = tabs.map(function(t){return t.dataset.lbabAdminTab;});
  var trail = [], position = 0, scrolls = {}, active = null, saving = false;
  function panelFor(tab) { return document.getElementById(tab.getAttribute('aria-controls')); }
  function snapshot() {
    if (!form) return '';
    // Only successful form fields are persisted by WordPress. Preview-only fields have no name.
    var pairs = [];
    new FormData(form).forEach(function(value, key) {
      if (typeof value === 'string') pairs.push([key,value]);
      else if (value.name) pairs.push([key,value.name,value.size,value.lastModified]);
    });
    return JSON.stringify(pairs);
  }
  var baseline = snapshot();
  var interacted = false;
  ['pointerdown','keydown','input','change'].forEach(function(type){
    root.addEventListener(type,function(){
      interacted=true;
    },{
      capture:true
    });
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',function(){
    if(!interacted){
      baseline=snapshot();
      refreshDirty();
    }
  });
  function isDirty() { return snapshot() !== baseline; }
  function refreshDirty() {
    var changed = isDirty();
    if (dirty) dirty.hidden = !changed;
    if (submitRow && active) submitRow.hidden = !changed && panelFor(active).hasAttribute('data-lbab-nosave');
    return changed;
  }
  function rememberScroll() {
    if (active) scrolls[active.dataset.lbabAdminTab] = Math.max(0, Math.round(window.scrollY || 0));
  }
  function persist() {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({
        trail:trail,
        position:position,
        scrolls:scrolls
      }));
      
    } catch(err) {}
  }
  function restoreScroll(name) {
    var y = Number(scrolls[name]);
    // Navigation bar remains visible when a section is first opened.
    window.requestAnimationFrame(function(){
      if (active && active.dataset.lbabAdminTab === name) window.scrollTo(0, Number.isFinite(y) && y >= 0 ? y : 0);
    });
  }
  function show(name, focus, restore) {
    active = tabs.find(function(t){return t.dataset.lbabAdminTab === name;}) || tabs[0];
    tabs.forEach(function(tab){
      var on = tab === active;
      tab.setAttribute('aria-selected', String(on));
      tab.setAttribute('tabindex', on ? '0' : '-1');
      tab.classList.toggle('nav-tab-active', on);
      var panel = panelFor(tab);
      if (panel) panel.hidden = !on;
    });
    if (current) current.textContent = active.textContent.trim();
    if (back) back.disabled = position <= 0;
    if (forward) forward.disabled = position >= trail.length - 1;
    if (home) home.disabled = active.dataset.lbabAdminTab === dashboard;
    refreshDirty();
    persist();
    if (focus) { try { active.focus({preventScroll:true}); } catch(err) { active.focus(); } }
    if (restore) restoreScroll(active.dataset.lbabAdminTab);
  }
  function visit(name, focus) {
    if (validNames.indexOf(name) < 0 || (active && active.dataset.lbabAdminTab === name)) return;
    rememberScroll();
    trail = trail.slice(0, position+1).concat(name).slice(-80);
    position = trail.length-1;
    show(name,focus,true);
  }
  function traverse(delta) {
    if (position + delta < 0 || position + delta >= trail.length) return;
    rememberScroll(); position += delta;
    show(trail[position],true,true);
  }
  if (navigation) navigation.hidden = false;
  if (back) back.addEventListener('click',function(){traverse(-1);});
  if (forward) forward.addEventListener('click',function(){traverse(1);});
  if (home) home.addEventListener('click',function(){visit(dashboard,true);});
  tabs.forEach(function(tab){
    tab.addEventListener('click',function(){visit(tab.dataset.lbabAdminTab,false);});
    tab.addEventListener('keydown',function(event){
      var i = tabs.indexOf(tab), next = -1;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next=(i+1)%tabs.length;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next=(i-1+tabs.length)%tabs.length;
      else if (event.key === 'Home') next=0;
      else if (event.key === 'End') next=tabs.length-1;
      if (next<0) return;
      event.preventDefault(); visit(tabs[next].dataset.lbabAdminTab,true);
    });
  });
  // Switching internal panels does not submit or reset the shared form.
  // Warn only if the visitor actually leaves this settings page without saving.
  if(form){
    ['input','change','click'].forEach(function(type){
      form.addEventListener(type,function(){
        window.setTimeout(refreshDirty,0);
      });
    });
    form.addEventListener('submit',function(){saving=true;rememberScroll();persist();});
  }
  window.addEventListener('beforeunload',function(event){
    if (!saving && isDirty()) {event.preventDefault(); event.returnValue='';}
  });
  window.addEventListener('pagehide',function(){rememberScroll();persist();});
  window.addEventListener('pageshow',function(event){if(event.persisted){saving=false;refreshDirty();}});
  // Support programmatic changes made by Pro editors and swatches, even if no change event is dispatched.
  root.addEventListener('click',function(){window.setTimeout(refreshDirty,0);});
  try {
    var old = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (old && Array.isArray(old.trail) && old.trail.length && old.trail.every(function(n){
      return validNames.indexOf(n)>=0;
    }) && Number.isInteger(old.position) && old.position>=0 && old.position<old.trail.length) {
      trail=old.trail.slice(-80);
      position=Math.max(0,old.position-Math.max(0,old.trail.length-trail.length));
      if (old.scrolls && typeof old.scrolls==='object') scrolls=old.scrolls;
    }
    if (!trail.length) {
      var legacy=sessionStorage.getItem('lbab-admin-tab');
      trail=[validNames.indexOf(legacy)>=0?legacy:dashboard]; position=0;
    }
  } catch(err) {}
  if (!trail.length) trail=[dashboard];
  show(trail[position],false,true);
})();
