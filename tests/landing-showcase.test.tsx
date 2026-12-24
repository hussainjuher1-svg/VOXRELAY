// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import landingHtml from '../src/pages/landing-redesign-body.html?raw';
import { HomePage } from '../src/pages/Public';

afterEach(cleanup);

describe('Landing workspace showcase', () => {
  it('contains all four usable choices and panels before enhancement', () => {
    const page = new DOMParser().parseFromString(landingHtml, 'text/html');
    const inputs = [...page.querySelectorAll<HTMLInputElement>('.workspace-switcher__input')];
    expect(inputs).toHaveLength(4);
    expect(inputs.every((input) => !input.disabled)).toBe(true);
    expect(inputs.map((input) => input.checked)).toEqual([true, false, false, false]);
    expect(page.querySelector('.workspace-panel--terms')?.textContent).toContain('consentimiento informado');
    expect(page.querySelector('.workspace-panel--device')?.textContent).toContain('Know it works before you join.');
    expect(page.querySelector('.workspace-panel--assignments')?.textContent).toContain('Walk in prepared.');
    expect(page.querySelector('.workspace-panel--availability')?.textContent).toContain('Your time, clearly shared.');
  });

  it('lets each feature be selected with native controls, and hero pillars bring desk sheets forward', () => {
    const { container } = render(<StrictMode><HomePage /></StrictMode>);
    const group = screen.getByRole('radiogroup', { name: 'Workspace feature' });
    const terms = within(group).getByRole('radio', { name: 'Terminology' });
    const device = within(group).getByRole('radio', { name: 'Device check' });
    const assignments = within(group).getByRole('radio', { name: 'Assignments' });
    const availability = within(group).getByRole('radio', { name: 'Availability' });
    expect(terms).toBeChecked();
    fireEvent.click(device); expect(device).toBeChecked();
    fireEvent.click(assignments); expect(assignments).toBeChecked();
    fireEvent.click(availability); expect(availability).toBeChecked();
    fireEvent.click(terms); expect(terms).toBeChecked();
    // Hero pillars focus the matching desk-stage sheet (prep / brief).
    const hero = container.querySelector<HTMLElement>('#top')!;
    const prepSheet = hero.querySelector<HTMLElement>('#heroPrepSheet')!;
    const briefCard = hero.querySelector<HTMLElement>('#heroBriefCard')!;
    expect(briefCard).toHaveClass('is-front');
    fireEvent.click(hero.querySelectorAll('.hs-pillar')[1] as HTMLButtonElement); // Local Mic Check -> prep
    expect(prepSheet).toHaveClass('is-front');
    expect(briefCard).not.toHaveClass('is-front');
    fireEvent.click(hero.querySelectorAll('.hs-pillar')[0] as HTMLButtonElement); // Private Glossaries -> brief
    expect(briefCard).toHaveClass('is-front');
  });
});
