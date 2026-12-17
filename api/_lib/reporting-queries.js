import { HttpError } from './authz.js';

// Never silently turn a PostgREST row limit into a partial metric. Counts and
// stable primary-key ordering detect many, but not all, concurrent changes;
// snapshot-consistent reporting still requires a server-side aggregation.
const PAGE_SIZE = 200;
const MAX_ROWS = 10000;
const FILTER_BATCH = 100;

export async function fetchReportingRows(buildQuery) {
  const rows = [];
  let expected = null;
  for (;;) {
    const { data, error, count } = await buildQuery().order('id', { ascending: true })
      .range(rows.length, rows.length + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    if (!Array.isArray(data) || !Number.isSafeInteger(count) || count < 0 || count > MAX_ROWS) {
      throw new HttpError(503, 'Reporting data is unavailable or too large to calculate safely.');
    }
    if (expected === null) expected = count;
    if (expected !== count || rows.length + data.length > expected) {
      throw new HttpError(503, 'Reporting data changed during calculation. Please retry.');
    }
    rows.push(...data);
    if (rows.length === expected) return rows;
    if (data.length === 0) throw new HttpError(503, 'Reporting data is incomplete. Please retry.');
  }
}

export async function fetchReportingBatches(ids, buildQuery) {
  const rows = [];
  for (let start = 0; start < ids.length; start += FILTER_BATCH) {
    const batch = await fetchReportingRows(() => buildQuery(ids.slice(start, start + FILTER_BATCH)));
    rows.push(...batch);
    if (rows.length > MAX_ROWS) throw new HttpError(503, 'Reporting data is too large to calculate safely.');
  }
  return rows;
}
