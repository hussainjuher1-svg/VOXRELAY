// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../src/context/AuthContext';
import { LocaleProvider } from '../src/context/LocaleContext';
import { ThemeProvider } from '../src/context/ThemeContext';
import { AppRoutes } from '../src/App';

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderHome() {
  return render(
    <ThemeProvider>
      <LocaleProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </LocaleProvider>
    </ThemeProvider>,
  );
}

describe('Interactive landing storytelling stages', () => {
  it('mounts GlossaryCaptureStage, switches contexts, and increments count on save', async () => {
    renderHome();
    const captureSection = document.getElementById('capture')!;
    expect(within(captureSection).getByRole('heading', { level: 2, name: /catch a word\.\s*keep it\./i })).toBeInTheDocument();
    expect(within(captureSection).getByText('informed consent')).toBeInTheDocument();
    expect(within(captureSection).getByText('24')).toBeInTheDocument();

    fireEvent.click(within(captureSection).getByRole('button', { name: /save to glossary/i }));
    expect(await within(captureSection).findByText('25')).toBeInTheDocument();
    expect(within(captureSection).getByText(/saved to glossary/i)).toBeInTheDocument();

    fireEvent.click(within(captureSection).getByRole('button', { name: 'Legal' }));
    expect(within(captureSection).getByText('without prejudice')).toBeInTheDocument();
    expect(within(captureSection).getByText('18')).toBeInTheDocument();
  });

  it('mounts PromisePledgeStage with five NO lines and live mood switcher', () => {
    renderHome();
    const pledgeSection = document.getElementById('promise')!;
    expect(pledgeSection).toHaveAttribute('data-mood', 'ocean');
    expect(within(pledgeSection).getByRole('heading', { level: 2, name: /our promise to the room\./i })).toBeInTheDocument();

    const list = within(pledgeSection).getByRole('list', { name: /what voxrelay promises not to do/i });
    expect(within(list).getAllByRole('listitem')).toHaveLength(5);
    expect(within(list).getByText('AI replacing you')).toBeInTheDocument();

    fireEvent.click(within(pledgeSection).getByRole('button', { name: 'Spruce' }));
    expect(pledgeSection).toHaveAttribute('data-mood', 'forest');

    fireEvent.click(within(pledgeSection).getByRole('button', { name: 'Clay' }));
    expect(pledgeSection).toHaveAttribute('data-mood', 'clay');

    fireEvent.click(within(pledgeSection).getByRole('button', { name: 'Graphite' }));
    expect(pledgeSection).toHaveAttribute('data-mood', 'graphite');
  });
});
