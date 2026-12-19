// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockSignUp = vi.fn();
const mockResend = vi.fn();
const mockSignInWithPassword = vi.fn();

vi.mock('../src/lib/supabaseClient', () => ({
  isSupabaseConfigured: true,
  setRememberMePreference: vi.fn(),
  getRememberMePreference: () => false,
  REMEMBER_ME_KEY: 'voxrelay_remember_me',
  supabase: {
    auth: {
      signUp: (...args: unknown[]) => mockSignUp(...args),
      resend: (...args: unknown[]) => mockResend(...args),
      signInWithPassword: (...args: unknown[]) => mockSignInWithPassword(...args),
      getSession: async () => ({ data: { session: null }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      signOut: async () => ({ error: null }),
    },
  },
}));

import { AuthProvider } from '../src/context/AuthContext';
import { LocaleProvider } from '../src/context/LocaleContext';
import { ThemeProvider } from '../src/context/ThemeContext';
import { LoginPage } from '../src/pages/Auth';

function renderLogin(initialPath = '/login?mode=signup') {
  return render(
    <ThemeProvider>
      <LocaleProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialPath]}>
            <LoginPage />
          </MemoryRouter>
        </AuthProvider>
      </LocaleProvider>
    </ThemeProvider>
  );
}

describe('Auth.tsx & welcome-login.html fail-closed signup/resend contract', () => {
  beforeEach(() => {
    mockSignUp.mockReset();
    mockResend.mockReset();
    mockSignInWithPassword.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('mounts /welcome-login.html preserving query params and never invokes client supabase.auth.signUp or resend', async () => {
    const view = renderLogin('/login?mode=signup&returnTo=%2Fapp');
    const frame = view.container.querySelector('iframe');
    expect(frame).toBeInTheDocument();
    expect(frame).toHaveAttribute('src', '/welcome-login.html?mode=signup&returnTo=%2Fapp');
    expect(mockSignUp).not.toHaveBeenCalled();
    expect(mockResend).not.toHaveBeenCalled();
  });

  it('rejects untrusted cross-origin postMessage events on the login bridge', async () => {
    const view = renderLogin('/login');
    const frame = view.container.querySelector('iframe');
    expect(frame?.contentWindow).toBeTruthy();

    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://evil.example',
        source: frame!.contentWindow!,
        data: {
          type: 'voxrelay-auth-signin-request',
          requestId: 'req-cross-origin',
          email: 'interp@clinic.org',
          password: 'ValidStrongPassword123!',
        },
      })
    );

    await waitFor(() => {
      expect(mockSignInWithPassword).not.toHaveBeenCalled();
      expect(mockSignUp).not.toHaveBeenCalled();
    });
  });

  it('welcome-login.html loads external /welcome-login.js which routes signup strictly through /api/auth and fails closed', () => {
    const html = fs.readFileSync(path.resolve('public/welcome-login.html'), 'utf8');
    const js = fs.readFileSync(path.resolve('public/welcome-login.js'), 'utf8');
    expect(html).toContain('<script src="/welcome-login.js" defer></script>');
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)/i);
    expect(js).toContain("fetch('/api/auth'");
    expect(js).toContain("action:'signup'");
    expect(js).toMatch(/if\(!r\.ok\)\{showMsg\('error'/);
    expect(js).not.toContain('supabase.auth.signUp');
    expect(js).not.toContain('supabase.auth.resend');
  });
});
