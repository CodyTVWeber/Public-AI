function setCopiedLabel(btn) {
  const code = btn.closest('.code-block').querySelector('code').textContent;
  navigator.clipboard.writeText(code).then(() => {
    btn.textContent = 'Copied!';
    setTimeout(() => { btn.textContent = 'Copy'; }, COPIED_LABEL_MS);
  });
}

const COPIED_LABEL_MS = 2000;
