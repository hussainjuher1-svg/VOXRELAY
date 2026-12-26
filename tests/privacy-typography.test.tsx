// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { PrivacyCharterPage } from '../src/pages/EditorialSuite';

afterEach(() => { cleanup(); });

describe('Privacy charter page', () => {
  it('renders the five binding articles with stable anchors and the lifecycle audit', () => {
    const { container } = render(<MemoryRouter><PrivacyCharterPage /></MemoryRouter>);
    expect(container.firstElementChild).toHaveClass('vrsuite');
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy charter.' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(5);
    for (let i = 1; i <= 5; i += 1) {
      expect(document.getElementById(`article-${i}`)).toBeInTheDocument();
    }
    expect(screen.getByText('The Zero-Audio Guarantee')).toBeInTheDocument();
    expect(screen.getByText('Radical Telemetry Minimalism')).toBeInTheDocument();
    expect(screen.getByText('Never collected')).toBeInTheDocument();
  });

  it('carries no italic markup anywhere on the page', () => {
    const { container } = render(<MemoryRouter><PrivacyCharterPage /></MemoryRouter>);
    expect(container.querySelectorAll('i, em').length).toBe(0);
  });
});
