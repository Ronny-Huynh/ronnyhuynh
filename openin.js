/* Links opened inside social apps run in a cramped built-in browser (no rotate, muted video).
   Offer those visitors a button to Chrome (Android) or Safari (iOS), manual steps,
   or staying here. Normal browsers are left alone. */
(function () {
  "use strict";
  try {
    const ua = navigator.userAgent || "";
    const android = /Android/i.test(ua);
    const ios = /iPhone|iPad|iPod/i.test(ua);
    if (!android && !ios) return;

    const social = /FBAN|FBAV|FB_IAB|FBIOS|Messenger|Instagram|Barcelona|Zalo|TikTok|musical_ly|BytedanceWebview|trill_|Line\/|MicroMessenger|Twitter|LinkedInApp|Snapchat|Pinterest/i.test(ua);
    // Any other embedded webview: Android marks it "; wv)", iOS leaves out "Safari/".
    const webview = android ? /; wv\)/.test(ua) : !/Safari\//.test(ua) && !navigator.standalone;
    if (!social && !webview) return;
    window.__inApp = true; // film.js offers "watch sideways here"
    if (sessionStorage.getItem("openin") === "stay") return;

    const url = location.href;
    const target = android
      ? "intent://" + url.replace(/^https?:\/\//, "").replace(/#.*$/, "") + "#Intent;scheme=" + location.protocol.replace(":", "") + ";package=com.android.chrome;end"
      : ""; // iOS has no dependable link to Safari: unknown schemes blank the page
    const browser = android ? "Chrome" : "Safari";
    const go = () => { location.href = target; };

    const show = () => {
      const box = document.createElement("div");
      box.id = "openin";
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      box.setAttribute("aria-label", "Mở bằng " + browser);
      box.style.cssText = "position:fixed;inset:0;z-index:10000;overflow:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:28px;text-align:center;background:#090A10;color:#BFD4E3;font:16px/1.5 system-ui,sans-serif";
      const btn = "font:600 16px system-ui,sans-serif;border-radius:999px;padding:13px 26px;min-width:230px;border:1px solid #F76A2D;";
      box.innerHTML =
        '<p style="margin:0;font-size:24px;font-weight:700;color:#fff">Mở bằng ' + browser + " để xem trọn vẹn</p>" +
        '<p style="margin:0;max-width:320px">' + (android ? "Bấm nút bên dưới. Nếu không chuyển, bấm" : "Bấm") + ' <b style="color:#F76A2D">⋯</b> (hoặc <b style="color:#F76A2D">⋮</b>) ở góc màn hình rồi chọn <b style="color:#F76A2D">Mở bằng trình duyệt</b>.</p>' +
        (android ? '<button type="button" data-a="go" style="' + btn + 'background:#F76A2D;color:#090A10">Mở Chrome</button>' : "") +
        '<button type="button" data-a="copy" style="' + btn + 'background:transparent;color:#BFD4E3">Sao chép liên kết</button>' +
        '<button type="button" data-a="stay" style="background:none;border:0;color:#7A8797;text-decoration:underline;padding:10px;font:14px system-ui,sans-serif">Xem tiếp tại đây</button>';
      box.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        const a = b.getAttribute("data-a");
        if (a === "go") go();
        else if (a === "stay") { sessionStorage.setItem("openin", "stay"); box.remove(); }
        else {
          const done = () => { b.textContent = "Đã sao chép ✓"; };
          const manual = () => { window.prompt("Sao chép liên kết này:", url); };
          if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, manual); else manual();
        }
      });
      document.body.appendChild(box);
    };

    if (document.body) show(); else document.addEventListener("DOMContentLoaded", show);
    // Never jump on load: apps that do not know these links replace the page with a blank error screen.
  } catch (e) { /* never block the site */ }
})();
