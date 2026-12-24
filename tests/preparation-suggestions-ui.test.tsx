// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PreparationSuggestions } from '../src/components/PreparationSuggestions';

afterEach(cleanup);

const context = { languagePair: 'EN-AR', modality: 'video_remote', durationMinutes: 45, checklist: [] };

describe('PreparationSuggestions', () => {
  it('requires an explicit action before saving a suggestion', async () => {
    const onAdd = vi.fn().mockResolvedValue(true);
    render(<PreparationSuggestions context={context} saving={false} onAdd={onAdd} />);
    fireEvent.click(screen.getByRole('button', { name: /smart preparation suggestions/i }));
    expect(onAdd).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /add review en-ar terminology/i }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Added'));
    expect(onAdd).toHaveBeenCalledWith('Review EN-AR terminology');
  });

  it('shows a failure and allows retry', async () => {
    const onAdd = vi.fn().mockResolvedValue(false);
    render(<PreparationSuggestions context={context} saving={false} onAdd={onAdd} />);
    fireEvent.click(screen.getByRole('button', { name: /smart preparation suggestions/i }));
    fireEvent.click(screen.getByRole('button', { name: /add review en-ar terminology/i }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Could not add'));
    expect(screen.getByRole('button', { name: /add review en-ar terminology/i })).toHaveProperty('disabled', false);
  });
});
