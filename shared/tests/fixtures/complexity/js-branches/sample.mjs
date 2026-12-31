export function sample(flag, left, right) {
  const text = "if while for && || ?? ?";
  // if for while && ||
  if (flag) return left && right;
  else if (left || right) return left ?? right;
  for (const item of left) {
    while (item) {
      const value = item ? right : left;
      try {
        return value;
      } catch {
        return null;
      }
    }
  }
  switch (flag) {
    case 1:
      return left;
    case 2:
      return right;
    default:
      return null;
  }
}
