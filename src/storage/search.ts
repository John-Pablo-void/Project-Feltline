// Match common keyboard substitutions in player, table and variant names.
export function searchKey(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .replace(/ł/g, 'l')
    .replace(/[-\s]+/g, ' ')
    .trim();
}
