// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { HomePage } from '../src/pages/Public';

beforeEach(() => {
  vi.stubGlobal('matchMedia', vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('renders the workspace preview and boundaries after the language strip', () => {
  const { container } = render(<MemoryRouter><HomePage /></MemoryRouter>);
  const languageStrip = container.querySelector('.vox-marquee-track')?.closest('section');
  const workspacePreview = container.querySelector('.workspace-preview');
  const boundaries = container.querySelector('.workspace-boundaries');

  expect(languageStrip).toBeInTheDocument();
  expect(workspacePreview).toBeInTheDocument();
  expect(boundaries).toBeInTheDocument();
  expect(languageStrip?.compareDocumentPosition(workspacePreview!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(workspacePreview?.compareDocumentPosition(boundaries!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByRole('heading', { name: /everything before the call,\s*in one calm place/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /clear about what we do/i })).toBeInTheDocument();
  expect(container.querySelector('.workspace-boundaries + section h2')).toHaveTextContent('A clearer start.');
});

it('switches the workspace feature tabs accessibly', () => {
  const { container } = render(<MemoryRouter><HomePage /></MemoryRouter>);
  const availabilityTab = screen.getByRole('tab', { name: 'Availability' });
  const terminologyTab = screen.getByRole('tab', { name: 'Terminology' });
  const availabilityPanel = screen.getByRole('tabpanel', { name: 'Availability' });
  const terminologyPanel = document.querySelector('#workspace-panel-terminology');
  expect(terminologyPanel).toBeInTheDocument();

  expect(availabilityTab).toHaveAttribute('aria-selected', 'true');
  expect(availabilityPanel).toBeVisible();
  expect(terminologyTab).toHaveAttribute('aria-selected', 'false');
  expect(terminologyPanel).not.toBeVisible();

  fireEvent.click(terminologyTab);

  expect(terminologyTab).toHaveAttribute('aria-selected', 'true');
  expect(terminologyPanel).toBeVisible();
  expect(screen.getByText('informed consent')).toBeInTheDocument();
  expect(availabilityTab).toHaveAttribute('aria-selected', 'false');
  expect(availabilityPanel).not.toBeVisible();

  fireEvent.change(screen.getByRole('textbox', { name: 'Add a sample term' }), {
    target: { value: 'sample phrase' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(screen.getByText('sample phrase')).toBeInTheDocument();
  expect(container.querySelector('#workspace-panel-terminology .workspace-preview__sample-heading span:last-child')).toHaveTextContent('5 TERMS');
  expect(container.querySelector('[data-glossary-preview-status]')).toHaveTextContent('It has not been saved.');

  const deviceTab = screen.getByRole('tab', { name: 'Device check' });
  fireEvent.click(deviceTab);
  expect(deviceTab).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByText('Know it works before you join.')).toBeInTheDocument();
  expect(container.querySelector('.workspace-preview__device-note')).toHaveTextContent('Nothing is recorded or uploaded.');

  const assignmentsTab = screen.getByRole('tab', { name: 'Assignments' });
  fireEvent.click(assignmentsTab);
  expect(assignmentsTab).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByText('Cardiology follow-up')).toBeInTheDocument();
  expect(screen.getByText('Bengali ↔ English')).toBeInTheDocument();
});
