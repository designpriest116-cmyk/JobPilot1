export function items(result) {
  if (!result) return [];
  if (Array.isArray(result)) return result;
  return result.items || [];
}

export async function firstRecord(entity, query = {}, options = {}) {
  const result = await entity.filter(query, { limit: 1, ...options });
  return items(result)[0] || null;
}

export async function countOf(entity, query = {}) {
  try {
    return await entity.count(query);
  } catch {
    const result = await entity.filter(query);
    return items(result).length;
  }
}