// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { HomePage } from '../src/pages/Public';

afterEach(cleanup);

describe('Landing session workflow', () => {
  it('provides four native choices and their illustrations', () => {
    const { container } = render(<HomePage />);
    const group = screen.getByRole('radiogroup', { name: 'Session workflow' });
    const choices = within(group).getAllByRole('radio');
    expect(choices).toHaveLength(4);
    expect(group.querySelector('.workflow__head b')).not.toBeInTheDocument();
    expect(group.querySelector('.workflow__caption')?.textContent).toBe('Preparation is a practice.');
    expect(choices[0]).toBeChecked();
    for (const [index, name] of ['Prepare', 'Check', 'Coordinate', 'Debrief'].entries()) {
      const choice = within(group).getByRole('radio', { name: new RegExp(name) });
      fireEvent.click(choice);
      expect(choice).toBeChecked();
      expect(container.querySelector(`.workflow__figure--${name.toLowerCase()}`)).toBeInTheDocument();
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
});
