// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import landingHtml from '../src/pages/landing-redesign-body.html?raw';
import { HomePage } from '../src/pages/Public';

afterEach(cleanup);

describe('Landing session preparation', () => {
  it('contains usable native choices and the original illustrations before enhancement', () => {
    const page = new DOMParser().parseFromString(landingHtml, 'text/html');
    const radios = [...page.querySelectorAll<HTMLInputElement>('.session-prep__choice-input')];
    expect(radios).toHaveLength(5);
    expect(radios.every((radio) => !radio.disabled)).toBe(true);
    expect(radios.map((radio) => radio.checked)).toEqual([true, false, false, false, false]);
    expect(page.querySelector('[data-session-description="0"]')?.textContent).toContain('clinical session');
    expect(page.querySelector('[data-session-art="0"] image')?.getAttribute('href')).toBe('/images/session-preparation/medical-editorial.webp');
    expect(page.querySelector('[data-session-art="0"] .prep-medical-pulse')).not.toBeNull();
    expect(page.querySelector('[data-session-art="1"] .prep-legal-scales')).not.toBeNull();
    expect(page.querySelector('[data-session-art="2"] .prep-executive-ink')).not.toBeNull();
    expect(page.querySelector('[data-session-art="2"] .prep-executive-pen')).not.toBeNull();
    expect(page.querySelector('[data-session-art="3"] .prep-community-ink')).not.toBeNull();
    expect(page.querySelector('[data-session-art="4"] .prep-conference-ink')).not.toBeNull();
  });

  it('switches between the five native choices and keeps their descriptions and illustrations', () => {
    const { container } = render(<StrictMode><HomePage /></StrictMode>);
    const choices = screen.getByRole('radiogroup', { name: 'Session type' });
    const medical = within(choices).getByRole('radio', { name: 'Medical' });
    const legal = within(choices).getByRole('radio', { name: 'Legal' });
    const executive = within(choices).getByRole('radio', { name: 'Executive' });
    const community = within(choices).getByRole('radio', { name: 'Community' });
    const conference = within(choices).getByRole('radio', { name: 'Conference' });
    expect(container.querySelector('.session-prep__cta')).not.toBeInTheDocument();
    expect(container.querySelector('#cr')!.compareDocumentPosition(container.querySelector('#cx')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(medical).toBeChecked();
    fireEvent.click(legal);
    expect(legal).toBeChecked();
    expect(medical).not.toBeChecked();
    expect(container.querySelector('[data-session-description="1"]')?.textContent).toMatch(/Confirm exhibit lists/);
    expect(container.querySelector('[data-session-art="1"] image')?.getAttribute('href')).toBe('/images/session-preparation/legal-editorial.webp');
    fireEvent.click(executive);
    expect(executive).toBeChecked();
    expect(legal).not.toBeChecked();
    expect(container.querySelector('[data-session-description="2"]')?.textContent).toMatch(/Align briefing terms/);
    expect(container.querySelector('[data-session-art="2"] image')?.getAttribute('href')).toBe('/images/session-preparation/executive-editorial.webp');
    fireEvent.click(community);
    expect(community).toBeChecked();
    expect(executive).not.toBeChecked();
    expect(container.querySelector('[data-session-description="3"]')?.textContent).toMatch(/community meeting/);
    expect(container.querySelector('[data-session-art="3"] image')?.getAttribute('href')).toBe('/images/session-preparation/community-editorial.webp');
    fireEvent.click(conference);
    expect(conference).toBeChecked();
    expect(community).not.toBeChecked();
    expect(container.querySelector('[data-session-description="4"]')?.textContent).toMatch(/conference begins/);
    expect(container.querySelector('[data-session-art="4"] image')?.getAttribute('href')).toBe('/images/session-preparation/conference-editorial.webp');
    fireEvent.click(medical);
    expect(medical).toBeChecked();
    expect(conference).not.toBeChecked();
  });
});
