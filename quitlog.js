// quitlog.js — 게임 이탈 기록기 (브라우저 게임용, 의존성 없음, 네트워크 전송 없음)
//
// 쓰는 법:
//   <script src="quitlog.js"></script>
//   QuitLog.start();                    // 게임을 켰을 때 한 번 (다시 하기는 start 말고 event로)
//   QuitLog.event("가시 함정 첫 등장");   // 플레이어가 겪는 순간마다 (구간 진입, 죽음, 다시 하기, 보스 등)
//   QuitLog.clear();                    // 끝까지 깼을 때
//
// 탭을 닫으면 "quit"이 남는다. 다른 앱으로 잠깐 넘어가면 "quit"이 남지만,
// 돌아와서 계속하면 "resume"이 붙어 이어서 기록된다(분석기는 마지막 줄로 판단).
// 모인 기록은 QuitLog.download() 로 sessions.csv 파일로 받는다.
// 기록은 이 브라우저(localStorage)에만 남는다. 어디로도 보내지 않는다.
(function () {
  "use strict";
  var KEY = "quitlog_rows";
  var MAX_ROWS = 20000; // 저장 공간이 넘치지 않게 오래된 줄부터 버림
  var sid = null, t0 = 0, state = "idle"; // idle | playing | away | done

  function now() { return Math.round((performance.now() - t0) / 100) / 10; } // 0.1초 단위
  function rows() {
    try { var r = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(r) ? r : []; }
    catch (e) { return []; }
  }
  function save(r) {
    if (r.length > MAX_ROWS) r = r.slice(r.length - MAX_ROWS);
    try { localStorage.setItem(KEY, JSON.stringify(r)); } catch (e) { /* 저장 공간 부족·비공개 모드: 게임은 그대로 진행 */ }
  }
  function clean(name) { return String(name).replace(/[\r\n,"]/g, " ").trim().slice(0, 80) || "event"; }
  function push(ev) { var r = rows(); r.push([sid, now(), ev]); save(r); }

  var QuitLog = {
    start: function () {
      if (state === "playing" || state === "away") { // 이미 켜져 있으면 새 판이 아니라 다시 하기
        if (state === "away") { push("resume"); state = "playing"; }
        push("restart"); return;
      }
      sid = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      t0 = performance.now(); state = "playing"; push("start");
    },
    event: function (name) {
      if (state === "idle" || state === "done") return;
      if (state === "away") { push("resume"); state = "playing"; }
      push(clean(name));
    },
    clear: function () {
      if (state !== "playing" && state !== "away") return;
      if (state === "away") push("resume");
      push("clear"); state = "done";
      if (typeof QuitLog.onEnd === "function") QuitLog.onEnd(sid, "clear");
    },
    quit: function () { // 탭을 닫을 때 자동 호출. 직접 불러도 됨(메뉴의 "나가기" 등)
      if (state !== "playing" && state !== "away") return;
      if (state === "playing") push("quit");
      state = "done";
      if (typeof QuitLog.onEnd === "function") QuitLog.onEnd(sid, "quit");
    },
    onEnd: null, // 선택: 판이 끝날 때 불릴 함수 (sid, "clear"|"quit"). 서버로 보내려면 여기에 직접 넣는다.
    csv: function () {
      return "session,sec,event\n" + rows().map(function (r) { return r.join(","); }).join("\n") + "\n";
    },
    download: function () {
      var url = URL.createObjectURL(new Blob(["\ufeff" + QuitLog.csv()], { type: "text/csv;charset=utf-8" }));
      var a = document.createElement("a"); a.href = url; a.download = "sessions.csv";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    },
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} },
  };

  addEventListener("pagehide", function () { QuitLog.quit(); });
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden" && state === "playing") { push("quit"); state = "away"; }
    else if (document.visibilityState === "visible" && state === "away") { push("resume"); state = "playing"; }
  });
  window.QuitLog = QuitLog;
})();
