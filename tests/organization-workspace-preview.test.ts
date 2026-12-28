// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const html = readFileSync('public/organization-workspace.html', 'utf8');
const script = readFileSync('public/organization-workspace.js', 'utf8');

const LIVE_PAYLOAD = {
  org: { id: 'org-1', name: 'Northside Health', created_at: '2026-12-01T00:00:00Z' },
  viewer: { id: 'u-admin', email: 'dana@northside.org', full_name: 'Dana W.', role: 'admin' },
  permissions: {
    canCreateAssignments: true,
    canEditRules: true,
    canManageTeam: true,
    canViewAudit: true,
  },
  assignments: [
    {
      id: 'a-1',
      ref: 'VR-1001',
      org_id: 'org-1',
      roster_id: 'r-1',
      start_at: new Date().toISOString(),
      duration_minutes: 45,
      language_pair: 'Arabic ↔ English',
      modality: 'video_remote',
      category: 'Cardiology <script>x</script>',
      status: 'preparation_required',
      briefing: '',
      updated_at: '2026-12-28T08:00:00.000Z',
    },
    {
      id: 'a-2',
      ref: 'VR-1002',
      org_id: 'org-1',
      roster_id: 'r-2',
      start_at: new Date(Date.now() + 86400000).toISOString(),
      duration_minutes: 60,
      language_pair: 'Bengali ↔ English',
      modality: 'over_the_phone',
      category: 'Intake',
      status: 'ready',
      briefing: 'Review terminology.',
      updated_at: '2026-12-28T09:00:00.000Z',
    },
  ],
  roster: [
    {
      id: 'r-1',
      org_id: 'org-1',
      display_name: 'Amira K.',
      initials: 'AK',
      email: 'amira@northside.org',
      language_pairs: ['Arabic', 'English'],
      availability_status: 'available',
      credentials_status: 'verified',
      status: 'active',
    },
    {
      id: 'r-2',
      org_id: 'org-1',
      display_name: 'Samira R.',
      initials: 'SR',
      email: 'samira@northside.org',
      language_pairs: ['Bengali', 'English'],
      availability_status: 'on_assignment',
      credentials_status: 'pending',
      status: 'invited',
    },
  ],
  availability: [
    { id: 's-1', org_id: 'org-1', roster_id: 'r-1', day_of_week: 1, status: 'available', window_label: '09–13' },
    { id: 's-2', org_id: 'org-1', roster_id: 'r-2', day_of_week: 5, status: 'gap', window_label: '' },
  ],
  rules: {
    version: 3,
    ai_note_taker: false,
    recording_allowed: false,
    require_briefing_ack: true,
    identifier_check: true,
    verified_only: true,
  },
  team: [
    { id: 'm-1', user_id: 'u-admin', display_name: 'Dana W.', initials: 'DW', email: 'dana@northside.org', role: 'admin', status: 'active' },
    { id: 'm-2', user_id: 'u-coord', display_name: 'Omar H.', initials: 'OH', email: 'omar@northside.org', role: 'coordinator', status: 'active' },
  ],
  invitations: [
    { id: 'inv-1', email: 'lea@northside.org', role: 'coordinator', status: 'pending', expires_at: '2027-01-05T00:00:00Z' },
  ],
  audit: [
    { id: 42, actor_id: 'u-admin', org_id: 'org-1', area: 'governance', type: 'rules_updated', object_ref: 'org-1', result: 'ok', policy_version: 3, metadata: {}, created_at: '2026-12-28T08:12:00Z' },
  ],
  coverage: [{ language: 'Arabic', needed: 1, available: 1 }, { language: 'Bengali', needed: 1, available: 0 }],
  attention: [{ kind: 'missing_briefing', assignmentId: 'a-1', title: 'Arabic ↔ English briefing needed', detail: 'Amira K. cannot confirm until you send one.' }],
};

let dom: JSDOM;
let parentDom: JSDOM | undefined;
function openWorkspace(hash = '', fetchImpl?: (url: string, init?: RequestInit) => Promise<unknown>) {
  parentDom = new JSDOM('<!doctype html><html><body><iframe id="f"></iframe></body></html>', {
    url: 'https://voxrelay.test/app',
    runScripts: 'outside-only',
  });
  const frame = parentDom.window.document.getElementById('f') as HTMLIFrameElement;
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(html);
  doc.close();
  const win = frame.contentWindow!;
  win.location.hash = hash;
  win.scrollTo = vi.fn();
  win.matchMedia = vi.fn().mockReturnValue({ matches: true });
  win.fetch = vi.fn(
    fetchImpl ||
      (async () => ({
        ok: true,
        status: 200,
        json: async () => LIVE_PAYLOAD,
      }))
  ) as unknown as typeof fetch;
  win.eval(script);
  dom = { window: win } as unknown as JSDOM;
  return doc;
}

async function flush() {
  await new Promise((r) => setTimeout(r, 15));
}

afterEach(() => {
  parentDom?.window.close();
  parentDom = undefined;
});

