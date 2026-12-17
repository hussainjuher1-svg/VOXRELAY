import { describe, it, expect } from 'vitest';
import { fetchReportingRows, fetchReportingBatches } from '../api/_lib/reporting-queries.js';

function queryFor(rows, { serverCap = 200, counts = null, failPage = -1 } = {}) {
  let calls = 0;
  return () => ({
    order() { return this; },
    async range(from, to) {
      const call = calls++;
      if (call === failPage) return { data: null, error: { message: 'database offline' }, count: null };
      return { data: rows.slice(from, Math.min(to + 1, from + serverCap)), error: null, count: counts?.[call] ?? rows.length };
    },
  });
}

describe('bounded reporting reads', () => {
  it('collects every row across pages even with a lower server page cap', async () => {
    const rows = Array.from({ length: 1205 }, (_, id) => ({ id }));
    expect(await fetchReportingRows(queryFor(rows, { serverCap: 73 }))).toEqual(rows);
  });
  it('fails closed on an error, changing count, missing rows, or excessive dataset', async () => {
    const rows = Array.from({ length: 300 }, (_, id) => ({ id }));
    await expect(fetchReportingRows(queryFor(rows, { failPage: 1 }))).rejects.toThrow('database offline');
    await expect(fetchReportingRows(queryFor(rows, { counts: [300, 301] }))).rejects.toThrow('changed');
    await expect(fetchReportingRows(queryFor([], { counts: [3] }))).rejects.toThrow('incomplete');
    await expect(fetchReportingRows(queryFor([], { counts: [10001] }))).rejects.toThrow('too large');
  });
  it('batches long filters without losing results', async () => {
    const ids = Array.from({ length: 205 }, (_, id) => id);
    const seen = [];
    const rows = await fetchReportingBatches(ids, (batch) => {
      seen.push(batch.length);
      return queryFor(batch.map((id) => ({ id })))();
    });
    expect(seen).toEqual([100, 100, 5]);
    expect(rows.map((r) => r.id)).toEqual(ids);
  });
});
