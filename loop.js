/* Plays each app film only while it is on screen. With reduced motion, or without JavaScript, the poster stays. */
(function () {
  var vids = document.querySelectorAll("video[data-src]");
  if (!vids.length || !("IntersectionObserver" in window)) return;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      var v = en.target;
      if (en.isIntersecting && !document.hidden) {
        if (!v.getAttribute("src")) v.src = v.dataset.src;
        var p = v.play();
        if (p && p.catch) p.catch(function () {});
      } else {
        v.pause();
      }
    });
  }, { threshold: 0.35 });
  vids.forEach(function (v) { io.observe(v); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) vids.forEach(function (v) { v.pause(); }); });
})();
