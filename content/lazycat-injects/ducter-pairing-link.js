(() => {
  if (/DucterApp\//.test(navigator.userAgent)) return;

  function addLink() {
    const form = document.querySelector(".pairing form");
    if (!form || form.parentElement.querySelector("[data-lazycat-pairing]")) return;

    const paragraph = document.createElement("p");
    paragraph.className = "small";
    paragraph.dataset.lazycatPairing = "";
    const link = document.createElement("a");
    link.href = "/__lazycat_setup";
    link.textContent = "使用懒猫管理员账号连接";
    paragraph.append(link);
    form.after(paragraph);
  }

  function watchPairing() {
    new MutationObserver(addLink).observe(document.body, { childList: true, subtree: true });
    addLink();
  }

  if (document.body) watchPairing();
  else document.addEventListener("DOMContentLoaded", watchPairing, { once: true });
})();
