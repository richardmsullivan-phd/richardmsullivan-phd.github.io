// Keep Research itself a link; the adjacent disclosure also works on touch.
document.querySelectorAll(".research-dropdown").forEach((group) => {
  const toggle = group.querySelector(".research-toggle");
  const menu = group.querySelector(".research-menu");
  const setOpen = (open) => {
    menu.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  };

  group.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse") setOpen(true);
  });
  group.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse" &&
        !(menu.contains(document.activeElement) && document.activeElement.matches(":focus-visible"))) {
      setOpen(false);
    }
  });
  toggle.addEventListener("click", () => setOpen(menu.hidden));
  group.addEventListener("focusout", (event) => {
    if (!group.contains(event.relatedTarget)) setOpen(false);
  });
  document.addEventListener("pointerdown", (event) => {
    if (!group.contains(event.target)) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !menu.hidden) {
      const focusInMenu = menu.contains(document.activeElement);
      setOpen(false);
      if (focusInMenu) toggle.focus();
    }
  });
});
