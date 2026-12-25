/* 시안 5 · 아치. 쪽 바꾸기, 메뉴, 확인 표시, 문구 후보, 화면에 들어올 때 나타나기. */
(function(){
  var SUFFIX=' (시안 5 · 아치)';
  var pages=[].slice.call(document.querySelectorAll('.page'));
  var navLinks=[].slice.call(document.querySelectorAll('[data-nav]'));
  var menuBtn=document.getElementById('menu-btn');
  function closeMenu(){document.body.classList.remove('menu-open');if(menuBtn){menuBtn.setAttribute('aria-expanded','false');}}
  function show(){
    var parts=(location.hash||'#home').slice(1).split(':');
    var page=document.getElementById(parts[0]);
    if(!page||!page.classList.contains('page')){page=document.getElementById('home');}
    pages.forEach(function(p){p.hidden=(p!==page);});
    navLinks.forEach(function(a){
      if(a.getAttribute('href')==='#'+page.id){a.setAttribute('aria-current','page');}else{a.removeAttribute('aria-current');}
    });
    closeMenu();
    document.title=(page.id==='home'?'소솜피부과':page.dataset.title+' | 소솜피부과')+SUFFIX;
    var target=parts[1]&&document.getElementById(parts[1]);
    if(target&&page.contains(target)){target.scrollIntoView();}else{window.scrollTo(0,0);}
  }
  window.addEventListener('hashchange',show);
  show();

  if(menuBtn){menuBtn.addEventListener('click',function(){
    var open=document.body.classList.toggle('menu-open');
    menuBtn.setAttribute('aria-expanded',open?'true':'false');
  });}

  var cleanBtn=document.getElementById('clean-btn');
  if(cleanBtn){cleanBtn.addEventListener('click',function(){
    var on=document.body.classList.toggle('clean');
    cleanBtn.setAttribute('aria-pressed',on?'true':'false');
    cleanBtn.textContent=on?'확인 표시 켜기':'확인 표시 끄기';
  });}

  /* 화면에 들어올 때 한 번 천천히 나타납니다. 움직임 줄이기 설정이면 하지 않습니다. */
  var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduce||!('IntersectionObserver' in window)){return;}
  var els=[].slice.call(document.querySelectorAll('.hero__txt,.phead__txt,.hero .arch,.phead .arch,.dome,.niche__in,.space > .wrap,.sec > .wrap > *'));
  var io=new IntersectionObserver(function(entries){
    entries.forEach(function(e){
      if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}
    });
  },{rootMargin:'0px 0px -6% 0px',threshold:0.04});
  els.forEach(function(el){el.classList.add('rv');io.observe(el);});
  document.documentElement.classList.add('js-rv');
})();
