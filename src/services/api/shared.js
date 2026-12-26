import { AppError } from '@/api/errorHandler';

export const unwrap = (r) => r.data.data;
export const idOf = (x) => x?.id || x?._id || null;

export const badShape = (what) =>
  new AppError(`Unrecognised ${what} response from the backend. Run scripts/capture-api-shapes.mjs to confirm its format.`, { code: 'BAD_SHAPE' });

export const rowsOf = (data, what) => {
  const rows = Array.isArray(data) ? data : data?.items || data?.[what];
  if (!Array.isArray(rows)) throw badShape(what);
  return rows.map((row) => {
    if (!idOf(row)) throw badShape(what);
    return { ...row, id: idOf(row) };
  });
};

/** For routes that document `page` and `limit`: reads every page so search and sorting cover all rows */
export async function allPages(client, url, what) {
  const all = new Map();
  for (let page = 1; page <= 100; page += 1) {
    const rows = rowsOf(await client.get(url, { params: { page, limit: 20 } }).then(unwrap), what);
    const before = all.size;
    rows.forEach((row) => all.set(row.id, row));
    if (rows.length < 20 || all.size === before) break;
  }
  return [...all.values()];
}

/** Only the fields the user actually changed, so a misread field is never written back */
export const changed = (next, previous) =>
  Object.fromEntries(Object.entries(next).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(previous[k])));
