function main() {
  const surface = document.querySelector('#surface');
  if (!surface) return;
  surface.textContent = document.title;
}

main();
