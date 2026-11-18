// "1 record", "1,204 records", or plural(2, "category", "categories")
export function plural(count: number, one: string, many = `${one}s`) {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}
