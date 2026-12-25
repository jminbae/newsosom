/* 소솜피부과 시안 3 「원」: 쪽 바꾸기, 메뉴, 확인 표시, 첫 화면 문구 후보, 천천히 나타나기 */
(function(){
  var doc=document, root=doc.documentElement;
  var pages=[].slice.call(doc.querySelectorAll('.page'));
  var navLinks=[].slice.call(doc.querySelectorAll('[data-nav]'));
  var menuBtn=doc.getElementById('menu-btn');

  function closeMenu(){doc.body.classList.remove('menu-open');if(menuBtn)menuBtn.setAttribute('aria-expanded','false');}
  function show(){
    var parts=(location.hash||'#home').slice(1).split(':');
    var page=doc.getElementById(parts[0]);
    if(!page||!page.classList.contains('page')){page=doc.getElementById('home');}
    pages.forEach(function(p){p.hidden=(p!==page);});
    navLinks.forEach(function(a){
      if(a.getAttribute('href')==='#'+page.id){a.setAttribute('aria-current','page');}else{a.removeAttribute('aria-current');}
    });
    closeMenu();
    doc.title=(page.id==='home'?'소솜피부과':page.getAttribute('data-title')+' | 소솜피부과')+' (시안 3 · 원)';
    var target=parts[1]&&doc.getElementById(parts[1]);
    if(target&&page.contains(target)){target.scrollIntoView();}else{window.scrollTo(0,0);}
  }
  window.addEventListener('hashchange',show);
  show();

  if(menuBtn){menuBtn.addEventListener('click',function(){
    var open=doc.body.classList.toggle('menu-open');
    menuBtn.setAttribute('aria-expanded',open?'true':'false');
  });}

  var cleanBtn=doc.getElementById('clean-btn');
  if(cleanBtn){cleanBtn.addEventListener('click',function(){
    var on=doc.body.classList.toggle('clean');
    cleanBtn.setAttribute('aria-pressed',on?'true':'false');
  });}

  /* 화면에 들어올 때 한 번만 천천히 나타납니다. 계속 도는 움직임은 없습니다. */
  var items=[].slice.call(doc.querySelectorAll('[data-rv]'));
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){
      es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}});
    },{rootMargin:'0px 0px -8% 0px',threshold:.05});
    items.forEach(function(el){io.observe(el);});
  }else{
    items.forEach(function(el){el.classList.add('in');});
  }
  window.__sosomReady=true;
})();
