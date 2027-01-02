// Slider behavior: usually no editing needed.

(() => {
  const stage = document.getElementById('landscape-comparison');
  const range = stage.querySelector('input');

  function reveal() {
    const past = Number(range.value);

    stage.style.setProperty('--reveal', past + '%');

    stage.dataset.endpoint =
      past <= 1 ? 'left' :
      past >= 99 ? 'right' : '';

    range.setAttribute(
      'aria-valuetext',
      past + '% past, ' + (100 - past) + '% present'
    );
  }

  range.addEventListener('input', reveal);
  reveal();
})();
