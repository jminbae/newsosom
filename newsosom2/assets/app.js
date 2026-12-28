/* 소솜피부과 시안 2 「정물」
   하는 일: 쪽을 서서히 바꾸기(#이름)와 쪽별 제목, 뒤로 가기 때 보던 위치로 돌아가기, 휴대폰 메뉴, 머리 메뉴 바탕,
   영문 제목을 한 글자씩 나타내기, 화면에 들어올 때 나타나기, 화면 폭 사진의 창문 효과, 사진 줄 넘기기. */
(function(){
  var doc=document.documentElement;
  var feedback=doc.classList.contains('feedback-preview');
  var markedSpot=null;
  var BASE='잠실역 피부과 소솜피부과 | 안면윤곽·백반증';
  var motion=doc.classList.contains('anim')&&'IntersectionObserver' in window;
  var navLinks=[].slice.call(document.querySelectorAll('[data-nav]'));
  var menuBtn=document.getElementById('menu-btn');
  var home=document.getElementById('home');
  var current=null,timer=null;
  var seen={},lastKey=location.hash||'#home',clickedAt=0;
  var onShow=[];                                 /* 쪽이 보이게 된 직후에 다시 재야 하는 것들 */

  if('scrollRestoration' in history){history.scrollRestoration='manual';}

  function closeMenu(){
    document.body.classList.remove('menu-open');
    if(menuBtn){menuBtn.setAttribute('aria-expanded','false');}
  }

  function onScroll(){doc.classList.toggle('scrolled',window.scrollY>24);}

  function route(){
    var parts=(location.hash||'#home').slice(1).split(':');
    var page=document.getElementById(parts[0]);
    if(!page||!page.classList.contains('page')){page=home;}
    var sub=parts[1]?document.getElementById(parts[1]):null;
    if(sub&&!page.contains(sub)){sub=null;}
    return {page:page,sub:sub};
  }

  function showFeedbackSpot(sub){
    if(markedSpot){markedSpot.classList.remove('feedback-target');}
    markedSpot=sub;
    if(!sub){window.scrollTo(0,0);return;}
    sub.classList.add('feedback-target');
    var box=sub.getBoundingClientRect();
    var inset=Math.max(86,(window.innerHeight-box.height)/2);
    window.scrollTo(0,Math.max(0,window.scrollY+box.top-inset));
  }

  /* 보이는 쪽을 실제로 바꿉니다. 화면이 투명한 동안에 불러서 스크롤 위치도 여기서 맞춥니다.
     y가 숫자이면(뒤로 가기) 그 위치로, 아니면 딸린 구역이나 맨 위로 갑니다. */
  function apply(r,y){
    doc.setAttribute('data-page',r.page.id);
    navLinks.forEach(function(a){
      if(a.getAttribute('href')==='#'+r.page.id){a.setAttribute('aria-current','page');}
      else{a.removeAttribute('aria-current');}
    });
    /* 쪽마다 검색에 쓰일 제목을 그 쪽의 data-title에 적어 두었습니다. */
    document.title=r.page.getAttribute('data-title')||BASE;
    onShow.forEach(function(fn){fn();});
    /* 카카오 약도는 진료 안내 쪽이 보일 때 처음 그립니다(index.html의 지도 자리에 있는 스크립트). */
    if(!feedback&&r.page.id==='visit'&&typeof window.__sosomMap==='function'){window.__sosomMap();}
    if(feedback){showFeedbackSpot(r.sub);}
    else if(typeof y==='number'){window.scrollTo(0,y);}
    else if(r.sub){r.sub.scrollIntoView();}
    else{window.scrollTo(0,0);}
    onScroll();
  }

  function go(){
    var r=route();
    var key=location.hash||'#home';
    var back=Date.now()-clickedAt>800;          /* 링크를 누른 것이 아니면 뒤로·앞으로 가기입니다 */
    var y=back&&typeof seen[key]==='number'?seen[key]:null;
    seen[lastKey]=window.scrollY;
    lastKey=key;
    clickedAt=0;
    closeMenu();
    if(r.page===current){
      if(feedback){showFeedbackSpot(r.sub);return;}
      var smooth=motion?'smooth':'auto';
      if(y!==null){window.scrollTo({top:y,behavior:smooth});}
      else if(r.sub){r.sub.scrollIntoView({behavior:smooth});}
      else{window.scrollTo({top:0,behavior:smooth});}
      return;
    }
    current=r.page;
    if(!motion){apply(r,y);return;}
    doc.classList.add('leaving');
    clearTimeout(timer);
    timer=setTimeout(function(){
      r=route();
      [].forEach.call(r.page.querySelectorAll('.rv'),function(el){el.classList.remove('in');el.style.transitionDelay='';});
      apply(r,y);
      requestAnimationFrame(function(){requestAnimationFrame(function(){doc.classList.remove('leaving');});});
    },460);
  }

  /* 영문 제목을 낱말과 글자로 나눕니다. 낱말은 줄이 바뀌어도 쪼개지지 않고, 읽어 주는 프로그램에는 원래 글 그대로 전해집니다. */
  function splitLetters(el){
    var label=el.textContent.replace(/\s+/g,' ').trim();
    var n=0;
    function walk(node){
      [].slice.call(node.childNodes).forEach(function(c){
        if(c.nodeType===1){walk(c);return;}
        if(c.nodeType!==3||!c.nodeValue.trim()){return;}
        var frag=document.createDocumentFragment();
        c.nodeValue.split(/(\s+)/).forEach(function(part){
          if(!part){return;}
          if(/^\s+$/.test(part)){frag.appendChild(document.createTextNode(' '));return;}
          var w=document.createElement('span');
          w.className='w';
          w.setAttribute('aria-hidden','true');
          part.split('').forEach(function(chr){
            var s=document.createElement('span');
            s.className='ch';
            s.style.setProperty('--i',n++);
            s.textContent=chr;
            w.appendChild(s);
          });
          frag.appendChild(w);
        });
        node.replaceChild(frag,c);
      });
    }
    walk(el);
    el.setAttribute('aria-label',label);
    el.classList.add('lettered');
  }
  if(motion){[].forEach.call(document.querySelectorAll('[data-letters]'),splitLetters);}

  current=route().page;
  apply(route());
  window.addEventListener('hashchange',go);
  window.addEventListener('scroll',onScroll,{passive:true});
  document.addEventListener('click',function(e){
    var a=e.target&&e.target.closest?e.target.closest('a[href^="#"]'):null;
    if(!a){return;}
    clickedAt=Date.now();
    /* 지금 주소와 같은 링크를 다시 누르면 주소가 바뀌지 않으므로 직접 그 자리로 옮깁니다. */
    if(a.getAttribute('href')===location.hash){go();}
  },true);

  /* 휴대폰 메뉴 */
  if(menuBtn){
    menuBtn.addEventListener('click',function(){
      var open=document.body.classList.toggle('menu-open');
      menuBtn.setAttribute('aria-expanded',open?'true':'false');
    });
  }
  [].forEach.call(document.querySelectorAll('.nav a, .logo'),function(a){a.addEventListener('click',closeMenu);});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'){closeMenu();}});

  /* 등장: 화면 아래 15%를 지나 들어온 것이 0.15초씩 차례를 두고 나타납니다. 한 번만 나타납니다. */
  if(motion){
    var io=new IntersectionObserver(function(entries){
      var n=0;
      entries.forEach(function(e){
        if(e.isIntersecting&&!e.target.classList.contains('in')){
          e.target.style.transitionDelay=Math.min(n,5)*150+'ms';
          e.target.classList.add('in');
          n++;
        }
      });
    },{rootMargin:'0px 0px -15% 0px',threshold:0});
    [].forEach.call(document.querySelectorAll('.rv'),function(el){io.observe(el);});
  }else{
    doc.classList.remove('anim');
  }

  /* 창문 효과: 화면 폭 사진이 스크롤보다 조금 느리게 움직입니다. 넓은 화면에서만 켭니다. */
  var pars=[].slice.call(document.querySelectorAll('[data-par]'));
  if(motion&&pars.length){
    var wide=window.matchMedia('(min-width: 821px)');
    var ticking=false;
    var drawPar=function(){
      ticking=false;
      var vh=window.innerHeight;
      pars.forEach(function(box){
        var img=box.querySelector('img');
        if(!img){return;}
        if(!wide.matches){img.style.transform='';return;}
        var r=box.getBoundingClientRect();
        if(!r.height||r.bottom<0||r.top>vh){return;}
        var p=(vh-r.top)/(vh+r.height);            /* 아래에서 들어올 때 0, 위로 나갈 때 1 */
        img.style.transform='translate3d(0,'+((p-0.5)*2*r.height*0.1).toFixed(1)+'px,0)';
      });
    };
    var askPar=function(){if(!ticking){ticking=true;requestAnimationFrame(drawPar);}};
    window.addEventListener('scroll',askPar,{passive:true});
    window.addEventListener('resize',askPar);
    askPar();
  }

  /* 사진 줄: 화살표로 한 장씩, 마우스로 끌어서 넘깁니다. 손가락으로 미는 것은 브라우저가 처리합니다.
     화면에 보이는 동안 4초마다 한 장씩 저절로 넘어가고, 끝에서는 처음으로 돌아갑니다.
     마우스를 올리거나 손을 대거나 글쇠로 고른 동안에는 멈춥니다. */
  [].forEach.call(document.querySelectorAll('[data-rail]'),function(rail){
    var wrap=rail.closest('[data-railwrap]')||rail.parentNode;
    var prev=wrap.querySelector('[data-rail-prev]');
    var next=wrap.querySelector('[data-rail-next]');
    var behavior=motion?'smooth':'auto';
    function step(){
      var t=rail.firstElementChild;
      if(!t){return rail.clientWidth;}
      var gap=parseFloat(getComputedStyle(rail).columnGap)||0;
      return t.getBoundingClientRect().width+gap;
    }
    function max(){return rail.scrollWidth-rail.clientWidth;}
    function update(){
      if(prev){prev.disabled=rail.scrollLeft<=2;}
      if(next){next.disabled=rail.scrollLeft>=max()-2;}
    }
    if(prev){prev.addEventListener('click',function(){rail.scrollBy({left:-step(),behavior:behavior});});}
    if(next){next.addEventListener('click',function(){rail.scrollBy({left:step(),behavior:behavior});});}
    rail.addEventListener('scroll',update,{passive:true});
    window.addEventListener('resize',update);
    window.addEventListener('load',update);
    onShow.push(update);                          /* 숨은 쪽에 있던 줄은 쪽이 열릴 때 화살표 상태를 다시 잽니다 */
    update();

    var down=false,moved=false,startX=0,startLeft=0;
    rail.addEventListener('mousedown',function(e){
      if(e.button!==0){return;}
      down=true;moved=false;startX=e.clientX;startLeft=rail.scrollLeft;
    });
    window.addEventListener('mousemove',function(e){
      if(!down){return;}
      var dx=e.clientX-startX;
      if(!moved&&Math.abs(dx)>5){moved=true;rail.classList.add('dragging');}
      if(moved){rail.scrollLeft=startLeft-dx;}
    });
    window.addEventListener('mouseup',function(){
      if(!down){return;}
      down=false;
      if(!moved){return;}
      /* 놓은 자리에서 가장 가까운 사진에 부드럽게 맞춥니다. */
      var s=step();
      var target=Math.max(0,Math.min(max(),Math.round(rail.scrollLeft/s)*s));
      rail.scrollTo({left:target,behavior:behavior});
      setTimeout(function(){rail.classList.remove('dragging');},motion?520:0);
    });
    rail.addEventListener('click',function(e){
      if(moved){e.preventDefault();e.stopPropagation();moved=false;}
    },true);
    rail.addEventListener('dragstart',function(e){e.preventDefault();});

    if(!motion){return;}
    var visible=false,held=false,auto=null;
    function tick(){
      if(!visible||held||down||document.hidden){return;}
      if(rail.scrollLeft>=max()-2){rail.scrollTo({left:0,behavior:'smooth'});}
      else{rail.scrollBy({left:step(),behavior:'smooth'});}
    }
    function hold(){held=true;}
    function release(){held=false;}
    [rail,prev,next].forEach(function(el){
      if(!el){return;}
      el.addEventListener('mouseenter',hold);
      el.addEventListener('mouseleave',release);
      el.addEventListener('focusin',hold);
      el.addEventListener('focusout',release);
    });
    rail.addEventListener('touchstart',hold,{passive:true});
    rail.addEventListener('touchend',function(){setTimeout(release,4000);},{passive:true});
    new IntersectionObserver(function(entries){
      visible=entries[0].isIntersecting;
      if(visible&&!auto){auto=setInterval(tick,4000);}
      if(!visible&&auto){clearInterval(auto);auto=null;}
    },{threshold:0.5}).observe(rail);
  });

  /* 본문으로 바로 가기: #main은 쪽 이름이 아니므로 주소를 바꾸지 않고 본문으로 초점만 옮깁니다. */
  var skip=document.querySelector('.skip');
  if(skip){skip.addEventListener('click',function(e){
    e.preventDefault();
    var m=document.getElementById('main');
    m.setAttribute('tabindex','-1');
    m.focus({preventScroll:true});
    window.scrollTo(0,0);
  });}

  window.__sosomReady=true;
})();
