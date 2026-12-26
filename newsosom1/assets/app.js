/* 소솜피부과 시안 1 · 공간
   하는 일: 쪽을 바꿀 때 서서히 사라졌다 나타나기, 메뉴 표시와 제목 맞추기, 휴대폰 메뉴,
   스크롤하면 머리줄을 한 줄로 줄이기, 안쪽 쪽 맨 위 사진 틀 키우기,
   화면에 들어오는 요소를 천천히 올리기, 공간 사진 넘기기,
   화면이 붙은 채 사진과 글이 바뀌는 묶음, 사진이 틀보다 천천히 움직이는 창문 효과,
   바닥글이 보이면 떠 있는 연락 단추 감추기. */
(function(){
  var doc=document.documentElement;
  var body=document.body;
  var IDS=['home','about','contour','skin','vitiligo','equipment','visit'];
  var OUT_MS=270;
  var navLinks=[].slice.call(document.querySelectorAll('[data-nav]'));
  var menuBtn=document.getElementById('menu-btn');
  var reduced=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  var animated=doc.classList.contains('anim')&&'IntersectionObserver' in window;
  var wide=window.matchMedia?matchMedia('(min-width:821px)'):{matches:true};
  var current=null;
  var timer=null;
  var ticking=false;

  var heroPic=document.querySelector('[data-hero]');
  var stories=[].slice.call(document.querySelectorAll('[data-story]'));
  var groups=[].slice.call(document.querySelectorAll('[data-grp]'));

  function clamp(v,a,b){return v<a?a:(v>b?b:v);}
  function all(root,sel){return [].slice.call(root.querySelectorAll(sel));}

  function parse(){
    var parts=(location.hash||'#home').slice(1).split(':');
    var id=IDS.indexOf(parts[0])<0?'home':parts[0];
    return {id:id,anchor:parts[1]||''};
  }

  function closeMenu(){
    body.classList.remove('menu-open');
    if(menuBtn){menuBtn.setAttribute('aria-expanded','false');}
  }

  function storyOn(){return animated&&wide.matches;}

  /* ── 스크롤에 묶인 것들: 한 프레임에 한 번만 계산합니다. ── */
  function frame(){
    ticking=false;
    var y=window.scrollY||window.pageYOffset||0;
    var vh=window.innerHeight;
    doc.classList.toggle('scrolled',y>40);
    if(y>32){doc.classList.add('grown');}
    else if(y<6){doc.classList.remove('grown');}

    if(animated&&heroPic&&current==='home'&&y<vh*1.2){
      heroPic.style.transform='translate3d(0,'+(y*0.22).toFixed(1)+'px,0)';
    }

    stories.forEach(function(st){
      if(!st.offsetParent&&!st.getClientRects().length){return;}
      var steps=st._steps||(st._steps=all(st,'.step'));
      var idx=0;
      if(storyOn()){
        var r=st.getBoundingClientRect();
        var total=r.height-vh;
        var p=total>0?clamp(-r.top/total,0,0.9999):0;
        idx=Math.floor(p*steps.length);
      }
      if(idx===st._i){return;}
      st._i=idx;
      steps.forEach(function(s,k){s.classList.toggle('on',k===idx);});
      var no=st.querySelector('[data-story-no]');
      if(no){no.textContent=idx+1;}
    });

    groups.forEach(function(g){
      if(!g.getClientRects().length){return;}
      var treats=g._treats||(g._treats=all(g,'.treat'));
      var idx=0;
      treats.forEach(function(t,k){if(t.getBoundingClientRect().top<vh*0.55){idx=k;}});
      if(idx!==g._i){
        g._i=idx;
        var nm=g.querySelector('[data-grp-name]'),no=g.querySelector('[data-grp-no]');
        if(nm){nm.textContent=treats[idx].getAttribute('data-name')||'';}
        if(no){no.textContent=idx+1;}
      }
      if(animated&&wide.matches){
        var img=g._img||(g._img=g.querySelector('.grp-pic img'));
        var gr=g.getBoundingClientRect();
        var pp=clamp((vh*0.5-gr.top)/Math.max(gr.height,1),0,1);
        if(img){img.style.transform='translate3d(0,'+(-pp*19.3).toFixed(2)+'%,0)';}
      }else if(g._img){
        g._img.style.transform='';
      }
    });
  }
  function onScroll(){
    if(ticking){return;}
    ticking=true;
    requestAnimationFrame(frame);
  }

  /* 같은 부모 안에서 차례로 조금씩 늦게 나타나게 합니다. */
  function stagger(){
    var parents=[],counts=[];
    all(document,'.rv,.rvf').forEach(function(el){
      var i=parents.indexOf(el.parentNode);
      if(i<0){parents.push(el.parentNode);counts.push(0);return;}
      counts[i]+=1;
      el.style.setProperty('--d',Math.min(counts[i],5)*90+'ms');
    });
  }

  function scrollToAnchor(page,anchor,smooth){
    var how=smooth&&!reduced?'smooth':'auto';
    var target=anchor&&document.getElementById(anchor);
    if(target&&page.contains(target)){
      var st=target.closest?target.closest('[data-story]'):null;
      if(st&&storyOn()&&target.classList.contains('step')){
        /* 붙박이 묶음 안의 단은 겹쳐 있으므로, 그 단이 보이는 스크롤 위치를 계산해 갑니다. */
        var steps=all(st,'.step');
        var i=steps.indexOf(target);
        var total=st.offsetHeight-window.innerHeight;
        var top=st.getBoundingClientRect().top+(window.scrollY||window.pageYOffset||0)+total*((i+0.4)/steps.length);
        window.scrollTo({top:top,behavior:how});
        return;
      }
      target.scrollIntoView({behavior:how,block:'start'});
    }else{
      window.scrollTo({top:0,behavior:how});
    }
  }

  function apply(to){
    var page=document.getElementById(to.id);
    doc.setAttribute('data-page',to.id);
    navLinks.forEach(function(a){
      if(a.getAttribute('href')==='#'+to.id){a.setAttribute('aria-current','page');}
      else{a.removeAttribute('aria-current');}
    });
    /* 쪽마다 검색 결과에 보일 제목이 다릅니다. 제목은 index.html의 각 쪽 data-title에 적어 둡니다. */
    document.title=page.getAttribute('data-title')||document.title;
    current=to.id;
    /* 지도는 진료 안내 쪽이 보여 폭을 잴 수 있을 때 한 번만 그립니다. 그리는 코드는 index.html의 지도 자리에 있습니다. */
    if(to.id==='visit'&&typeof window.__sosomMap==='function'){window.__sosomMap();}
    if(!to.anchor){doc.classList.remove('grown');}
    scrollToAnchor(page,to.anchor,false);
    frame();
  }

  function go(){
    var to=parse();
    closeMenu();
    if(to.id===current&&!body.classList.contains('leaving')){
      scrollToAnchor(document.getElementById(to.id),to.anchor,true);
      return;
    }
    if(current===null||reduced){apply(to);return;}
    /* 보이지 않는 동안 쪽을 바꾸고 맨 위로 올린 뒤 다시 서서히 나타냅니다. */
    body.classList.add('leaving');
    clearTimeout(timer);
    timer=setTimeout(function(){
      apply(parse());
      requestAnimationFrame(function(){
        requestAnimationFrame(function(){body.classList.remove('leaving');});
      });
    },OUT_MS);
  }

  /* ── 화면에 들어오는 요소: 한 번 나타난 것은 다시 숨기지 않습니다. ── */
  if(animated){
    stagger();
    var io=new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}
      });
    },{rootMargin:'0px 0px -8% 0px',threshold:0.12});
    all(document,'.rv,.rvf,.mr').forEach(function(el){io.observe(el);});
  }else{
    doc.classList.remove('anim');
  }

  /* ── 공간 사진: 작은 사진을 누르면 큰 사진이 바뀌고, 작은 사진 줄은 끌어서 넘깁니다. ── */
  all(document,'[data-gal]').forEach(function(g){
    var stage=g.querySelector('.gal-stage');
    var track=g.querySelector('[data-gal-thumbs]');
    var thumbs=all(g,'[data-src]');
    var noEl=g.querySelector('[data-gal-no]');
    var nameEl=g.querySelector('[data-gal-name]');
    var front=stage&&stage.querySelector('img');
    if(!stage||!track||!front||thumbs.length<2){return;}
    var back=document.createElement('img');
    back.alt='';
    back.setAttribute('aria-hidden','true');
    stage.appendChild(back);
    var cur=0,touched=false,dragged=false,down=false,sx=0,sl=0,outTimer=null,auto=null,seen=false;

    function show(i,user){
      if(i===cur||i<0||i>=thumbs.length){return;}
      cur=i;
      var t=thumbs[i];
      thumbs.forEach(function(x,k){
        x.classList.toggle('on',k===i);
        x.setAttribute('aria-pressed',k===i?'true':'false');
      });
      if(noEl){noEl.textContent=i+1;}
      if(nameEl){nameEl.textContent=t.getAttribute('data-name')||'';}
      var incoming=back,outgoing=front;
      var done=function(){
        incoming.onload=null;
        outgoing.classList.add('out');
        outgoing.classList.remove('on');
        incoming.classList.remove('out');
        incoming.classList.add('on');
        incoming.alt=t.getAttribute('data-alt')||'';
        incoming.removeAttribute('aria-hidden');
        outgoing.alt='';
        outgoing.setAttribute('aria-hidden','true');
        clearTimeout(outTimer);
        outTimer=setTimeout(function(){outgoing.classList.remove('out');},420);
      };
      front=incoming;back=outgoing;
      incoming.onload=done;
      incoming.src=t.getAttribute('data-src');
      if(incoming.complete&&incoming.naturalWidth){done();}
      var left=t.offsetLeft-track.offsetLeft-(track.clientWidth-t.offsetWidth)/2;
      if(track.scrollTo){track.scrollTo({left:Math.max(0,left),behavior:reduced?'auto':'smooth'});}
      else{track.scrollLeft=Math.max(0,left);}
      if(user){touched=true;stopAuto();}
    }

    function stopAuto(){clearInterval(auto);auto=null;}
    function startAuto(){
      if(auto||touched||reduced){return;}
      auto=setInterval(function(){show((cur+1)%thumbs.length,false);},5600);
    }

    track.addEventListener('pointerdown',function(e){
      if(e.pointerType!=='mouse'||e.button!==0){return;}
      down=true;dragged=false;sx=e.clientX;sl=track.scrollLeft;
    });
    window.addEventListener('pointermove',function(e){
      if(!down){return;}
      var dx=e.clientX-sx;
      if(!dragged&&Math.abs(dx)>5){dragged=true;track.classList.add('drag');touched=true;stopAuto();}
      if(dragged){track.scrollLeft=sl-dx;}
    });
    window.addEventListener('pointerup',function(){
      if(!down){return;}
      down=false;
      track.classList.remove('drag');
      setTimeout(function(){dragged=false;},0);
    });
    track.addEventListener('click',function(e){
      if(dragged){e.preventDefault();e.stopPropagation();return;}
      var t=e.target.closest?e.target.closest('[data-src]'):null;
      if(t){show(thumbs.indexOf(t),true);}
    },true);
    track.addEventListener('touchstart',function(){touched=true;stopAuto();},{passive:true});

    /* 보이는 동안에만 천천히 넘어가고, 한 번 손을 대면 멈춥니다. */
    if('IntersectionObserver' in window&&!reduced){
      new IntersectionObserver(function(entries){
        seen=entries[0].isIntersecting;
        if(seen){startAuto();}else{stopAuto();}
      },{threshold:0.5}).observe(stage);
    }
  });

  /* ── 바닥글이 보이면 떠 있는 연락 단추를 감춥니다. ── */
  var foot=document.querySelector('.foot');
  if(foot&&'IntersectionObserver' in window){
    new IntersectionObserver(function(entries){
      doc.classList.toggle('at-foot',entries[0].isIntersecting);
    },{threshold:0.05}).observe(foot);
  }

  window.addEventListener('hashchange',go);
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('resize',onScroll);

  /* 지금 보는 쪽의 메뉴를 다시 눌러도 휴대폰 메뉴가 닫히게 합니다. */
  all(document,'.nav a, .logo').forEach(function(a){a.addEventListener('click',closeMenu);});

  if(menuBtn){
    menuBtn.addEventListener('click',function(){
      var open=body.classList.toggle('menu-open');
      menuBtn.setAttribute('aria-expanded',open?'true':'false');
    });
  }
  document.addEventListener('keydown',function(e){if(e.key==='Escape'){closeMenu();}});

  /* 본문으로 바로 가기: #main은 쪽 이름이 아니므로 주소를 바꾸지 않고 본문으로 초점만 옮깁니다. */
  var skip=document.querySelector('.skip');
  if(skip){skip.addEventListener('click',function(e){
    e.preventDefault();
    var m=document.getElementById('main');
    m.setAttribute('tabindex','-1');
    m.focus({preventScroll:true});
    window.scrollTo(0,0);
  });}

  go();
  window.__sosomReady=true;
})();
