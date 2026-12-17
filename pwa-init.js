(function () {
  if (window.__safenetPwaInit) return;
  window.__safenetPwaInit = true;

  var isLocalFile = window.location.protocol === 'file:';

  // 1. Register Service Worker for offline support (requires HTTPS or localhost)
  if (!isLocalFile && 'serviceWorker' in navigator) {
    var registerSw = function () {
      navigator.serviceWorker.register('./sw.js').catch(function (err) {
        console.warn('SafeNet PWA SW register error:', err);
      });
    };
    if (document.readyState === 'complete') {
      registerSw();
    } else {
      window.addEventListener('load', registerSw);
    }
  }

  // 2. Skip banner if already installed as standalone app
  var isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  if (isStandalone) return;

  var DISMISS_KEY = 'safenet_pwa_banner_dismissed_v2';
  try {
    if (sessionStorage.getItem(DISMISS_KEY) === '1') return;
  } catch (e) {}

  var deferredPrompt = null;
  var bannerEl = null;

  var ua = window.navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
  var isAndroid = /Android/i.test(ua);
  var isSafari = /^((?!chrome|android|crios|fxios|edgios).)*safari/i.test(ua);
  var isInApp = /Zalo|FBAN|FBAV|Messenger|Instagram|Line|MicroMessenger|TikTok/i.test(ua);

  function removeBanner(remember) {
    if (bannerEl && bannerEl.parentNode) {
      bannerEl.parentNode.removeChild(bannerEl);
      bannerEl = null;
    }
    if (remember !== false) {
      try {
        sessionStorage.setItem(DISMISS_KEY, '1');
      } catch (e) {}
    }
  }

  function createBanner(options) {
    removeBanner(false);

    var wrap = document.createElement('div');
    wrap.id = 'safenet-pwa-banner';
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', 'Cài đặt ứng dụng');
    wrap.style.cssText =
      'position:fixed;left:12px;right:12px;bottom:76px;z-index:99999;' +
      'background:linear-gradient(135deg,#1e3a8a,#1d4ed8);color:#fff;' +
      'border-radius:16px;padding:12px 14px;box-shadow:0 12px 30px rgba(15,23,42,.35);' +
      'display:flex;align-items:center;gap:12px;font-family:system-ui,-apple-system,sans-serif;' +
      'max-width:520px;margin:0 auto;border:1px solid rgba(255,255,255,.22);';

    var icon = document.createElement('img');
    icon.src = './icons/icon-192.png';
    icon.alt = 'SafeNet THCS';
    icon.style.cssText =
      'width:42px;height:42px;border-radius:10px;flex-shrink:0;background:#fff;';
    icon.onerror = function () {
      icon.style.display = 'none';
    };

    var textBox = document.createElement('div');
    textBox.style.cssText = 'flex:1;min-width:0;';

    var title = document.createElement('div');
    title.textContent = options.title;
    title.style.cssText = 'font-weight:700;font-size:14px;line-height:1.25;';

    var desc = document.createElement('div');
    desc.textContent = options.desc;
    desc.style.cssText =
      'font-size:12px;opacity:.94;margin-top:3px;line-height:1.38;';

    textBox.appendChild(title);
    textBox.appendChild(desc);

    wrap.appendChild(icon);
    wrap.appendChild(textBox);

    if (options.actionText && typeof options.onAction === 'function') {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = options.actionText;
      btn.style.cssText =
        'background:#fff;color:#1e3a8a;border:none;border-radius:10px;' +
        'padding:8px 12px;font-weight:700;font-size:13px;cursor:pointer;flex-shrink:0;';
      btn.addEventListener('click', options.onAction);
      wrap.appendChild(btn);
    }

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Đóng');
    closeBtn.textContent = '×';
    closeBtn.style.cssText =
      'background:rgba(255,255,255,.16);color:#fff;border:none;border-radius:50%;' +
      'width:28px;height:28px;font-size:18px;line-height:1;cursor:pointer;flex-shrink:0;';
    closeBtn.addEventListener('click', function () {
      removeBanner(true);
    });
    wrap.appendChild(closeBtn);

    document.body.appendChild(wrap);
    bannerEl = wrap;
  }

  function runAfterLoad(fn) {
    if (document.readyState === 'complete') {
      fn();
    } else {
      window.addEventListener('load', fn);
    }
  }

  // Case A: Opened from local file:// (cannot install PWA)
  if (isLocalFile) {
    runAfterLoad(function () {
      createBanner({
        title: 'Chưa thể cài app từ file nội bộ',
        desc: 'Hãy mở ứng dụng qua đường link web HTTPS (Netlify / GitHub Pages) để cài lên Android & iOS.'
      });
    });
    return;
  }

  // Case B: Opened inside Zalo / Messenger / Facebook in-app browser
  if (isInApp) {
    runAfterLoad(function () {
      createBanner({
        title: 'Mở bằng trình duyệt ngoài để cài app',
        desc: isIOS
          ? 'Bạn đang mở trong Zalo/Messenger. Bấm dấu ⋯ góc màn hình → chọn "Mở bằng Safari" để cài lên iPhone.'
          : 'Bạn đang mở trong Zalo/Messenger. Bấm dấu ⋮ hoặc ⋯ góc trên phải → chọn "Mở bằng Chrome" để cài app.'
      });
    });
    return;
  }

  // Case C: Native Android / Chrome / Edge install prompt
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    createBanner({
      title: 'Cài đặt SafeNet THCS Pro',
      desc: 'Dùng toàn màn hình, mở nhanh & hoạt động cả khi offline.',
      actionText: 'Cài app',
      onAction: function () {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        deferredPrompt.userChoice.finally(function () {
          deferredPrompt = null;
          removeBanner(true);
        });
      }
    });
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    removeBanner(true);
  });

  // Case D: iOS (Safari vs non-Safari)
  if (isIOS) {
    runAfterLoad(function () {
      setTimeout(function () {
        if (isSafari) {
          createBanner({
            title: 'Cài SafeNet lên iPhone / iPad',
            desc: 'Bấm nút Chia sẻ (↑) ở thanh dưới cùng → chọn "Thêm vào MH chính" → bấm "Thêm".'
          });
        } else {
          createBanner({
            title: 'Mở bằng Safari để cài lên iPhone',
            desc: 'iOS chỉ hỗ trợ cài app từ Safari. Hãy copy link này và dán vào Safari → Chia sẻ → Thêm vào MH chính.'
          });
        }
      }, 1200);
    });
    return;
  }

  // Case E: Android fallback if beforeinstallprompt did not fire (e.g. Firefox, Samsung Internet, Cốc Cốc)
  if (isAndroid) {
    runAfterLoad(function () {
      setTimeout(function () {
        if (!deferredPrompt && !bannerEl) {
          createBanner({
            title: 'Cài SafeNet lên điện thoại Android',
            desc: 'Bấm menu ⋮ ở góc trên phải trình duyệt → chọn "Cài đặt ứng dụng" hoặc "Thêm vào Màn hình chính".'
          });
        }
      }, 2500);
    });
  }
})();
