/**
 * Reads ?page, ?limit, ?sort and ?order from a query object.
 * sortMap is a whitelist: only keys listed in it reach the SQL, so user input can't inject SQL.
 */
export const parsePagination = (query, sortMap, defaultSort, defaultOrder = 'desc') => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  const column = sortMap[query.sort] || sortMap[defaultSort];
  const direction = (query.order || defaultOrder).toLowerCase() === 'asc' ? 'ASC' : 'DESC';
  return {
    page,
    limit,
    offset: (page - 1) * limit,
    orderBy: `${column} ${direction}, id ${direction}`,
  };
};

export const pageMeta = ({ page, limit }, total) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
});
