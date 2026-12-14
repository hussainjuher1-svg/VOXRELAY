import { useRef, useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { useLocale } from '../context/hooks';
import { AssistantDock } from './AssistantSheet';
import './floating-assistant.css';

export function FloatingAssistant({ open: controlledOpen, onOpenChange, externalPrompt, onClearExternalPrompt }: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  externalPrompt?: string | null;
  onClearExternalPrompt?: () => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  return <>
    <button ref={trigger} className="floating-assistant-trigger" type="button" aria-expanded={open} aria-controls={open ? 'assistant-panel' : undefined}
      aria-label={open ? (isAr ? 'إغلاق مساعد VoxRelay' : 'Close VoxRelay assistant') : (isAr ? 'افتح مساعد VoxRelay' : 'Open VoxRelay assistant')}
      onClick={() => setOpen(!open)}>
      {open ? <X size={20} aria-hidden="true" /> : <MessageCircle size={20} aria-hidden="true" />}
      <span>{isAr ? 'اسأل VoxRelay' : 'Ask VoxRelay'}</span>
    </button>
    <AssistantDock open={open} onOpenChange={setOpen} externalPrompt={externalPrompt} onClearExternalPrompt={onClearExternalPrompt} returnFocusToRef={trigger} publicMode />
  </>;
}
