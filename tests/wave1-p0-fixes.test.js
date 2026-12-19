import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { isInterpreterRole, resolveWorkspaceRole } from '../src/lib/workspaceRole.ts';
import { contactRequestSchema } from '../api/_lib/validate.js';

describe('Wave 1 P0 & P1 Security, Privacy, and Auth Fixes', () => {
  it('P0 #1: public HTML pages contain zero inline <script> blocks or inline onclick handlers', () => {
    const pages = [
      ['public/welcome-login.html', '/welcome-login.js'],
      ['public/interpreter-workspace.html', '/interpreter-workspace.js'],
      ['public/organization-workspace.html', '/organization-workspace.js'],
    ];
    for (const [file, scriptSrc] of pages) {
      const html = fs.readFileSync(path.resolve(file), 'utf8');
      expect(html).toContain(`<script src="${scriptSrc}" defer></script>`);
      expect(html).not.toMatch(/<script(?![^>]*\bsrc=)/i);
      expect(html).not.toMatch(/\sonclick\s*=/i);
    }
  });

  it('P0 #1b: workspace HTML scripts enforce iframe embedding guard and strict postMessage origin/source checks', () => {
    for (const file of ['public/interpreter-workspace.js', 'public/organization-workspace.js']) {
      const js = fs.readFileSync(path.resolve(file), 'utf8');
      expect(js).toContain('window.self===window.top');
      expect(js).toContain("window.location.replace('/login')");
      expect(js).toContain('ev.origin!==window.location.origin');
      expect(js).toContain('window.location.origin');
      expect(js).not.toMatch(/postMessage\([^)]*,\s*['"]\*['"]\s*\)/);
    }
  });

  it('P0 #2: interpreter-workspace.js has zero cloud SpeechRecognition and zero vx-notes localStorage persistence', () => {
    const js = fs.readFileSync(path.resolve('public/interpreter-workspace.js'), 'utf8');
    expect(js).not.toMatch(/SpeechRecognition|webkitSpeechRecognition/);
    expect(js).not.toContain('localStorage.setItem("vx-notes"');
    expect(js).not.toContain("localStorage.setItem('vx-notes'");
    expect(js).toContain('localStorage.removeItem("vx-notes")');

    const authCtx = fs.readFileSync(path.resolve('src/context/AuthContext.tsx'), 'utf8');
    expect(authCtx).toContain("localStorage.removeItem('vx-notes')");
  });

  it('P0 #3: welcome-login.js sanitizes returnTo against open redirects and requires explicit org consent checkbox', () => {
    const js = fs.readFileSync(path.resolve('public/welcome-login.js'), 'utf8');
    expect(js).toContain('id="org-consent"');
    expect(js).toContain('function safeReturnTo(');
    expect(js).not.toContain('consent:true');
    expect(js).toContain("consent:checked('org-consent')");
  });

  it('P0 #4: api/auth.js supports forgot_password action in both Supabase and local modes', () => {
    const authSrc = fs.readFileSync(path.resolve('api/auth.js'), 'utf8');
    expect(authSrc).toContain("action: z.literal('forgot_password')");
    expect(authSrc).toContain('async function handleSupabaseForgotPassword');
    expect(authSrc).toContain('resetPasswordForEmail');
  });

  it('P0 #5: resolveWorkspaceRole prioritizes app_metadata.role and ignores Supabase built-in authenticated role', () => {
    const supabaseInterpreter = {
      role: 'authenticated',
      app_metadata: { role: 'interpreter' },
    };
    expect(resolveWorkspaceRole(supabaseInterpreter)).toBe('interpreter');
    expect(isInterpreterRole(resolveWorkspaceRole(supabaseInterpreter))).toBe(true);

    const supabaseOrgAdmin = {
      role: 'authenticated',
      app_metadata: { role: 'org_admin' },
    };
    expect(resolveWorkspaceRole(supabaseOrgAdmin)).toBe('org_admin');
    expect(isInterpreterRole(resolveWorkspaceRole(supabaseOrgAdmin))).toBe(false);

    const localInterpreter = { role: 'interpreter' };
    expect(resolveWorkspaceRole(localInterpreter)).toBe('interpreter');
    expect(isInterpreterRole(resolveWorkspaceRole(localInterpreter))).toBe(true);

    const bareSupabaseUser = { role: 'authenticated', app_metadata: {} };
    expect(resolveWorkspaceRole(bareSupabaseUser)).toBe('interpreter');
    expect(isInterpreterRole(resolveWorkspaceRole(bareSupabaseUser))).toBe(true);
  });

  it('P0 #6: api/auth.js invite-squatting check fails closed with ilike + limit(1) and has SQLite parity', () => {
    const authSrc = fs.readFileSync(path.resolve('api/auth.js'), 'utf8');
    expect(authSrc).toContain(".ilike('email', escapedEmail)");
    expect(authSrc).toContain('.limit(1)');
    expect(authSrc).toContain('if (inviteLookupErr)');
    expect(authSrc).toContain("WHERE lower(work_email) = ? AND status IN ('approved', 'reserved') LIMIT 1");
  });

  it('P0 #7: api/ops.js Supabase gdpr_export uses real schema tables, ctx.email, and fails closed on query error', () => {
    const opsSrc = fs.readFileSync(path.resolve('api/ops.js'), 'utf8');
    expect(opsSrc).not.toContain("from('diagnostics_runs')");
    expect(opsSrc).toContain('email: ctx.email || null');
    expect(opsSrc).toContain("from('profiles')");
    expect(opsSrc).toContain("from('session_docs')");
    expect(opsSrc).toContain("from('followups')");
    expect(opsSrc).toContain("from('billing_settings')");
    expect(opsSrc).toContain('if (firstErr)');
  });

  it('P1 #8 & #9: assistant fails closed without rate-limit backend in prod and APIs avoid SQLite split-brain', () => {
    const asstSrc = fs.readFileSync(path.resolve('api/assistant.js'), 'utf8');
    expect(asstSrc).toContain("process.env.NODE_ENV === 'production'");
    expect(asstSrc).toContain('503');

    for (const file of ['api/admin.js', 'api/terms.js', 'api/support.js']) {
      const src = fs.readFileSync(path.resolve(file), 'utf8');
      expect(src).toContain("(actor?.mode === 'supabase' || getServiceClient()) ? null : getLocalDb()");
    }
  });

  it('P1 #10: contactRequestSchema normalizes email to lowercase', () => {
    const res = contactRequestSchema.safeParse({
      name: 'Alice Example',
      email: '  Alice.Example@Clinic.ORG ',
      role: 'organization',
      organization: 'North Clinic',
      country: 'US',
      languages: 'en-es',
      message: 'We need interpreter workflow onboarding for our clinic.',
      consent: true,
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.email).toBe('alice.example@clinic.org');
    }
  });
});
