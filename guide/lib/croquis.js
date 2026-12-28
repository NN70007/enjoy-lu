/* Croquis du parcours d'un tour : forme = { l: [x,y,…], a: [x,y,…] } en 0..100, donnée par le serveur. */
window.croquisTour = function (forme) {
  var n = function (v) { v = Math.round(Number(v)); return isFinite(v) ? Math.max(0, Math.min(100, v)) : 0; };
  var l = (forme && Array.isArray(forme.l) ? forme.l : []).slice(0, 160).map(n);
  var a = (forme && Array.isArray(forme.a) ? forme.a : []).slice(0, 160).map(n);
  var d = '', c = '', i, vide = l.length < 4 && a.length < 2;
  if (vide) d = 'M8 62 C 28 22, 46 82, 62 46 S 86 30, 92 40';
  for (i = 0; i + 1 < l.length; i += 2) d += (i ? 'L' : 'M') + l[i] + ' ' + l[i + 1];
  for (i = 0; i + 1 < a.length; i += 2) c += '<circle' + (i === 0 ? ' class="d"' : '') + ' cx="' + a[i] + '" cy="' + a[i + 1] + '" r="4.2"/>';
  var e = document.createElement('div');
  e.className = 'croquis' + (vide ? ' vide' : ''); e.setAttribute('aria-hidden', 'true');
  e.innerHTML = '<svg viewBox="-8 -8 116 116" preserveAspectRatio="xMidYMid meet"><path d="' + d + '"/>' + c + '</svg>';
  return e;
};
/* Photo de couverture : remplace le croquis une fois l'image reçue (donnee = base64 JPEG). */
window.couvrirCroquis = function (e, donnee) {
  if (!e || !/^[A-Za-z0-9+/=]+$/.test(String(donnee || ''))) return;
  e.classList.add('photo'); e.style.backgroundImage = 'url(data:image/jpeg;base64,' + donnee + ')';
};
