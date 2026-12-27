// 第96便: 古いブラウザ（更新されていない Android の Chrome など）を見分けて、画面の下に「更新してください」を出す。
// 画面の組み立て（React）が終わってから出す。CSSの読み込みに頼らない（崩れていても読めるよう、見た目はすべてその場の style で書く）。閉じるとその端末では7日出さない。
export const LEGACY_BROWSER_SCRIPT = `(function(){try{
var ua=navigator.userAgent||"";var m=ua.match(/Chrome\\/(\\d+)/);var v=m?parseInt(m[1],10):0;
var S=window.CSS&&CSS.supports?function(p,x){return CSS.supports(p,x)}:function(){return false};
var old=(m&&v<100)||!S("aspect-ratio","1")||!S("inset","0");
if(!S("container-type","size"))document.documentElement.classList.add("no-cq");
if(!old)return;document.documentElement.classList.add("legacy-browser");
var k="legacy_notice_until";var u=+(localStorage.getItem(k)||0);if(u>Date.now())return;
function show(){if(document.getElementById("legacy-note"))return;var d=document.createElement("div");d.id="legacy-note";
d.setAttribute("role","alert");
d.style.cssText="position:fixed;left:8px;right:8px;bottom:8px;z-index:2147483647;background:#fff8e6;color:#4a3b12;border:1px solid #e8c873;border-radius:12px;padding:12px 14px;font:14px/1.6 sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.15)";
var a=/Android/.test(ua);
d.innerHTML="<b>この端末のブラウザが古いため、表示が崩れることがあります。</b>"+(v?"（Chrome "+v+"）":"")+"<br>"+(a?"Play ストアで「Google Chrome」と「Android System WebView」を更新してください。更新後、STAFF PORTAL を開き直すと直ります。":"ブラウザ（Chrome・Safari・Edge）を最新にしてください。")+" <button type='button' style='margin-left:8px;border:1px solid #c9a94b;background:#fff;border-radius:8px;padding:2px 10px;font:inherit'>閉じる</button>";
d.querySelector("button").onclick=function(){try{localStorage.setItem(k,String(Date.now()+7*864e5))}catch(e){}d.remove()};
document.body.appendChild(d)}
function later(){setTimeout(show,1500)}if(document.readyState==="complete")later();else window.addEventListener("load",later);
}catch(e){}})();`;
