// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  user: null as null | {
    id: string;
    email: string;
    role?: string;
    app_metadata?: { role?: string };
  },
}));

vi.mock('../src/context/hooks', () => ({
  useAuth: () => ({ user: state.user, signOut: vi.fn() }),
}));

import { WorkspaceGate } from '../src/pages/WorkspaceGate';

afterEach(() => {
  cleanup();
  state.user = null;
});

function renderWorkspace(user: NonNullable<typeof state.user>) {
  state.user = user;
  return render(
    <MemoryRouter>
      <WorkspaceGate />
    </MemoryRouter>
  );
}

it('routes Supabase interpreter accounts by app role, not the generic authenticated role', () => {
  renderWorkspace({
    id: 'interpreter',
    email: 'interpreter@example.test',
    role: 'authenticated',
    app_metadata: { role: 'interpreter' },
  });

  expect(screen.getByTitle('VOXRELAY Interpreter Workspace')).toHaveAttribute(
    'src',
    '/interpreter-workspace.html'
  );
});

it('keeps organization accounts on the organization workspace', () => {
  renderWorkspace({
    id: 'organization',
    email: 'organization@example.test',
    role: 'authenticated',
    app_metadata: { role: 'org_admin' },
  });

  expect(screen.getByTitle('VOXRELAY Organization Workspace')).toHaveAttribute(
    'src',
    '/organization-workspace.html'
  );
});

it('uses the local account role when app metadata is absent', () => {
  renderWorkspace({
    id: 'local-organization',
    email: 'organization@example.test',
    role: 'org_admin',
  });

  expect(screen.getByTitle('VOXRELAY Organization Workspace')).toBeInTheDocument();
});

it('defaults to the interpreter workspace when Supabase has no app role', () => {
  renderWorkspace({
    id: 'unassigned',
    email: 'interpreter@example.test',
    role: 'authenticated',
  });

  expect(screen.getByTitle('VOXRELAY Interpreter Workspace')).toBeInTheDocument();
});
