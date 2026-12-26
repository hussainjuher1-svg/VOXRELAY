import { useEffect, useRef, useState, type FormEvent } from 'react';

/**
 * Organization access request dialog.
 * Submits through the existing inquiry endpoint (/api/contact, same payload the
 * Contact page uses). Close paths: Cancel, backdrop click, Escape. On success the
 * parent closes the dialog and confirms with a toast; failures stay inline.
 */
export function OrgAccessModal({ open, onClose, onSuccess }: {
  open: boolean;
  onClose: () => void;
  onSuccess: (organizationName: string) => void;
}) {
  const [organization, setOrganization] = useState('');
  const [email, setEmail] = useState('');
  const [seats, setSeats] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const previouslyFocused = useRef<Element | null>(null);

  useEffect(() => {
    if (!open) return;
    previouslyFocused.current = document.activeElement;
    const focusTimer = window.setTimeout(() => firstFieldRef.current?.focus(), 30);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      if (previouslyFocused.current instanceof HTMLElement) previouslyFocused.current.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: '',
          email,
          audience: 'organization',
          organization,
          country: '',
          languages: '',
          message: `Organization access request — Estimated seats: ${seats}`,
          website: '',
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || 'Please check your submission and try again.');
        return;
      }
      const name = organization.trim();
      setOrganization('');
      setEmail('');
      setSeats('');
      onSuccess(name);
    } catch {
      setError('Unable to submit request right now. Please try again in a moment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    // Backdrop click-to-close is the specified dismissal gesture; the dialog
    // itself is interactive (role="dialog") and also closes via Cancel/Escape.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      className="vi-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="orgModalTitle"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="vi-modal-card">
        <h2 id="orgModalTitle" className="vi-modal-h">Request organization access</h2>
        <p className="vi-modal-sub">Provision shared terminology packs, team availability rules, and zero-PHI workspaces for your roster.</p>
        <form onSubmit={handleSubmit}>
          <label className="vi-field-lbl" htmlFor="orgName">Organization or clinic name</label>
          <input
            ref={firstFieldRef}
            className="vi-field-input"
            id="orgName"
            type="text"
            required
            value={organization}
            onChange={(event) => setOrganization(event.target.value)}
            placeholder="e.g. St. Jude Language Access"
          />
          <label className="vi-field-lbl" htmlFor="orgEmail">Work email</label>
          <input
            className="vi-field-input"
            id="orgEmail"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="director@organization.org"
          />
          <label className="vi-field-lbl" htmlFor="orgSeats">Estimated interpreter seats</label>
          <input
            className="vi-field-input"
            id="orgSeats"
            type="text"
            required
            value={seats}
            onChange={(event) => setSeats(event.target.value)}
            placeholder="e.g. 25–50 interpreters"
          />
          {error && <p className="vi-modal-error" role="alert">{error}</p>}
          <div className="vi-modal-actions">
            <button type="button" className="vi-btn-secondary" onClick={onClose} disabled={submitting}>Cancel</button>
            <button type="submit" className="vi-btn-primary" disabled={submitting}>
              {submitting ? 'Sending…' : 'Send request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
