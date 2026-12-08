// Without JavaScript all research figures remain readable in order.
const index = document.querySelector('.research-index');
if (index) {
    const choices = index.querySelector('.index-choices');
    const buttons = [...choices.querySelectorAll('button')];
    const panels = buttons.map(button => document.getElementById(button.getAttribute('aria-controls')));
    const announcement = index.querySelector('.index-announcement');

    const select = (active, announce = true) => {
        buttons.forEach((button, i) => {
            button.setAttribute('aria-pressed', String(i === active));
            panels[i].hidden = i !== active;
        });
        if (announce) announcement.textContent = panels[active].querySelector('h4').textContent;
    };

    if (buttons.length > 0 && panels.every(panel => panel)) {
        buttons.forEach((button, i) => button.addEventListener('click', () => {
            if (button.getAttribute('aria-pressed') !== 'true') select(i);
        }));
        select(0, false);
        index.classList.add('index-interactive');
        choices.hidden = false;
    }
}
