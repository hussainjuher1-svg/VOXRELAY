// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import landingHtml from '../src/pages/landing-redesign-body.html?raw';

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
  });
});
