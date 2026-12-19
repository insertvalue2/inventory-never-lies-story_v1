// 테마(기본/다크), 목차 여닫기, 글자 크기, 읽던 자리 기억, 독서 진행률, 앞뒤 장 넘기기
(function () {
  var root = document.documentElement, body = document.body, ls = window.localStorage;
  var get = function (k) { try { return ls.getItem(k); } catch (e) { return null; } };
  var set = function (k, v) { try { ls.setItem(k, v); } catch (e) {} };

  // 1. 기본 / 다크 테마 전환 및 전 장 유지
  var tools = document.querySelector('.bar-tools');
  var currentTheme = get('novel.theme') === 'dark' ? 'dark' : 'default';

  var themeBtns = [];
  var applyTheme = function (theme, save) {
    var next = theme === 'dark' ? 'dark' : 'default';
    if (next === 'dark') {
      root.dataset.theme = 'dark';
    } else {
      delete root.dataset.theme;
    }
    if (save) set('novel.theme', next);
    themeBtns.forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-theme-set') === next ? 'true' : 'false');
    });
  };

  if (tools) {
    var sw = document.createElement('span');
    sw.className = 'theme-switch';
    sw.setAttribute('role', 'group');
    sw.setAttribute('aria-label', '화면 모드 선택');
    [
      { id: 'default', label: '기본', title: '기본 모드' },
      { id: 'dark', label: '다크', title: '다크 모드' }
    ].forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = item.label;
      b.title = item.title;
      b.setAttribute('data-theme-set', item.id);
      b.addEventListener('click', function () { applyTheme(item.id, true); });
      sw.appendChild(b);
      themeBtns.push(b);
    });
    tools.insertBefore(sw, tools.firstChild);
  }
  applyTheme(currentTheme, false);

  window.addEventListener('storage', function (e) {
    if (e.key === 'novel.theme') {
      applyTheme(e.newValue === 'dark' ? 'dark' : 'default', false);
    }
  });

  // 2. 목차 여닫기
  if (get('novel.toc') === '1' && window.innerWidth >= 1152) body.classList.add('toc-open');
  var tocBtn = document.getElementById('toc-btn');
  if (tocBtn) {
    tocBtn.addEventListener('click', function () {
      set('novel.toc', body.classList.toggle('toc-open') ? '1' : '0');
    });
  }

  // 3. 글자 크기 조절
  var size = parseFloat(get('novel.size')) || 1.125;
  var applySize = function () { root.style.setProperty('--fs', size + 'rem'); };
  applySize();
  var sizeUp = document.getElementById('size-up'), sizeDown = document.getElementById('size-down');
  if (sizeUp) sizeUp.addEventListener('click', function () { size = Math.min(1.55, +(size + 0.0625).toFixed(4)); set('novel.size', size); applySize(); });
  if (sizeDown) sizeDown.addEventListener('click', function () { size = Math.max(0.875, +(size - 0.0625).toFixed(4)); set('novel.size', size); applySize(); });

  // 4. 장 번호 키커, 상단 독서 진행률, 읽던 자리 기억
  var art = document.querySelector('article[data-chapter]');
  if (art) {
    var ch = art.getAttribute('data-chapter'), key = 'novel.pos.' + ch;
    var h1 = art.querySelector('h1');
    if (h1 && !art.querySelector('.ch-kicker')) {
      var kicker = document.createElement('p');
      kicker.className = 'ch-kicker';
      kicker.textContent = 'CHAPTER ' + ch;
      art.insertBefore(kicker, h1);
    }

    var prog = document.createElement('div');
    prog.className = 'read-progress';
    prog.setAttribute('aria-hidden', 'true');
    body.insertBefore(prog, body.firstChild);
    var updateProg = function () {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      var pct = h > 0 ? Math.min(100, Math.max(0, (window.scrollY / h) * 100)) : 0;
      prog.style.width = pct + '%';
    };
    updateProg();

    var saved = parseInt(get(key), 10);
    if (saved > 0 && !location.hash) window.scrollTo(0, saved);
    var t;
    window.addEventListener('scroll', function () {
      updateProg();
      clearTimeout(t);
      t = setTimeout(function () { set(key, Math.round(window.scrollY)); set('novel.last', ch); }, 200);
    }, { passive: true });
    set('novel.last', ch);
  } else {
    var last = get('novel.last'), box = document.getElementById('resume');
    if (last && box) {
      var a = document.querySelector('.contents a[href="' + last + '.html"]');
      if (a) { box.hidden = false; box.innerHTML = '읽던 곳: <a href="' + last + '.html">' + a.textContent + '</a>'; }
    }
  }

  // 5. 앞 장, 다음 장 이동 (키보드 화살표 + 상단 버튼)
  var prevA = document.querySelector('.pager a.prev'), nextA = document.querySelector('.pager a.next');
  if (!art) nextA = document.querySelector('.contents a');
  var go = function (a) { if (a) location.href = a.getAttribute('href'); };
  var addArrow = function (a, text, label) {
    if (!tools || !a) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'nav-arrow'; b.textContent = text;
    b.setAttribute('aria-label', label);
    b.title = label + ': ' + a.textContent.replace(/^(앞 장|다음 장|끝)/, '').trim();
    b.addEventListener('click', function () { go(a); });
    if (text === '←') {
      var ref = tools.querySelector('#size-down') || tools.firstChild;
      tools.insertBefore(b, ref);
    } else {
      tools.appendChild(b);
    }
  };
  addArrow(prevA, '←', '앞 장');
  addArrow(nextA, '→', art ? '다음 장' : '1장부터 읽기');

  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (document.querySelector('.art-lightbox.open')) return;
    var el = e.target, tag = el && el.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el && el.isContentEditable)) return;
    if (e.key === 'ArrowLeft' && prevA) { e.preventDefault(); go(prevA); }
    if (e.key === 'ArrowRight' && nextA) { e.preventDefault(); go(nextA); }
  });

  // 6. 장 말미 도감 이미지 클릭 확대 라이트박스
  var imgs = document.querySelectorAll('figure.scene-art img');
  if (imgs.length) {
    var lb = document.createElement('div');
    lb.className = 'art-lightbox';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', '도감 크게 보기');
    var lbImg = document.createElement('img');
    lb.appendChild(lbImg);
    document.body.appendChild(lb);
    var closeLb = function () { lb.classList.remove('open'); };
    lb.addEventListener('click', closeLb);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeLb(); });
    imgs.forEach(function (img) {
      img.addEventListener('click', function () {
        lbImg.src = img.src;
        lbImg.alt = img.alt || '';
        lb.classList.add('open');
      });
    });
  }
})();