describe('organization workspace (live /api/org wiring)', () => {
  it('renders live tenant data across all views and escapes untrusted strings', async () => {
    const page = openWorkspace();
    await flush();

    expect(page.querySelector('h1')?.textContent).toContain('Good morning, Northside Health.');
    expect(page.body.innerHTML).not.toContain('Riverside Community Clinic');
    expect(page.querySelectorAll('script[src="/organization-workspace.js"]')).toHaveLength(1);
    expect(page.querySelectorAll('.gd .cd')).toHaveLength(4);
    expect(page.querySelectorAll('.cv')).toHaveLength(2);
    expect(page.querySelectorAll('.nv')).toHaveLength(7);
    expect(page.body.textContent).toContain('Cardiology <script>x</script>');
    expect(page.querySelector('#pg script')).toBeNull();

    dom.window.location.hash = '#activity';
    dom.window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
    expect(page.body.textContent).toContain('updated governance rules to v3');

    dom.window.location.hash = '#interpreters';
    dom.window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
    expect(page.querySelectorAll('.gr3 .ic2')).toHaveLength(2);

    dom.window.location.hash = '#availability';
    dom.window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
    expect(page.body.textContent).toContain('Samira R. (Friday)');

    dom.window.location.hash = '#team';
    dom.window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
    expect(page.body.textContent).toContain('lea@northside.org');
  });

  it('shows an honest unavailable state without fake preview data when /api/org fails', async () => {
    const page = openWorkspace('#overview', async () => ({
      ok: false,
      status: 404,
      json: async () => ({ error: 'No active organization membership is linked to this account.' }),
    }));
    await flush();

    expect(page.querySelector('h1')?.textContent).toContain('Workspace unavailable');
    expect(page.body.textContent).toContain('No active organization membership');
    expect(page.body.textContent).not.toContain('Riverside');
    expect(page.body.textContent).not.toContain('Amira K.');
  });

  it('filters assignments, warns on identifiers, persists rule toggles, and opens command palette', async () => {
    const calls: Array<{ url: string; method: string; body: string }> = [];
    let currentRules = { ...LIVE_PAYLOAD.rules };
    const page = openWorkspace('#assignments', async (url, init) => {
      calls.push({ url, method: init?.method || 'GET', body: String(init?.body || '') });
      if (url.includes('resource=rules')) {
        currentRules = { ...currentRules, version: 4, ai_note_taker: true };
        return {
          ok: true,
          status: 200,
          json: async () => ({ data: currentRules }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ ...LIVE_PAYLOAD, rules: currentRules }) };
    });
    await flush();

    (page.querySelector('[data-f="bd"]') as HTMLElement).click();
    expect([...page.querySelectorAll<HTMLElement>('#al > div')].filter((row) => !row.hidden)).toHaveLength(1);

    (page.querySelector('#ta [data-d="as"]') as HTMLElement).click();
    expect(page.querySelector('.dr h2')?.textContent).toBe('New assignment');
    const briefing = page.querySelector<HTMLTextAreaElement>('#db')!;
    briefing.value = 'Patient John Smith, DOB 12/04/1980, MRN 1234567';
    briefing.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    expect(page.querySelector('#dw')?.textContent).toMatch(/may contain an identifier/i);

    dom.window.location.hash = '#rules';
    dom.window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
    const ai = page.querySelector<HTMLInputElement>('[data-k="ai_note_taker"]')!;
    ai.click();
    await flush();
    expect(calls.some((c) => c.url === '/api/org?resource=rules' && c.method === 'PATCH' && JSON.parse(c.body).ai_note_taker === true)).toBe(true);
    expect(page.querySelector('#pvt')?.textContent).toContain('AI note taker: allowed');

    (page.querySelector('#kb') as HTMLElement).click();
    expect(page.querySelector('#pal')?.classList.contains('on')).toBe(true);
    expect(page.querySelectorAll('#pl a[data-p]').length).toBeGreaterThan(5);
  });

  it('keeps the iframe sign-out and loading postMessage bridge intact', () => {
    expect(script).toContain("type:'voxrelay-signout'");
    expect(script).toContain("type:'voxrelay-ready'");
    expect(script).toContain("ev.data.type==='voxrelay-user'");
    expect(script).toContain("type:'voxrelay-loading-navigation'");
    expect(script).not.toContain('Riverside Community Clinic');
  });

  it('halts execution without calling /api/org when opened outside an iframe', async () => {
    const fetchSpy = vi.fn();
    const standalone = new JSDOM(html, { url: 'https://voxrelay.test/organization-workspace.html', runScripts: 'outside-only' });
    standalone.window.fetch = fetchSpy as unknown as typeof fetch;
    standalone.window.eval(script);
    await flush();
    expect(fetchSpy).not.toHaveBeenCalled();
    standalone.window.close();
  });

  it('handles prototype hashes safely and flags SSN/phone PHI patterns', async () => {
    const page = openWorkspace('#constructor');
    await flush();
    expect(page.querySelector('h1')?.textContent).toContain('Good morning, Northside Health.');

    (page.querySelector('#ta [data-d="as"]') as HTMLElement).click();
    const briefing = page.querySelector<HTMLTextAreaElement>('#db')!;
    briefing.value = 'SSN 123-45-6789';
    briefing.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    expect(page.querySelector('#dw')?.className).toContain('bad');
    briefing.value = 'Call (555) 123-4567';
    briefing.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    expect(page.querySelector('#dw')?.className).toContain('bad');
  });
});
