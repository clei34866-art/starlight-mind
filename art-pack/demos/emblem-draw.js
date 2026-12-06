/* ============================================================
   星空心灵 · 徽章描线动画 emblem-draw.js  (v1.5)
   依赖：emblem-draw.css。SVG 须是行内 <svg>（<img> 引用
   的 SVG 无法从外部 JS 取到 path），描线元素支持 <path> 与
   无填充描边 <circle>（如积极心理学太阳圆环）；实心圆点用
   <circle fill="…">（描完淡入，不参与描线）。
   ------------------------------------------------------------
   API（挂在 window.EmblemDraw 上）：
     prepare(svg)             量长度、藏起线条，不播放
     reset(svg)               重置回未描画状态（供重播用）
     play(svg, opts)          从头描画一枚徽章，返回 Promise
     playAll(container, opts) 容器内徽章依次描画
     setProgress(svg, p)      冻结在进度 p（0~1），供截图
     playOnIsmEnter(svg)      触发示例：进入主义页时播放
     playOnAchievement(svg)   触发示例：解锁成就时播放
   opts：{ duration, stagger, delay }，单位 ms。
   ============================================================ */
(function (global) {
  'use strict';

  var DEFAULTS = { duration: 900, stagger: 160, delay: 0 };

  function prefersReducedMotion() {
    return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function isFilled(el) {
    // 有 fill 颜色的 circle 是装饰圆点（门把手、铃铛坠），淡入即可
    var fill = el.getAttribute('fill');
    return fill && fill !== 'none';
  }

  function strokeLength(el) {
    if (typeof el.getTotalLength === 'function') {
      try {
        var len = el.getTotalLength();
        if (len && isFinite(len)) return len;
      } catch (e) {}
    }
    if (el.tagName && el.tagName.toLowerCase() === 'circle') {
      var r = parseFloat(el.getAttribute('r')) || 0;
      return 2 * Math.PI * r;
    }
    return 0;
  }

  function pathsOf(svg) {
    // 包含 <path> 以及无填充的描边 <circle>（如积极心理学太阳外环）
    return Array.prototype.slice.call(svg.querySelectorAll('path, circle')).filter(function (el) {
      return el.tagName.toLowerCase() === 'path' || !isFilled(el);
    });
  }

  function dotsOf(svg) {
    return Array.prototype.slice.call(svg.querySelectorAll('circle')).filter(isFilled);
  }

  function readOpts(opts) {
    opts = opts || {};
    return {
      duration: opts.duration != null ? opts.duration : DEFAULTS.duration,
      stagger: opts.stagger != null ? opts.stagger : DEFAULTS.stagger,
      delay: opts.delay || 0
    };
  }

  /* 量每条描线元素长度并隐藏；圆点先透明。只做初始化，不播放。 */
  function prepare(svg) {
    if (!svg || svg.dataset.drawPrepared === '1') return svg;
    pathsOf(svg).forEach(function (p) {
      var len = strokeLength(p);
      p.dataset.drawLength = String(len);
      p.style.strokeDasharray = String(len);
      p.style.strokeDashoffset = String(len);
      p.classList.add('draw-path');
    });
    dotsOf(svg).forEach(function (c) { c.classList.add('draw-dot'); });
    svg.classList.add('emblem-draw');
    svg.dataset.drawPrepared = '1';
    return svg;
  }

  /* 瞬间重置到未描画态，支持任意次数重播。 */
  function reset(svg) {
    prepare(svg);
    svg.classList.add('no-transition');
    svg.classList.remove('is-drawn');
    pathsOf(svg).forEach(function (p) {
      var len = p.dataset.drawLength || String(strokeLength(p));
      p.style.strokeDasharray = len;
      p.style.strokeDashoffset = len;
      p.style.setProperty('--path-delay', '0ms');
    });
    dotsOf(svg).forEach(function (c) {
      c.style.opacity = '';
      c.style.setProperty('--dot-delay', '0ms');
    });
    void svg.getBoundingClientRect();
    svg.classList.remove('no-transition');
    return svg;
  }

  /* 从头描画一枚徽章：各元素按顺序起笔，圆点在末尾淡入。 */
  function play(svg, opts) {
    if (!svg) return Promise.resolve();
    if (prefersReducedMotion()) {
      setProgress(svg, 1);
      return Promise.resolve();
    }

    var o = readOpts(opts);
    reset(svg);

    var paths = pathsOf(svg);
    var dots = dotsOf(svg);
    var total = o.delay + paths.length * o.stagger + o.duration;

    paths.forEach(function (p, i) {
      p.style.setProperty('--path-delay', (o.delay + i * o.stagger) + 'ms');
      p.style.transitionDuration = o.duration + 'ms';
    });
    dots.forEach(function (c) {
      c.style.setProperty('--dot-delay', Math.max(0, total - 350) + 'ms');
    });

    // 强制重排，让浏览器先应用“藏起”态，再过渡到 0
    void svg.getBoundingClientRect();

    requestAnimationFrame(function () {
      paths.forEach(function (p) { p.style.strokeDashoffset = '0'; });
      svg.classList.add('is-drawn');
    });

    return new Promise(function (resolve) {
      setTimeout(resolve, total + 400);
    });
  }

  /* 容器内所有徽章依次描画（演示页用）。 */
  function playAll(container, opts) {
    var o = readOpts(opts);
    var svgs = Array.prototype.slice.call(
      container.querySelectorAll('svg.emblem-draw, svg[data-emblem]')
    );
    if (prefersReducedMotion()) {
      svgs.forEach(function (svg) { setProgress(svg, 1); });
      return Promise.resolve();
    }
    // 点击重播全部时先把容器内全部徽章同时复位，避免旧完成态残留
    svgs.forEach(function (svg) { reset(svg); });
    var chain = Promise.resolve();
    svgs.forEach(function (svg, i) {
      chain = chain.then(function () {
        return play(svg, { duration: o.duration, stagger: o.stagger, delay: i === 0 ? o.delay : 250 });
      });
    });
    return chain;
  }

  /* 冻结在进度 p（0~1）：按元素顺序依次描画，供 ?p= 截图。 */
  function setProgress(svg, p) {
    p = Math.max(0, Math.min(1, p));
    prepare(svg);
    svg.classList.add('no-transition');
    svg.classList.toggle('is-drawn', p >= 1);
    var paths = pathsOf(svg);
    var n = paths.length || 1;
    paths.forEach(function (path, i) {
      var local = Math.max(0, Math.min(1, p * n - i));
      var len = parseFloat(path.dataset.drawLength) || strokeLength(path);
      path.style.strokeDashoffset = String(len * (1 - local));
    });
    dotsOf(svg).forEach(function (c) {
      c.style.opacity = p >= 0.85 ? String((p - 0.85) / 0.15) : '0';
    });
    return svg;
  }

  /* --- 三种触发：前端按场景调用下面两个函数即可 --- */

  function autoPlayOnLoad() {
    document.addEventListener('DOMContentLoaded', function () {
      var frozen = new URLSearchParams(location.search).get('p');
      if (frozen !== null) {
        document.querySelectorAll('svg.emblem-draw, svg[data-emblem]').forEach(function (svg) {
          setProgress(svg, parseFloat(frozen));
        });
        return;
      }
      playAll(document, { delay: 300 });
    });
  }

  function playOnIsmEnter(svg) {
    return play(svg, { duration: 1000, stagger: 180, delay: 150 });
  }

  function playOnAchievement(svg) {
    return play(svg, { duration: 1400, stagger: 220, delay: 200 });
  }

  global.EmblemDraw = {
    prepare: prepare,
    reset: reset,
    play: play,
    playAll: playAll,
    setProgress: setProgress,
    playOnIsmEnter: playOnIsmEnter,
    playOnAchievement: playOnAchievement,
    autoPlayOnLoad: autoPlayOnLoad
  };

  autoPlayOnLoad();
})(window);
