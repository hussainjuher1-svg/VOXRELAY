// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import landingHtml from '../src/pages/landing-redesign-body.html?raw';
import { HomePage } from '../src/pages/Public';

afterEach(cleanup);

describe('Landing session preparation', () => {
  it('contains the five usable native choices and their context documents before enhancement', () => {
    const page = new DOMParser().parseFromString(landingHtml, 'text/html');
    const radios = [...page.querySelectorAll<HTMLInputElement>('input[name="session-preparation"]')];
    expect(radios).toHaveLength(5);
    expect(radios.every((radio) => !radio.disabled)).toBe(true);
    expect(radios.map((radio) => radio.checked)).toEqual([true, false, false, false, false]);
    expect(radios.map((radio) => radio.id)).toEqual([
      'session-medical', 'session-legal', 'session-executive', 'session-community', 'session-conference',
    ]);
    expect(page.querySelector('[data-session-desc="0"]')?.textContent).toContain('clinical session');
    expect(page.querySelector('[data-session-doc="0"]')?.getAttribute('data-theme')).toBe('medical');
    expect(page.querySelector('[data-session-doc="1"]')?.getAttribute('data-theme')).toBe('legal');
    expect(page.querySelector('[data-session-doc="2"]')?.getAttribute('data-theme')).toBe('executive');
    expect(page.querySelector('[data-session-doc="3"]')?.getAttribute('data-theme')).toBe('community');
    expect(page.querySelector('[data-session-doc="4"]')?.getAttribute('data-theme')).toBe('conference');
    expect(page.querySelectorAll('.prep-checkset')).toHaveLength(5);
    expect(page.querySelectorAll('.prep-checkset .prep-check')).toHaveLength(20);
    expect(page.querySelectorAll('.prep-win--front')).toHaveLength(5);
    expect(page.querySelectorAll('.prep-win--front .prep-term')).toHaveLength(15);
    expect(page.querySelectorAll('.prep-win--front .prep-note')).toHaveLength(15);
  });

  it('keeps the heading upright and offers four sign-in feature links', () => {
    const page = new DOMParser().parseFromString(landingHtml, 'text/html');
    const title = page.querySelector('.prep-title');
    expect(title?.textContent).toBe('Built for the personcarrying the room.');
    expect(title?.querySelector('em')).toBeNull();
    expect(landingHtml).toContain(".vox-landing-redesign .prep-title{font-family:'Newsreader',Georgia,serif;font-size:clamp(38px,4.3vw,56px);font-weight:400;font-style:normal");
    const links = [...page.querySelectorAll<HTMLAnchorElement>('.prep-features a')];
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/login?returnTo=/app/terminology',
      '/login?returnTo=/app/device-check',
      '/login?returnTo=/app/assignments',
      '/login?returnTo=/app',
    ]);
    expect(links.map((link) => link.textContent)).toEqual([
      'Private Glossaries', 'Local Mic Check', 'Assignment Briefs', 'Human Judgment',
    ]);
  });

  it('switches between the five native choices and their context descriptions', () => {
    const { container } = render(<StrictMode><HomePage /></StrictMode>);
    const choices = screen.getByRole('radiogroup', { name: 'Session type' });
    const medical = within(choices).getByRole('radio', { name: 'Medical' });
    const legal = within(choices).getByRole('radio', { name: 'Legal' });
    const executive = within(choices).getByRole('radio', { name: 'Executive' });
    const community = within(choices).getByRole('radio', { name: 'Community' });
    const conference = within(choices).getByRole('radio', { name: 'Conference' });
    expect(container.querySelector('.session-prep__cta')).not.toBeInTheDocument();
    expect(medical).toBeChecked();
    expect(medical).toHaveAccessibleDescription(/clinical session/i);
    fireEvent.click(legal);
    expect(legal).toBeChecked();
    expect(medical).not.toBeChecked();
    expect(legal).toHaveAccessibleDescription(/sworn-testimony phrasing/);
    fireEvent.click(executive);
    expect(executive).toBeChecked();
    expect(legal).not.toBeChecked();
    expect(executive).toHaveAccessibleDescription(/financial disclosures/);
    fireEvent.click(community);
    expect(community).toBeChecked();
    expect(executive).not.toBeChecked();
    expect(community).toHaveAccessibleDescription(/culturally accurate/);
    fireEvent.click(conference);
    expect(conference).toBeChecked();
    expect(community).not.toBeChecked();
    expect(conference).toHaveAccessibleDescription(/speaker decks/);
    fireEvent.click(medical);
    expect(medical).toBeChecked();
    expect(conference).not.toBeChecked();
  });

  it('keeps checklist rows and glossary pairs interactive with native controls', () => {
    const { container } = render(<StrictMode><HomePage /></StrictMode>);
    const firstCheck = container.querySelector<HTMLInputElement>('.prep-checkset .prep-check input')!;
    expect(firstCheck).toBeChecked();
    expect(firstCheck.closest('label')?.querySelector('.prep-check-label')?.textContent).toBe('Review informed consent');
    fireEvent.click(firstCheck);
    expect(firstCheck).not.toBeChecked();
    const terms = [...container.querySelectorAll<HTMLInputElement>('input[name="prep-terms-medical"]')];
    expect(terms).toHaveLength(3);
    expect(terms.map((term) => term.checked)).toEqual([true, false, false]);
    fireEvent.click(terms[2]);
    expect(terms.map((term) => term.checked)).toEqual([false, false, true]);
    const active = container.querySelector('label[for="prep-term-medical-2"]');
    expect(active?.textContent).toContain('Acute chest pain');
    expect(container.querySelectorAll('.prep-notes .prep-note')).toHaveLength(15);
  });
});
