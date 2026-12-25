/* 시안 2 · 돌. 쪽 바꾸기, 휴대폰 메뉴, 확인 표시 끄기, 화면에 들어올 때 천천히 나타나기만 합니다. */
(function(){
  var d=document.documentElement;
  try{
    var pages=[].slice.call(document.querySelectorAll('.page'));
    var navLinks=[].slice.call(document.querySelectorAll('[data-nav]'));
    var menuBtn=document.getElementById('menu-btn');
    var SUFFIX=' (시안 2 · 돌)';

    function closeMenu(){document.body.classList.remove('menu-open');menuBtn.setAttribute('aria-expanded','false');}
    function show(){
      var parts=(location.hash||'#home').slice(1).split(':');
      var page=document.getElementById(parts[0]);
      if(!page||!page.classList.contains('page')){page=document.getElementById('home');}
      pages.forEach(function(p){p.classList.toggle('on',p===page);});
      navLinks.forEach(function(a){
        if(a.getAttribute('href')==='#'+page.id){a.setAttribute('aria-current','page');}else{a.removeAttribute('aria-current');}
      });
      closeMenu();
      document.title=(page.id==='home'?'소솜피부과':page.getAttribute('data-title')+' | 소솜피부과')+SUFFIX;
      var target=parts[1]&&document.getElementById(parts[1]);
      if(target&&page.contains(target)){target.scrollIntoView();}else{window.scrollTo(0,0);}
    }
    window.addEventListener('hashchange',show);
    show();

    menuBtn.addEventListener('click',function(){
      var open=document.body.classList.toggle('menu-open');
      menuBtn.setAttribute('aria-expanded',open?'true':'false');
    });

    var cleanBtn=document.getElementById('clean-btn');
    if(cleanBtn)cleanBtn.addEventListener('click',function(){
      var on=document.body.classList.toggle('clean');
      cleanBtn.setAttribute('aria-pressed',on?'true':'false');
      cleanBtn.textContent=on?'확인 표시 켜기':'확인 표시 끄기';
    });

    var calm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    if('IntersectionObserver' in window&&!calm){
      var els=[].slice.call(document.querySelectorAll('.hero-t,.hero-ph,.sec-h,.sec-b,.cl,.cl-ph,.space-h,.space figure,.doc-ph,.doc-t,.cv,.sec.center .wrap'));
      var io=new IntersectionObserver(function(entries){
        entries.forEach(function(e){
          if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}
        });
      },{rootMargin:'0px 0px -6% 0px',threshold:0.06});
      els.forEach(function(el){el.classList.add('rv');});
      d.classList.add('anim');
      els.forEach(function(el){io.observe(el);});
    }
  }catch(e){
    d.classList.remove('js');d.classList.remove('anim');
  }
})();
