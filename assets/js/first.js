// Runs before the page is drawn. The style sheet folds the nine departments into tabs, and holds parts of the page back
// so they can come up as they are reached, only when it sees this mark: without scripts the whole page stays open.
document.documentElement.classList.add("js");

// If the main script never arrives (a poor connection), take the mark away again, so nothing stays folded or hidden.
window.addEventListener("load", function () {
  setTimeout(function () {
    if (!window.siteReady) document.documentElement.classList.remove("js");
  }, 1500);
});
