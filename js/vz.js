/* Shared navigation. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  /* ---------- Menu: a disclosure button below 1280 px ---------- */
  var toggle = doc.querySelector('.menu-toggle');
  var nav = doc.getElementById('site-nav');
  function setMenu(open) {
    toggle.setAttribute('aria-expanded', String(open));
    root.classList.toggle('menu-open', open);
  }
  if (toggle && nav) {
    toggle.addEventListener('click', function () { setMenu(toggle.getAttribute('aria-expanded') !== 'true'); });
    // The open menu covers the page: when focus moves anywhere outside it and its button (a link, the header
    // button, or a scene's frame), the menu closes, so keyboard focus never lands on covered content.
    // A click on the panel's empty space leaves focus on the body and keeps it open. Escape closes it and
    // returns focus to the button.
    var leave = function () {
      setTimeout(function () {
        var a = doc.activeElement;
        if (root.classList.contains('menu-open') && a && a !== doc.body && !nav.contains(a) && !toggle.contains(a)) setMenu(false);
      }, 0);
    };
    nav.addEventListener('focusout', leave);
    toggle.addEventListener('focusout', leave);
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); toggle.focus(); }
    });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    matchMedia('(min-width: 1280px)').addEventListener('change', function (m) { if (m.matches) setMenu(false); });
  }

})();
