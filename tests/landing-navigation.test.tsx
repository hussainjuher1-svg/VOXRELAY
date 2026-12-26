// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import landingHtml from '../src/pages/landing-redesign-body.html?raw';
import { HomePage } from '../src/pages/Public';

afterEach(cleanup);

describe('Landing navigation', () => {
  it('links to How it works, For interpreters and For organizations and keeps the create-workspace path', () => {
    const page = new DOMParser().parseFromString(landingHtml, 'text/html');
    const pill = page.querySelector('.pill')!;
    expect(pill.querySelector('a[href="/how-it-works"]')).not.toBeNull();
    expect(pill.querySelector('a[href="/for-interpreters"]')).not.toBeNull();
    expect(pill.querySelector('a[href="/for-organizations"]')).not.toBeNull();
    expect(pill.textContent).toContain('How it works');
    expect(pill.textContent).toContain('For interpreters');
    expect(pill.textContent).toContain('For organizations');
    // Hovering "How it works" opens the audience dropdown, like the site header.
    const dropPanel = pill.querySelector('.nav-drop__panel')!;
    expect(dropPanel).not.toBeNull();
    expect(dropPanel.querySelector('a[href="/how-it-works"]')).not.toBeNull();
    expect(dropPanel.querySelector('a[href="/for-interpreters"]')).not.toBeNull();
    expect(dropPanel.querySelector('a[href="/for-organizations"]')).not.toBeNull();
    expect(pill.querySelector('#motionToggle')).not.toBeNull();
    expect(pill.querySelector('a[href="/login"]')).not.toBeNull();
    expect(pill.querySelector('a[href="/login?mode=signup&returnTo=/app"]')).not.toBeNull();
    expect(page.querySelectorAll('.nav-choice')).toHaveLength(0);
    expect(page.querySelectorAll('.nav-mobile__submenu')).toHaveLength(0);
  });

  it('keeps the mobile menu closed by default with the same destinations', () => {
    const page = new DOMParser().parseFromString(landingHtml, 'text/html');
    const menu = page.querySelector<HTMLDetailsElement>('.nav-mobile')!;
    expect(menu).not.toBeNull();
    expect(menu.open).toBe(false);
    expect(menu.querySelector('a[href="/how-it-works"]')).not.toBeNull();
    expect(menu.querySelector('a[href="/for-interpreters"]')).not.toBeNull();
    expect(menu.querySelector('a[href="/for-organizations"]')).not.toBeNull();
    expect(menu.querySelector('#motionToggleMobile')).not.toBeNull();
  });

  it('pauses choreographed motion when the navbar Pause motion button is used', async () => {
    const { container } = render(<StrictMode><HomePage /></StrictMode>);
    const toggle = container.querySelector<HTMLButtonElement>('#motionToggle')!;
    expect(toggle).not.toBeNull();
    expect(toggle).toHaveTextContent('Pause motion');
    const seen: Array<{ paused: boolean }> = [];
    const listener = (event: Event) => seen.push((event as CustomEvent<{ paused: boolean }>).detail);
    window.addEventListener('voxrelay:motion-pause', listener);
    try {
      fireEvent.click(toggle);
      expect(toggle).toHaveTextContent('Resume motion');
      expect(seen).toEqual([{ paused: true }]);
      fireEvent.click(toggle);
      expect(toggle).toHaveTextContent('Pause motion');
      expect(seen).toEqual([{ paused: true }, { paused: false }]);
    } finally {
      window.removeEventListener('voxrelay:motion-pause', listener);
    }
  });
});
