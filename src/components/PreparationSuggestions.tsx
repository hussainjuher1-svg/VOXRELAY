import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { getPreparationSuggestions, type PreparationContext } from '../lib/preparationSuggestions';
import './preparation-suggestions.css';

export function PreparationSuggestions({ context, saving, onAdd }: {
  context: PreparationContext;
  saving: boolean;
  onAdd: (label: string) => Promise<boolean>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const suggestions = getPreparationSuggestions(context);

  async function add(label: string) {
    if (pending || saving) return;
    setPending(label);
    setMessage('');
    try {
      const ok = await onAdd(label);
      setMessage(ok ? 'Added to your checklist.' : 'Could not add the item. Refresh and try again.');
    } catch {
      setMessage('Could not add the item. Please try again.');
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="prep-suggestions">
      <button type="button" className="prep-suggestions-toggle" aria-expanded={expanded}
        onClick={() => setExpanded(value => !value)}>
        <Sparkles size={16} aria-hidden="true" />
        <span>Smart preparation suggestions</span>
        <span aria-hidden="true">{expanded ? '−' : '+'}</span>
      </button>
      {expanded && (
        <div className="prep-suggestions-content">
          <p>Suggestions use assignment details. Review each item before adding it.</p>
          {suggestions.length === 0 ? <p>No more suggestions available for this checklist.</p> : (
            <ul>
              {suggestions.map(item => (
                <li key={item.id}>
                  <div><strong>{item.label}</strong><small>{item.reason}</small></div>
                  <button type="button" disabled={saving || pending !== null}
                    onClick={() => void add(item.label)} aria-label={`Add ${item.label}`}>
                    {pending === item.label ? 'Adding…' : 'Add'}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p role="status" aria-live="polite">{message}</p>
        </div>
      )}
    </div>
  );
}
