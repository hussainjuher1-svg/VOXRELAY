import { useEffect, useRef, useState } from 'react';
import { LumaAvatar, type LumaMood } from './luma/LumaAvatar';
import { LumaSanctuary } from './luma/LumaSanctuary';
import './luma/luma.css';

/**
 * Luma floating entry point: the `Ask Luma` porcelain pill (fixed bottom-right)
 * opens and closes the Editorial Chat Sanctuary. Keyboard parity with the
 * legacy helper is preserved: Cmd/Ctrl+/ toggles, Escape closes.
 */
export function FloatingAssistant({ open: controlledOpen, onOpenChange, externalPrompt, onClearExternalPrompt }: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  externalPrompt?: string | null;
  onClearExternalPrompt?: () => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [mood, setMood] = useState<LumaMood>('idle');
  const [motionPaused, setMotionPaused] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  useEffect(() => {
    const onMotionEvent = (event: Event) => {
      setMotionPaused((event as CustomEvent<{ paused: boolean }>).detail?.paused ?? false);
    };
    window.addEventListener('voxrelay:motion-pause', onMotionEvent);
    return () => window.removeEventListener('voxrelay:motion-pause', onMotionEvent);
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === '/') {
        e.preventDefault();
        setOpen(!open);
      } else if (e.key === 'Escape' && open) {
        e.preventDefault();
        setOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen]);

  return (
    <>
      <button
        ref={trigger}
        className={`vrluma-launcher${open ? ' is-hidden' : ''}${motionPaused ? ' is-paused' : ''}`}
        type="button"
        aria-expanded={open}
        aria-controls={open ? 'luma-sanctuary' : undefined}
        aria-label={open ? 'Close Luma' : 'Open Luma'}
        onClick={() => setOpen(!open)}
      >
        <LumaAvatar mood={mood} size={38} float={false} />
        <span className="vrluma-launcher-label">Ask Luma</span>
      </button>
      <LumaSanctuary
        open={open}
        onOpenChange={setOpen}
        externalPrompt={externalPrompt}
        onClearExternalPrompt={onClearExternalPrompt}
        returnFocusToRef={trigger}
        mood={mood}
        onMoodChange={setMood}
      />
    </>
  );
}
