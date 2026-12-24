// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import landingHtml from '../src/pages/landing-redesign-body.html?raw';
import { HomePage } from '../src/pages/Public';

afterEach(cleanup);

describe('Landing navigation', () => {
  it('contains closed native menus and retains the existing destinations before enhancement', () => {
    const page = new DOMParser().parseFromString(landingHtml, 'text/html');
    const menus = [...page.querySelectorAll<HTMLDetailsElement>('.nav-choice, .nav-mobile')];
    expect(menus).toHaveLength(4);
    expect(menus.every((menu) => !menu.open)).toBe(true);
    expect(menus[1].querySelector('a[href="/interpreters"]')).not.toBeNull();
    expect(menus[2].querySelector('a[href="/contact?audience=organization"]')).not.toBeNull();
    expect(menus[3].querySelector('a[href="/how-it-works"]')).not.toBeNull();
    expect(menus[3].querySelectorAll('.nav-mobile__group')).toHaveLength(3);
  });

  it('makes every numbered how-it-works step a real link on desktop and mobile', () => {
    const page = new DOMParser().parseFromString(landingHtml, 'text/html');
    const desktop = page.querySelector('.nav-choice .mega')!;
    const mobile = page.querySelector('.nav-mobile__group .nav-mobile__submenu')!;
    const expected = [
      '/login?mode=signup&returnTo=/app', '/login?returnTo=/app/terminology',
      '/login?returnTo=/app/device-check', '/login?returnTo=/app/assignments',
      '/contact?audience=organization', '/privacy', '/organizations', '/privacy',
    ];
    for (const panel of [desktop, mobile]) {
      const rows = [...panel.querySelectorAll('.ol li')];
      expect(rows).toHaveLength(8);
      expect(rows.map(row => row.querySelector('a')?.getAttribute('href'))).toEqual(expected);
      rows.forEach(row => {
        expect(row.querySelector('a b')).not.toBeNull();
        expect(row.querySelector('a span')).not.toBeNull();
      });
    }
  });

  it('opens on mouse hover and keeps the panel open on the first click', async () => {
    const { container } = render(<StrictMode><HomePage /></StrictMode>);
    const choices = [...container.querySelectorAll<HTMLDetailsElement>('.nav-choice')];
    const enter = (choice: HTMLDetailsElement) => {
      const event = new Event('pointerenter');
      Object.defineProperty(event, 'pointerType', { value: 'mouse' });
      fireEvent(choice, event);
    };
    enter(choices[0]);
    expect(choices[0].open).toBe(true);
    enter(choices[1]);
    expect(choices[0].open).toBe(false);
    expect(choices[1].open).toBe(true);
    const summary = choices[1].querySelector('summary')!;
    fireEvent.click(summary, { detail: 1 });
    expect(choices[1].open).toBe(true);
    fireEvent.click(summary, { detail: 1 });
    await waitFor(() => expect(choices[1].open).toBe(false));
  });

  it('keeps touch dismissal independent from the desktop hover fallback', () => {
    const { container } = render(<StrictMode><HomePage /></StrictMode>);
    const nav = container.querySelector<HTMLElement>('.vox-landing-redesign > nav')!;
    const summary = nav.querySelector<HTMLElement>('.nav-choice summary')!;
    const event = new Event('pointerdown', { bubbles: true });
    Object.defineProperty(event, 'pointerType', { value: 'touch' });
    fireEvent(summary, event);
    expect(nav.dataset.pointerMode).toBe('touch');
    fireEvent.click(summary);
    expect(summary.parentElement).toHaveAttribute('open');
    fireEvent.click(summary);
    expect(summary.parentElement).not.toHaveAttribute('open');
  });

  it('opens on click and closes on Escape or outside pointer', async () => {
    const { container } = render(<StrictMode><HomePage /></StrictMode>);
    const menu = container.querySelector<HTMLDetailsElement>('.nav-choice')!;
    const trigger = menu.querySelector<HTMLElement>('summary')!;
    fireEvent.click(trigger);
    await waitFor(() => expect(menu.open).toBe(true));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(menu.open).toBe(false);
    expect(trigger).toHaveFocus();
    fireEvent.click(trigger);
    await waitFor(() => expect(menu.open).toBe(true));
    fireEvent.pointerDown(screen.getByRole('heading', { level: 1, name: /infrastructure for the humans\s*between languages\.?/i }));
    expect(menu.open).toBe(false);
  });
});
