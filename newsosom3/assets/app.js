/* 소솜피부과 시안 3 · 살결
   하는 일: 쪽을 바꿀 때 메뉴 표시와 제목 맞추기, 휴대폰 메뉴, 화면에 들어올 때 천천히 나타나기.
   쪽을 바꾸는 일 자체는 index.html 머리의 짧은 스크립트와 CSS가 맡습니다. */
(function(){
  var doc=document.documentElement;
  var BASE='소솜피부과 (시안 3 · 살결)';
  var navLinks=[].slice.call(document.querySelectorAll('[data-nav]'));
  var menuBtn=document.getElementById('menu-btn');

  function closeMenu(){
    document.body.classList.remove('menu-open');
    if(menuBtn){menuBtn.setAttribute('aria-expanded','false');}
  }

  function show(){
    var parts=(location.hash||'#home').slice(1).split(':');
    var page=document.getElementById(parts[0]);
    if(!page||!page.classList.contains('page')){page=document.getElementById('home');}
    navLinks.forEach(function(a){
      if(a.getAttribute('href')==='#'+page.id){a.setAttribute('aria-current','page');}
      else{a.removeAttribute('aria-current');}
    });
    closeMenu();
    document.title=page.id==='home'?BASE:page.getAttribute('data-title')+' | '+BASE;
    var target=parts[1]&&document.getElementById(parts[1]);
    if(target&&page.contains(target)){target.scrollIntoView();}else{window.scrollTo(0,0);}
  }
  window.addEventListener('hashchange',show);
  show();

  /* 첫 화면 머리: 맨 위에서는 사진 위에 투명하게, 내려가면 바탕색을 줍니다. */
  function onScroll(){doc.classList.toggle('scrolled',window.scrollY>24);}
  window.addEventListener('scroll',onScroll,{passive:true});
  onScroll();

  /* 지금 보는 쪽의 메뉴를 다시 눌러도 휴대폰 메뉴가 닫히게 합니다. */
  [].forEach.call(document.querySelectorAll('.nav a'),function(a){a.addEventListener('click',closeMenu);});

  if(menuBtn){
    menuBtn.addEventListener('click',function(){
      var open=document.body.classList.toggle('menu-open');
      menuBtn.setAttribute('aria-expanded',open?'true':'false');
    });
  }

  /* 등장: 화면에 들어온 것만 한 번 옅게 나타납니다. */
  var items=[].slice.call(document.querySelectorAll('.rv'));
  if(doc.classList.contains('anim')&&'IntersectionObserver' in window){
    var io=new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}
      });
    },{rootMargin:'0px 0px -6% 0px',threshold:0.05});
    items.forEach(function(el){io.observe(el);});
  }else{
    doc.classList.remove('anim');
  }
  window.__sosomReady=true;
})();
