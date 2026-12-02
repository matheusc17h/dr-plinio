
(function () {
  'use strict';

  var canvas = document.querySelector('.hero__mosaico');
  if (!canvas) return;
  var MQ = window.matchMedia('(min-width: 768px)');
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

 
  if (MQ.matches) iniciar();
  else if (MQ.addEventListener) {
    MQ.addEventListener('change', function espera() {
      if (!MQ.matches) return;
      MQ.removeEventListener('change', espera);
      iniciar();
    });
  }

  function iniciar() {
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var CELULA = 28, VAO = 3;
    var W = 0, H = 0, dpr = 1;
    // só os ladrilhos visíveis, com tudo que não muda no tempo já calculado
    // (posição, máscara, defasagem): o quadro só faz as ondas
    var cel = [];
    // paleta pré-montada: a cor muda em degraus (imperceptível) e a
    // transparência vai no globalAlpha — nada de montar/interpretar
    // uma string rgba() por ladrilho a cada quadro
    var NIVEIS = 32, PALETA = [];
    for (var n = 0; n <= NIVEIS; n++) {
      var c = n / NIVEIS;
      PALETA.push('rgb(' + Math.round(201 + 23 * c) + ',' + Math.round(169 + 32 * c) + ',' + Math.round(106 + 48 * c) + ')');
    }
    var CLARO = 'rgb(245,244,241)';
    var FPS_MS = 1000 / 30;   // ondas lentas: 30 quadros bastam e liberam a rolagem

    // variação fixa por ladrilho: o mosaico não pulsa todo igual
    function hash(i, j) { var x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return x - Math.floor(x); }

    function mede() {
      var r = canvas.getBoundingClientRect();
      // ladrilhos são retângulos lisos: 1,5x já fica nítido e corta
      // pela metade os pixels a pintar numa tela retina
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = r.width; H = r.height;
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var cols = Math.ceil(W / CELULA) + 1, rows = Math.ceil(H / CELULA) + 1;
      cel = [];
      for (var j = 0; j < rows; j++) {
        var y = j * CELULA;
        // apagado logo abaixo da nav e some de vez no pé: o hero termina no mesmo
        // grafite liso em que o Propósito começa, sem emenda entre as seções
        var vert = smooth(0, H * 0.22, y) * (1 - smooth(H * 0.6, H * 0.96, y));
        for (var i = 0; i < cols; i++) {
          var x = i * CELULA;
          // máscara: quase nada atrás do texto, mais vivo à direita
          var m = (0.08 + 0.92 * smooth(W * 0.34, W * 0.86, x)) * vert;
          if (m < 0.02) continue;
          // fase das duas ondas pela posição (fixa) + defasagem do ladrilho
          cel.push({
            x: x, y: y, m: m,
            p1: (x * 0.8 + y * 0.45) / 95,
            p2: (-x * 0.35 + y) / 130 + 1.7,
            f: hash(i, j) * 6.283
          });
        }
      }
    }

    function smooth(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

    function desenha(t) {
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);
      var lado = CELULA - VAO, t1 = t * 0.85, t2 = t * 0.55, t3 = t * 1.3;
      for (var k = 0; k < cel.length; k++) {
        var c = cel[k];
        // duas ondas cruzando o mosaico + a defasagem de cada ladrilho
        var w = Math.sin(c.p1 - t1) + 0.65 * Math.sin(c.p2 - t2) + 0.25 * Math.sin(t3 + c.f);
        var q = Math.max(0, (w + 1.9) / 3.8);
        var crista = q * q * q * q * q;
        var s = lado * (0.42 + 0.58 * crista);         // ladrilho cresce na crista
        var o = (lado - s) / 2;
        // repouso: claro quase transparente; crista: dourado → champanhe
        if (crista > 0.12) {
          ctx.fillStyle = PALETA[Math.round(crista * NIVEIS)];
          ctx.globalAlpha = (0.03 + 0.26 * crista) * c.m;
        } else {
          ctx.fillStyle = CLARO;
          ctx.globalAlpha = 0.03 * c.m;
        }
        ctx.fillRect(c.x + o, c.y + o, s, s);
      }
    }

    var raf = null, inicio = performance.now(), naTela = true, ultimo = -Infinity;
    function quadro(agora) {
      raf = null;
      if (REDUCED) { desenha(4); return; }
      // 30 fps: pula o quadro se ainda não deu o intervalo
      if (agora - ultimo >= FPS_MS - 2) { ultimo = agora; desenha((agora - inicio) / 1000); }
      agenda();
    }
    function ativo() { return MQ.matches && naTela && !document.hidden; }
    function agenda() { if (raf === null && ativo()) raf = requestAnimationFrame(quadro); }
    function para() { if (raf !== null) { cancelAnimationFrame(raf); raf = null; } }
    function sync() { if (ativo()) agenda(); else para(); }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { naTela = es[0].isIntersecting; sync(); }).observe(canvas);
    }
    document.addEventListener('visibilitychange', sync);
    if (MQ.addEventListener) MQ.addEventListener('change', sync);
    var tm = 0;
    window.addEventListener('resize', function () {
      clearTimeout(tm);
      tm = setTimeout(function () { mede(); if (REDUCED) quadro(performance.now()); }, 120);
    });

    mede();
    quadro(performance.now());
  }
})();
