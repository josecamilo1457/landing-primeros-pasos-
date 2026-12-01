(() => {
  const player = document.getElementById('entrevista-video');
  const button = document.querySelector('.video-play');
  if (!player || !button || !player.dataset.src) return;
  button.addEventListener('click', () => {
    if (!player.getAttribute('src')) player.src = player.dataset.src;
    player.controls = true;
    button.hidden = true;
    // Sólo se inicia tras el clic del visitante; los controles permiten reintentar.
    const attempt = player.play();
    if (attempt && typeof attempt.catch === 'function') attempt.catch(() => {});
  });
})();
