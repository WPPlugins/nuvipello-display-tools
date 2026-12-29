(function(){
'use strict';
var host=document.getElementById('lbab-dictionary'), data=window.LBAB_DICTIONARY, core=window.DisplayTools&&window.DisplayTools.core;
if(!host||!data||!core)return;
var rows=Array.isArray(data.rows)?data.rows:[], lang='en', selected=null, limit=12, listeners=[];
var q=host.querySelector('#lbab-dict-search'), cat=host.querySelector('#lbab-dict-cat'), results=host.querySelector('[data-ld-results]'), card=host.querySelector('[data-ld-card]'), more=host.querySelector('[data-ld-more]'), status=host.querySelector('[data-ld-status]'), labels=host.querySelector('[data-ld-text]').dataset;
function el(tag,text,attrs){
    var n=document.createElement(tag);
    if(text!==null&&text!==undefined)n.textContent=text;
    Object.keys(attrs||{}).forEach(function(k){
      n.setAttribute(k,attrs[k]);
    });
    return n;
  }
function btn(text,fn){
    var b=el('button',text,{
      type:'button',
      class:'lbab-control'
    });
    b.addEventListener('click',fn);
    return b;
  }
function fold(s,l){
    try{
      return String(s||'').normalize('NFC').toLocaleLowerCase(l);
    }catch(e){
      return String(s||'').toLowerCase();
    }
  }
var collection=host.querySelector('#lbab-dict-collection'), collectionLabels=host.querySelector('[data-ld-collections]');
var root=document.getElementById('lbab-root'), audience=root&&root.dataset.audience||'adult';
function active(){
    return rows.filter(function(r){
      return r.l===lang&&(!collection||!collection.value||(collection.value==='illustrated'?!!r.i:(r.collections||[]).indexOf(collection.value)>=0));
    });
  }
function updateCollections(preferred){
    if(!collection)return;
    var before=preferred===undefined?collection.value:preferred;
 Array.from(collection.options).slice(2).forEach(function(o){o.remove();});
 // Collection filtering is a built-in tool and works for all locally available words.
      var values=new Set();
      rows.filter(function(r){
        return r.l===lang;
      }).forEach(function(r){
        (r.collections||[]).forEach(function(c){
          values.add(c);
        });
      });
 Array.from(values).sort().forEach(function(c){
        if(collectionLabels&&Object.prototype.hasOwnProperty.call(collectionLabels.dataset,c))collection.appendChild(el('option',collectionLabels.dataset[c],{
          value:c
        }));
      });
 collection.value=Array.from(collection.options).some(function(o){return o.value===before;})?before:'';
}
function audienceCollection(){
    return audience==='kids'&&rows.some(function(r){
      return r.l===lang&&r.i;
    })?'illustrated':(audience==='young'&&rows.some(function(r){
      return r.l===lang&&(r.collections||[]).indexOf('young')>=0;
    })?'young':'');
  }
function refreshCollection(){
    if(core.isSpeaking())core.stopSpeech();
    limit=12;
    selected=null;
    card.hidden=true;
    categories();
    render();
    listenersChange.forEach(function(fn){
      fn();
    });
  }
var listenersChange=[];
if(collection)collection.addEventListener('change',refreshCollection);
if(root)root.addEventListener('lbab:audience',function(ev){
    audience=ev.detail;
    updateCollections(audienceCollection());
    refreshCollection();
  });
function say(r,meaning){
    if(!core.speechSupported){
      status.textContent=labels.noSpeech;
      return;
    }var ok=core.speakText(meaning?r.d:r.t,r.l);
    status.textContent=ok?'':core.speechStatus()||labels.noSpeech;
  }
var speech=document.getElementById('lbab-speech-status');
if(speech&&window.MutationObserver)new MutationObserver(function(){
    if(host.open&&speech.textContent)status.textContent=speech.textContent;
  }).observe(speech,{
    childList:true,
    subtree:true,
    characterData:true
  });
function select(r){selected=r;card.hidden=false;card.replaceChildren();card.lang=r.l;card.dir='auto';
 if(r.i)card.appendChild(el('img',null,{src:r.i,alt:'',loading:'lazy'}));
 card.appendChild(el('h4',r.t));card.appendChild(el('p',r.d));
 if(r.e)card.appendChild(el('p',r.e));
 card.appendChild(btn(labels.hear,function(){
      say(r,false);
    }));
    card.appendChild(btn(labels.meaning,function(){
      say(r,true);
    }));
 listeners.forEach(function(fn){fn(r,card);});
}
function render(){var query=fold(q.value.trim(),lang),category=cat.value;
 var matched=active().filter(function(r){
      return (!category||r.c===category)&&(!query||[r.t,r.d].concat(r.f||[]).some(function(x){
        return fold(x,lang).includes(query);
      }));
    });
 results.replaceChildren();
    matched.slice(0,limit).forEach(function(r){
      var b=btn(r.t,function(){
        select(r);
      });
      b.lang=r.l;
      b.dir='auto';
      results.appendChild(b);
    });
 if(!matched.length)results.appendChild(el('p',labels.none));more.hidden=matched.length<=limit;
}
function categories(){
    cat.replaceChildren(el('option',labels.all,{
      value:''
    }));
    Array.from(new Set(active().map(function(r){
      return r.c;
    }).filter(Boolean))).sort().forEach(function(c){
      cat.appendChild(el('option',c,{
        value:c
      }));
    });
  }
function setLanguage(l){
    if(!Object.prototype.hasOwnProperty.call(data.languages,l))return;
    core.stopSpeech();
    lang=l;
    limit=12;
    q.value='';
    selected=null;
    card.hidden=true;
    status.textContent='';
    updateCollections(audienceCollection());
    categories();
    render();
  }
q.addEventListener('input',function(){
    limit=12;
    card.hidden=true;
    selected=null;
    render();
  });
  cat.addEventListener('change',function(){
    limit=12;
    card.hidden=true;
    selected=null;
    render();
  });
  more.addEventListener('click',function(){
    limit+=12;
    render();
  });
host.addEventListener('toggle',function(){if(!host.open&&core.isSpeaking())core.stopSpeech();});
updateCollections(audienceCollection());categories();render();
window.DisplayTools.dictionary={
    host:host,
    data:data,
    rows:rows,
    active:active,
    language:function(){
      return lang;
    },
    setLanguage:setLanguage,
    setCollection:function(c){
      updateCollections(c);
      q.value='';
      refreshCollection();
    },
    select:select,
    selected:function(){
      return selected;
    },
    onCard:function(fn){
      listeners.push(fn);
    },
    onCollection:function(fn){
      listenersChange.push(fn);
    },
    speak:say,
    button:btn,
    element:el
  };
})();
