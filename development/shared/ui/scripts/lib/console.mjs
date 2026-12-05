export function said(text, code) {
  console.log(text);
  return code;
}

export function failed(text, code) {
  console.error(text);
  return code;
}
