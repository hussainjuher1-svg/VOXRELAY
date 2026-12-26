// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../src/context/hooks';
import { LocaleProvider } from '../src/context/LocaleContext';

const mocks = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  setRememberMePreference: vi.fn(),
}));

vi.mock('../src/lib/supabaseClient', () => ({
  supabase: { auth: { signInWithPassword: mocks.signInWithPassword } },
  setRememberMePreference: mocks.setRememberMePreference,
}));

import { LoginPage } from '../src/pages/Auth';

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}</output>;
}

function renderLogin(completeSignIn = vi.fn()) {
  const value: AuthContextValue = {
    configured: true,
    session: null,
    user: null,
    loading: false,
    isAuthenticated: false,
    completeSignIn,
    refreshSession: vi.fn(),
    signOut: vi.fn(),
    signOutEverywhereElse: vi.fn(),
  };

  const view = render(
    <LocaleProvider>
      <AuthContext.Provider value={value}>
        <MemoryRouter initialEntries={['/login?returnTo=%2Fapp']}>
          <LoginPage />
          <LocationProbe />
        </MemoryRouter>
      </AuthContext.Provider>
    </LocaleProvider>
  );
  const frame = view.container.querySelector('iframe');
  if (!frame?.contentWindow) throw new Error('Login iframe did not render');
  return { ...view, frame, completeSignIn };
}

function dispatchSignInRequest(
  frame: HTMLIFrameElement,
  origin = window.location.origin,
  requestSource: Window = frame.contentWindow!
) {
  window.dispatchEvent(
    new MessageEvent('message', {
      origin,
      source: requestSource,
      data: {
        type: 'voxrelay-auth-signin-request',
        requestId: 'request-1',
        email: 'interpreter@example.test',
        password: 'synthetic-only-password',
        rememberMe: true,
      },
    })
  );
}

describe('hosted sign-in bridge', () => {
  beforeEach(() => {
    mocks.signInWithPassword.mockReset();
    mocks.setRememberMePreference.mockReset();
  });

  afterEach(() => cleanup());

  it('authenticates through Supabase and navigates to the requested route', async () => {
    const user = { id: 'hosted-user', email: 'interpreter@example.test' };
    const session = { access_token: 'synthetic-token', user };
    mocks.signInWithPassword.mockResolvedValue({ data: { user, session }, error: null });
    const completeSignIn = vi.fn();
    const { frame } = renderLogin(completeSignIn);

    dispatchSignInRequest(frame);

    await waitFor(() => {
      expect(mocks.signInWithPassword).toHaveBeenCalledWith({
        email: 'interpreter@example.test',
        password: 'synthetic-only-password',
      });
      expect(completeSignIn).toHaveBeenCalledWith(user, session);
      expect(screen.getByTestId('location')).toHaveTextContent('/app');
    });
    expect(mocks.setRememberMePreference).toHaveBeenCalledWith(true);
  });

  it('ignores sign-in requests from another origin', async () => {
    const { frame } = renderLogin();

    dispatchSignInRequest(frame, 'https://attacker.example');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
  });

  it('returns provider errors to the login iframe without completing sign-in', async () => {
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: 'Invalid login credentials' },
    });
    const { frame, completeSignIn } = renderLogin();
    const postMessage = vi.spyOn(frame.contentWindow!, 'postMessage');

    dispatchSignInRequest(frame);

    await waitFor(() => {
      expect(postMessage).toHaveBeenCalledWith(
        {
          type: 'voxrelay-auth-signin-result',
          requestId: 'request-1',
          handled: true,
          error: 'Invalid login credentials',
        },
        window.location.origin
      );
    });
    expect(completeSignIn).not.toHaveBeenCalled();
  });
});
