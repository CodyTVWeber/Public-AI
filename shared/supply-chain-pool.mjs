export async function mapPool(opts) {
  const items = opts.items;
  if (!items.length) return [];
  const width = Math.min(opts.limit, items.length);
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await opts.mapper(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: width }, () => worker()));
  return results;
}
