// assets/js/gp-single-gif.js
// Collapses the homepage wall of GIFs down to 1 random GIF (max 300px wide), keeping the rest of the page crisp.
(function () {
  var pickedSrc = "";

  function collapseGifWall() {
    var bar = document.getElementById("y2k-gif-bar");
    if (!bar) return;
    var gifs = Array.prototype.slice.call(bar.querySelectorAll("img.y2k-sticker-gif, img[src$='.gif']"));
    if (!gifs.length) return;

    if (!pickedSrc) {
      var chosen = gifs[(Math.random() * gifs.length) | 0];
      pickedSrc = chosen.getAttribute("src") || chosen.src;
    }

    var slot = document.getElementById("gp-single-gif-slot");
    if (!slot) {
      slot = document.createElement("div");
      slot.id = "gp-single-gif-slot";
      bar.parentNode.insertBefore(slot, bar);
    }

    gifs.forEach(function (img) {
      var s = img.getAttribute("src") || img.src;
      if (s === pickedSrc && !slot.querySelector("img")) {
        img.classList.add("is-picked-one");
        img.style.maxWidth = "300px";
        img.style.width = "auto";
        img.style.height = "auto";
        img.style.transform = "none";
        slot.appendChild(img);
      } else if (img.parentNode !== slot) {
        img.classList.remove("is-picked-one");
        img.style.display = "none";
      }
    });
  }

  function start() {
    collapseGifWall();
    var bar = document.getElementById("y2k-gif-bar");
    if (bar && window.MutationObserver) {
      var obs = new MutationObserver(function () { collapseGifWall(); });
      obs.observe(bar, { childList: true, subtree: true });
      setTimeout(function () { obs.disconnect(); }, 6000);
    }
    setTimeout(collapseGifWall, 300);
    setTimeout(collapseGifWall, 1000);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
