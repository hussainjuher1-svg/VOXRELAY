// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import landingHtml from '../src/pages/landing-redesign-body.html?raw';
import { HomePage } from '../src/pages/Public';

afterEach(cleanup);

describe('Landing workspace showcase', () => {
  it('contains the original first panel before enhancement, rather than an empty tile', () => {
    const page = new DOMParser().parseFromString(landingHtml, 'text/html');
    expect(page.querySelector('#tt')?.textContent).toContain('Terms that stay yours.');
    expect(page.querySelector('#mock')?.textContent).toContain('consentimiento informado');
    const tabs = page.querySelectorAll<HTMLButtonElement>('#tabs2 button');
    expect(tabs).toHaveLength(4);
    expect([...tabs].every((tab) => tab.disabled)).toBe(true);
  });

  it('restores all four original interactive showcase tabs', () => {
    const { container } = render(<StrictMode><HomePage /></StrictMode>);
    const list = screen.getByRole('tablist');
    const tabs = within(list).getAllByRole('tab');
    expect(tabs).toHaveLength(4);
    expect(tabs.every((tab) => !tab.hasAttribute('disabled'))).toBe(true);
    expect(screen.getByText('Terms that stay yours.')).toBeInTheDocument();
    fireEvent.click(within(list).getByRole('tab', { name: 'Device check' }));
    expect(screen.getByText('Know it works before you join.')).toBeInTheDocument();
    expect(within(list).getByRole('tab', { name: 'Device check' })).toHaveAttribute('aria-selected', 'true');
    expect(container.querySelector('#tile')).toHaveStyle('--tc: #f6dccb');
    fireEvent.click(within(list).getByRole('tab', { name: 'Assignments' }));
    expect(screen.getByText('Walk in prepared.')).toBeInTheDocument();
    fireEvent.click(within(list).getByRole('tab', { name: 'Availability' }));
    expect(screen.getByText('Your time, clearly shared.')).toBeInTheDocument();
    fireEvent.click(within(list).getByRole('tab', { name: 'Terminology' }));
    expect(screen.getByText('Terms that stay yours.')).toBeInTheDocument();
  });
});
