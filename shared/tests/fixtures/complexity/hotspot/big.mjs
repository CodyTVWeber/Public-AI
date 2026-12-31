export function big(a, b, c, d) {
  if (a) return 1;
  else if (b) return 2;
  for (const x of c) {
    while (x) {
      if (x && d || a ?? b) return x ? a : b;
      try {
        return d;
      } catch {
        return null;
      }
    }
  }
  switch (a) {
    case 1:
      return a;
    case 2:
      return b;
    case 3:
      return c;
    default:
      return d;
  }
}
