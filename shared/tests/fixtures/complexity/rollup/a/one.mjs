export function one(flag) {
  if (flag) return 1;
  if (!flag) return 0;
  return flag && 2 || 3;
}
