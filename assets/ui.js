/* =========================================================
   N잡 계산소 — 공용 UI 도우미 (ui.js)
   포맷·복사·공유·입력값 URL 공유만 담당. 계산은 calc.js.
   ========================================================= */
(function (root) {
  'use strict';

  var NJUI = {};

  function n(v) {
    var x = typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''));
    return isFinite(x) ? x : 0;
  }

  // 1,234,567원
  NJUI.won = function (v) {
    var x = Math.round(n(v));
    return (x < 0 ? '-' : '') + Math.abs(x).toLocaleString('ko-KR') + '원';
  };

  // 1,234.5만원 (큰 금액 요약)
  NJUI.manwon = function (v) {
    var x = n(v) / 10000;
    var digits = Math.abs(x) >= 100 ? 0 : 1;
    return x.toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits }) + '만원';
  };

  // 3.3%
  NJUI.pct = function (v, digits) {
    var d = digits == null ? 2 : digits;
    return (n(v) * 100).toFixed(d).replace(/\.0+$/, '') + '%';
  };

  NJUI.set = function (id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  };

  NJUI.val = function (id) {
    var el = document.getElementById(id);
    return el ? el.value : '';
  };

  NJUI.numVal = function (id) {
    return n(NJUI.val(id));
  };

  NJUI.checked = function (name) {
    var el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : '';
  };

  // 클립보드 복사 (실패 시 textarea 폴백)
  NJUI.copy = function (text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { fallback(text); });
    }
    fallback(text);
    return Promise.resolve();
    function fallback(t) {
      var ta = document.createElement('textarea');
      ta.value = t;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
    }
  };

  NJUI.flash = function (btn, message) {
    if (!btn) return;
    var original = btn.dataset.label || btn.textContent;
    btn.dataset.label = original;
    btn.textContent = message;
    btn.disabled = true;
    setTimeout(function () {
      btn.textContent = original;
      btn.disabled = false;
    }, 1600);
  };

  // 현재 입력값을 URL 해시에 저장 → 같은 조건으로 결과를 공유할 수 있다
  NJUI.bindState = function (form) {
    if (!form) return;
    var fields = form.querySelectorAll('input[name], select[name]');
    var hash = location.hash.replace(/^#/, '');
    if (hash) {
      var params = new URLSearchParams(hash);
      fields.forEach(function (el) {
        if (!params.has(el.name)) return;
        var v = params.get(el.name);
        if (el.type === 'radio') {
          el.checked = el.value === v;
        } else if (el.type === 'checkbox') {
          el.checked = v === '1';
        } else {
          el.value = v;
        }
      });
    }
    var sync = function () {
      var p = new URLSearchParams();
      fields.forEach(function (el) {
        if (el.type === 'radio') { if (el.checked) p.set(el.name, el.value); }
        else if (el.type === 'checkbox') { p.set(el.name, el.checked ? '1' : '0'); }
        else if (el.value !== '') { p.set(el.name, el.value); }
      });
      try {
        history.replaceState(null, '', location.pathname + (p.toString() ? '#' + p.toString() : ''));
      } catch (e) {}
    };
    form.addEventListener('input', sync);
    form.addEventListener('change', sync);
    sync();
  };

  // 공유하기: Web Share API → 없으면 링크 복사
  NJUI.share = function (btn, title, text) {
    var url = location.href;
    if (navigator.share) {
      navigator.share({ title: title, text: text, url: url }).catch(function () {});
      return;
    }
    NJUI.copy(text + '\n' + url).then(function () {
      NJUI.flash(btn, '링크를 복사했어요');
    });
  };

  // 결과 복사 버튼 공통 처리
  NJUI.bindCopy = function (btnId, getText) {
    var btn = document.getElementById(btnId);
    if (!btn) return;
    btn.addEventListener('click', function () {
      var text = typeof getText === 'function' ? getText() : getText;
      NJUI.copy(text).then(function () { NJUI.flash(btn, '복사 완료'); });
    });
  };

  NJUI.bindShare = function (btnId, getText) {
    var btn = document.getElementById(btnId);
    if (!btn) return;
    btn.addEventListener('click', function () {
      var text = typeof getText === 'function' ? getText() : getText;
      NJUI.share(btn, document.title, text);
    });
  };

  // 숫자 입력 자동 콤마 (input[data-format="money"])
  NJUI.bindMoneyInputs = function (scope) {
    (scope || document).querySelectorAll('input[data-format="money"]').forEach(function (el) {
      var raw = function () { return el.value.replace(/[^0-9]/g, ''); };
      el.addEventListener('input', function () {
        var digits = raw();
        el.value = digits ? Number(digits).toLocaleString('ko-KR') : '';
      });
      if (el.value) {
        var d = String(el.value).replace(/[^0-9]/g, '');
        el.value = d ? Number(d).toLocaleString('ko-KR') : '';
      }
    });
  };

  // money 입력의 실제 숫자값
  NJUI.money = function (id) {
    var el = document.getElementById(id);
    if (!el) return 0;
    return n(String(el.value).replace(/[^0-9.\-]/g, ''));
  };

  root.NJUI = NJUI;
})(typeof globalThis !== 'undefined' ? globalThis : this);
