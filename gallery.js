/* Research gallery: manual navigation.
   Edit the figure elements in index.html to change the slides. */

document.querySelectorAll(".research-gallery").forEach((gallery) => {
    const slides = Array.from(gallery.querySelectorAll(".gallery-slide"));
    const strip = gallery.querySelector(".gallery-thumbnails");
    const controls = gallery.querySelector(".gallery-controls");
    const counter = gallery.querySelector(".gallery-counter");

    if (!slides.length || !strip || !controls || !counter) return;

    let current = 0;

    const buttons = slides.map((slide, index) => {
        const original = slide.querySelector("img");
        const button = document.createElement("button");
        const thumbnail = document.createElement("img");

        button.type = "button";
        button.className = "gallery-thumbnail";
        button.setAttribute("aria-label", "Show image " + (index + 1) + ": " + original.alt);

        thumbnail.src = original.getAttribute("src");
        thumbnail.alt = "";
        thumbnail.loading = "lazy";
        thumbnail.decoding = "async";

        button.appendChild(thumbnail);
        button.addEventListener("click", () => show(index));
        strip.appendChild(button);

        return button;
    });

    function show(index) {
        current = (index + slides.length) % slides.length;

        slides.forEach((slide, i) => {
            slide.hidden = i !== current;
            buttons[i].setAttribute("aria-current", String(i === current));
        });

        const active = buttons[current].getBoundingClientRect();
        const bounds = strip.getBoundingClientRect();
        if (active.left < bounds.left) {
            strip.scrollLeft += active.left - bounds.left;
        } else if (active.right > bounds.right) {
            strip.scrollLeft += active.right - bounds.right;
        }

        counter.textContent = (current + 1) + " / " + slides.length;
    }

    gallery.querySelector(".gallery-prev").addEventListener("click", () => show(current - 1));
    gallery.querySelector(".gallery-next").addEventListener("click", () => show(current + 1));

    gallery.addEventListener("keydown", (event) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            show(current + (event.key === "ArrowLeft" ? -1 : 1));
        }
    });

    controls.hidden = false;
    show(0);
});
