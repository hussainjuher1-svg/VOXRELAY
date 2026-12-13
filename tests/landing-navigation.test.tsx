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
    fireEvent.pointerDown(screen.getByText(/Human-led, never AI-replaced/));
    expect(menu.open).toBe(false);
  });
});
