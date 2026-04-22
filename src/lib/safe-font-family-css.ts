/** Allow only characters safe inside a CSS `font-family` inline style value. */
export function safeFontFamilyCss(stack: string): string | undefined {
  const t = stack.trim().slice(0, 200);
  if (!t) return undefined;
  if (!/^[\w\s,.:'"()/-]+$/u.test(t)) return undefined;
  return t;
}
