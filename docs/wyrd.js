// Wyrd works with no script at all. This file only helps it keep working
// offline: it starts the service worker and runs the "save every thread"
// button on the home page. What it says comes from the page, in the page's
// language: the status line's data-saving, data-saved and data-failed.
(function () {
  "use strict";
  if (!("serviceWorker" in navigator) || !/^https?:$/.test(location.protocol)) return;

  var root = document.documentElement.getAttribute("data-root") || "";
  var button = document.querySelector("[data-save]");
  var status = document.querySelector("[data-save-status]");

  function say(key) {
    return (status && status.getAttribute("data-" + key)) || "";
  }

  function show(saved, failed) {
    if (!button || !status) return;
    if (saved) {
      button.hidden = true;
      status.textContent = say("saved");
    } else {
      button.hidden = false;
      button.disabled = false;
      status.textContent = failed ? say("failed") : "";
    }
  }

  navigator.serviceWorker.addEventListener("message", function (event) {
    var d = event.data || {};
    if (d.type === "state") show(Boolean(d.saved), Boolean(d.failed));
  });
  if (navigator.serviceWorker.startMessages) navigator.serviceWorker.startMessages();

  navigator.serviceWorker
    .register(root + "sw.js")
    .then(function () {
      return navigator.serviceWorker.ready;
    })
    .then(function (reg) {
      // Tops up a saved copy with any threads added since, and says whether one exists.
      if (reg.active) reg.active.postMessage({ type: "top-up" });
    })
    .catch(function () {});

  if (button) {
    button.hidden = false;
    button.addEventListener("click", function () {
      button.disabled = true;
      status.textContent = say("saving");
      navigator.serviceWorker.ready.then(function (reg) {
        if (reg.active) reg.active.postMessage({ type: "save-all" });
      });
    });
  }
})();
