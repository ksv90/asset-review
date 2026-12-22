/**
 * Resolves page names against the atlas folder. Keeps absolute paths and leading parent
 * references detectable by the caller.
 *
 * Вычисляет путь от папки атласа. Сохраняет признаки абсолютного пути и выхода за пределы
 * поставки для проверки вызывающей функцией.
 */
export const resolvePage = (file: string, name: string) => {
  if (name.startsWith('/')) return name;
  const parts = file.split('/').slice(0, -1);
  for (const part of name.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (parts.length && parts.at(-1) !== '..') parts.pop();
      else parts.push('..');
    } else parts.push(part);
  }
  return parts.join('/');
};
