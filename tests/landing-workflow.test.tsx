// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HomePage } from '../src/pages/Public';

afterEach(cleanup);

describe('Landing session workflow', () => {
  it('provides four native choices and their illustrations', () => {
    const { container } = render(<HomePage />);
    const group = screen.getByRole('radiogroup', { name: 'Session workflow' });
    const choices = within(group).getAllByRole('radio');
    expect(choices).toHaveLength(4);
    expect(group.querySelector('.workflow__head b')).not.toBeInTheDocument();
    expect(group.querySelector('.workflow__art-meta')).not.toBeInTheDocument();
    expect(group.querySelector('#workflow-linen')).not.toBeInTheDocument();
    expect(group.querySelector('.workflow__caption')?.textContent).toBe('Preparation is a practice.');
    expect(choices[0]).toBeChecked();
    for (const [index, name] of ['Prepare', 'Check', 'Coordinate', 'Debrief'].entries()) {
      const choice = within(group).getByRole('radio', { name: new RegExp(name) });
      expect(choice.closest('label')).toHaveAttribute('for', `workflow-${name.toLowerCase()}`);
      fireEvent.click(choice);
      expect(choice).toBeChecked();
      const figure = container.querySelector(`.workflow__figure--${name.toLowerCase()}`);
      expect(figure).toBeInTheDocument();
      expect(figure?.querySelector('[fill="#315747"]')).toBeInTheDocument();
      expect(figure?.querySelector('[fill="#da7757"], [stroke="#da7757"]')).toBeInTheDocument();
      expect(choices.filter((radio) => (radio as HTMLInputElement).checked)).toEqual([choices[index]]);
    }
  });

  it('switches on mouse hover and touch down without waiting for a click', () => {
    const { container } = render(<HomePage />);
    const selectWithPointer = (name: string, type: 'pointerover' | 'pointerdown', pointerType: string) => {
      const label = container.querySelector(`label[for="workflow-${name}"]`)!;
      const event = new Event(type, { bubbles: true });
      Object.defineProperty(event, 'pointerType', { value: pointerType });
      fireEvent(label, event);
      expect(container.querySelector(`#workflow-${name}`)).toBeChecked();
    };
    selectWithPointer('check', 'pointerover', 'mouse');
    selectWithPointer('coordinate', 'pointerdown', 'touch');
    selectWithPointer('debrief', 'pointerdown', 'pen');
    selectWithPointer('prepare', 'pointerover', 'mouse');
  });

  it('selects the word crossing the reading line as the page scrolls in either direction', async () => {
    const { container } = render(<HomePage />);
    const labels = Array.from(container.querySelectorAll<HTMLLabelElement>('.workflow__step'));
    const list = container.querySelector<HTMLElement>('.workflow__list')!;
    const line = window.innerHeight / 2;
    let active = 0;
    const rect = (top: number, bottom: number) => ({ top, bottom } as DOMRect);
    vi.spyOn(list, 'getBoundingClientRect').mockImplementation(() => rect(line - active * 100 - 50, line + (4 - active) * 100 - 50));
    labels.forEach((label, index) => {
      vi.spyOn(label, 'getBoundingClientRect').mockImplementation(() => rect(line + (index - active) * 100 - 50, line + (index - active) * 100 + 50));
    });
    for (const index of [1, 2, 3, 2, 0]) {
      active = index;
      fireEvent.scroll(window);
      await waitFor(() => expect(labels[index].control).toBeChecked());
    }
  });

  it('keeps the hovered choice selected when scrolling would otherwise choose another word', async () => {
    const { container } = render(<HomePage />);
    const debrief = container.querySelector<HTMLLabelElement>('label[for="workflow-debrief"]')!;
    const check = container.querySelector<HTMLLabelElement>('label[for="workflow-check"]')!;
    const list = container.querySelector<HTMLElement>('.workflow__list')!;
    const line = window.innerHeight / 2;
    const rect = (top: number, bottom: number) => ({ top, bottom } as DOMRect);
    vi.spyOn(list, 'getBoundingClientRect').mockReturnValue(rect(line - 100, line + 100));
    vi.spyOn(check, 'getBoundingClientRect').mockReturnValue(rect(line - 50, line + 50));
    const original = document.elementFromPoint;
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => debrief });
    try {
      const move = new Event('pointermove', { bubbles: true });
      Object.defineProperties(move, { pointerType: { value: 'mouse' }, clientX: { value: 50 }, clientY: { value: 50 } });
      fireEvent(debrief, move);
      expect(debrief.control).toBeChecked();
      fireEvent.scroll(window);
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(debrief.control).toBeChecked();
      // Keyboard use releases pointer priority; the scroll reading line still works.
      fireEvent.keyDown(window, { key: 'ArrowDown' });
      fireEvent.scroll(window);
      await waitFor(() => expect(check.control).toBeChecked());
    } finally {
      Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: original });
    }
  });

  it('does not let a stationary pointer or a pending scroll override a keyboard choice', async () => {
    const { container } = render(<HomePage />);
    const prepare = container.querySelector<HTMLInputElement>('#workflow-prepare')!;
    const check = container.querySelector<HTMLInputElement>('#workflow-check')!;
    const prepareLabel = prepare.closest('label')!;
    fireEvent.keyDown(prepare, { key: 'ArrowRight' });
    fireEvent.click(check); // Native keyboard selection in a real browser.
    const pointerOver = () => {
      const event = new Event('pointerover', { bubbles: true });
      Object.defineProperty(event, 'pointerType', { value: 'mouse' });
      fireEvent(prepareLabel, event);
    };
    pointerOver();
    fireEvent.scroll(window);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(check).toBeChecked();
    fireEvent.wheel(window);
    pointerOver();
    expect(prepare).toBeChecked();
  });

});
