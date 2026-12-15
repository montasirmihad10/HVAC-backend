/** Page/limit parsing shared by every paginated list (`?page=1&limit=10`). */
export interface PageParams {
  page: number;
  limit: number;
  skip: number;
}

export const getPageParams = (query: Record<string, unknown>, defaultLimit = 10): PageParams => {
  const page = Math.max(1, Number.parseInt(String(query.page ?? '1'), 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(String(query.limit ?? defaultLimit), 10) || defaultLimit),
  );
  return { page, limit, skip: (page - 1) * limit };
};

/** The `{ items, nextPage, total }` envelope the mobile app's infinite lists expect. */
export const pageResult = <T>(items: T[], total: number, { page, limit }: PageParams) => ({
  items,
  nextPage: page * limit < total ? page + 1 : null,
  total,
});
