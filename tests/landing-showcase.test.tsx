// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import landingHtml from '../src/pages/landing-redesign-body.html?raw';
import { HomePage } from '../src/pages/Public';

afterEach(cleanup);

describe('Landing workspace showcase', () => {
  it('ships only the new stage slot in the raw markup (old radio switcher removed)', () => {
    const page = new DOMParser().parseFromString(landingHtml, 'text/html');
    expect(page.querySelectorAll('.workspace-switcher__input')).toHaveLength(0);
    expect(page.querySelectorAll('.workspace-panel')).toHaveLength(0);
    expect(page.querySelector('#showcase[data-vr-workspace-slot="true"]')).not.toBeNull();
  });

  it('mounts the click-driven two-card stage with one active panel at a time', () => {
    render(<StrictMode><HomePage /></StrictMode>);
    const stage = document.getElementById('showcase')!;
    expect(stage).not.toBeNull();
    const tablist = within(stage).getByRole('tablist', { name: 'Workspace modules' });
    for (const name of ['Terminology', 'Device check', 'Assignments', 'Availability']) {
      expect(within(tablist).getByRole('tab', { name })).toBeInTheDocument();
    }
    expect(within(tablist).getByRole('tab', { name: 'Terminology' })).toHaveAttribute('aria-selected', 'true');

    // Terminology: written card + live glossary mounted; other stages absent.
    expect(within(stage).getByText('Terms that stay yours.')).toBeInTheDocument();
    expect(within(stage).getAllByText('consentimiento informado').length).toBeGreaterThan(0);
    expect(within(stage).queryByText('Shure MV7 · USB-C')).toBeNull();

    // Prism pills drive the spotlight summary.
    fireEvent.click(within(stage).getByRole('button', { name: 'blood pressure' }));
    expect(within(stage).getAllByText('presión arterial').length).toBeGreaterThan(0);

    // Device check: mic card replaces the glossary; sweep is runnable.
    fireEvent.click(within(tablist).getByRole('tab', { name: 'Device check' }));
    expect(within(tablist).getByRole('tab', { name: 'Device check' })).toHaveAttribute('aria-selected', 'true');
    expect(within(stage).getByText('Shure MV7 · USB-C')).toBeInTheDocument();
    expect(within(stage).queryByText('Terms that stay yours.')).toBeNull();
    expect(within(stage).getByRole('button', { name: /Run 3s acoustic sweep/i })).toBeInTheDocument();

    // Assignments: staged brief with Accept/Pass orbs.
    fireEvent.click(within(tablist).getByRole('tab', { name: 'Assignments' }));
    expect(within(stage).getByText('Pediatric Neurology Consult')).toBeInTheDocument();
    fireEvent.click(within(stage).getByRole('button', { name: 'Accept' }));
    expect(within(stage).getByText(/Accepted: Pediatric Neurology Consult/)).toBeInTheDocument();

    // Availability: clicking a block cycles its guard (Open → Protected).
    fireEvent.click(within(tablist).getByRole('tab', { name: 'Availability' }));
    const block = within(stage).getByRole('button', { name: /Morning Clinical Dispatch/ });
    expect(block.textContent).toContain('Open');
    fireEvent.click(block);
    expect(block.textContent).toContain('Protected');
  });
});
