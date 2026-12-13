// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import landingHtml from '../src/pages/landing-redesign-body.html?raw';
import { HomePage } from '../src/pages/Public';

afterEach(cleanup);

describe('Landing session preparation', () => {
  it('has a useful medical state before client-side enhancement', () => {
    const page = new DOMParser().parseFromString(landingHtml, 'text/html');
    expect(page.querySelector('#cx')?.textContent).toContain('clinical session');
    expect(page.querySelector<HTMLElement>('[data-session-art="0"]')?.hidden).toBe(false);
    expect(page.querySelector<HTMLElement>('[data-session-art="1"]')?.hidden).toBe(true);
    expect([...page.querySelectorAll<HTMLButtonElement>('#cr button')].every((button) => button.disabled)).toBe(true);
    expect(page.querySelector('[data-session-art="0"] image')?.getAttribute('href')).toBe('/images/session-preparation/medical-editorial.webp');
    expect(page.querySelector('[data-session-art="0"] .prep-medical-pulse')).not.toBeNull();
    expect(page.querySelector('[data-session-art="1"] .prep-legal-scales')).not.toBeNull();
    expect(page.querySelector('[data-session-art="2"] .prep-executive-ink')).not.toBeNull();
    expect(page.querySelector('[data-session-art="2"] .prep-executive-pen')).not.toBeNull();
  });

  it('places the choices above their description and switches the description and illustration', () => {
    const { container } = render(<StrictMode><HomePage /></StrictMode>);
    const choices = screen.getByRole('group', { name: 'Session type' });
    const panels = [...container.querySelectorAll<HTMLElement>('[data-session-art]')];
    expect(container.querySelector('.session-prep__cta')).not.toBeInTheDocument();
    expect(choices.compareDocumentPosition(container.querySelector('#cx')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(choices).getByRole('button', { name: 'Medical' })).toHaveAttribute('aria-pressed', 'true');
    expect(panels.map((panel) => panel.hidden)).toEqual([false, true, true]);
    fireEvent.click(within(choices).getByRole('button', { name: 'Legal' }));
    expect(screen.getByText(/Confirm exhibit lists, review statutory citations/)).toBeInTheDocument();
    expect(within(choices).getByRole('button', { name: 'Legal' })).toHaveAttribute('aria-pressed', 'true');
    expect(panels.map((panel) => panel.hidden)).toEqual([true, false, true]);
    fireEvent.click(within(choices).getByRole('button', { name: 'Executive' }));
    expect(screen.getByText(/Align briefing terms, verify stakeholder names/)).toBeInTheDocument();
    expect(within(choices).getByRole('button', { name: 'Executive' })).toHaveAttribute('aria-pressed', 'true');
    expect(panels.map((panel) => panel.hidden)).toEqual([true, true, false]);
    fireEvent.click(within(choices).getByRole('button', { name: 'Medical' }));
    expect(screen.getByText(/Review case terminology, confirm assignment details/)).toBeInTheDocument();
    expect(panels.map((panel) => panel.hidden)).toEqual([false, true, true]);
  });
});
