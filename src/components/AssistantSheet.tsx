import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, ExternalLink } from 'lucide-react';
import { useAuth, useLocale } from '../context/hooks';
import { BrandMark } from './BrandLogo';
import { Button } from './ui/Button';
import { Badge } from './ui/Primitives';
import '../workspace.css';

interface Citation {
  id: string;
  title: string;
  route?: string;
  href?: string;
}

interface ProposedTerm {
  label: string;
  target_term: string;
  notes?: string;
}

function renderInlineFormatted(text: string) {
  const parts = text.split(/(\[[^\]]+\]\(\/[^\s)]+\)|\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    const linkMatch = part.match(/^\[([^\]]+)\]\((\/[^\s)]+)\)$/);
    if (linkMatch) {
      return (
        <Link key={idx} to={linkMatch[2]} className="assistant-inline-link">
          {linkMatch[1]}
        </Link>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="assistant-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

export function AssistantFormattedBody({ text, revealing = false }: { text: string; revealing?: boolean }) {
  const lines = text.split('\n');
  const blocks: Array<
    | { type: 'heading'; text: string }
    | { type: 'callout'; text: string }
    | { type: 'divider' }
    | { type: 'list'; ordered?: boolean; items: string[] }
    | { type: 'para'; text: string }
    | { type: 'table'; header: string[]; rows: string[][] }
  > = [];
  const cells = (line: string) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
  const isDivider = (line: string) => line.includes('|') && cells(line).every((cell) => /^:?-{3,}:?$/.test(cell));

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.includes('|') && i + 1 < lines.length && isDivider(lines[i + 1])) {
      const header = cells(line);
      const divider = cells(lines[i + 1]);
      if (header.length === divider.length && header.length > 1) {
        const rows: string[][] = [];
        i += 2;
        while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim()) {
          const row = cells(lines[i]);
          rows.push(header.map((_, index) => row[index] || ''));
          i++;
        }
        i--;
        blocks.push({ type: 'table', header, rows });
        continue;
      }
    }
    if (!line) continue;
    if (/^-{3,}$/.test(line)) {
      blocks.push({ type: 'divider' });
      continue;
    }
    if (line.startsWith('> ')) {
      const quoteText = line.replace(/^>\s+/, '');
      const prev = blocks[blocks.length - 1];
      if (prev && prev.type === 'callout') prev.text = `${prev.text} ${quoteText}`;
      else blocks.push({ type: 'callout', text: quoteText });
      continue;
    }
    if (line.startsWith('### ') || line.startsWith('## ')) {
      blocks.push({ type: 'heading', text: line.replace(/^#{2,3}\s+/, '') });
    } else if (/^[-•*]\s+/.test(line)) {
      const content = line.replace(/^[-•*]\s+/, '');
      const prev = blocks[blocks.length - 1];
      if (prev && prev.type === 'list' && !prev.ordered) prev.items.push(content);
      else blocks.push({ type: 'list', ordered: false, items: [content] });
    } else if (/^\d+[.)]\s+/.test(line)) {
      const content = line.replace(/^\d+[.)]\s+/, '');
      const prev = blocks[blocks.length - 1];
      if (prev && prev.type === 'list' && prev.ordered) prev.items.push(content);
      else blocks.push({ type: 'list', ordered: true, items: [content] });
    } else {
      blocks.push({ type: 'para', text: line });
    }
  }

  return (
    <div className="assistant-msg-rich">
      {blocks.map((b, i) => {
        const isLastBlock = i === blocks.length - 1;
        if (b.type === 'table') {
          return (
            // A focusable scroll region lets keyboard users reach wide tables.
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            <div key={i} className="assistant-table-wrap" role="region" aria-label="Table" tabIndex={0}>
              <table className="assistant-table">
                <thead><tr>{b.header.map((cell, j) => <th key={j} scope="col">{renderInlineFormatted(cell)}</th>)}</tr></thead>
                <tbody>{b.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, j) => <td key={j}>{renderInlineFormatted(cell)}</td>)}</tr>)}</tbody>
              </table>
            </div>
          );
        }
        if (b.type === 'divider') {
          return <hr key={i} className="assistant-msg-divider" />;
        }
        if (b.type === 'callout') {
          return (
            <blockquote key={i} className="assistant-msg-callout">
              {renderInlineFormatted(b.text)}
              {revealing && isLastBlock ? <span className="assistant-stream-caret" aria-hidden="true" /> : null}
            </blockquote>
          );
        }
        if (b.type === 'heading') {
          return (
            <h4 key={i} className="assistant-msg-heading">
              {renderInlineFormatted(b.text)}
              {revealing && isLastBlock ? <span className="assistant-stream-caret" aria-hidden="true" /> : null}
            </h4>
          );
        }
        if (b.type === 'list') {
          const Tag = b.ordered ? 'ol' : 'ul';
          return (
            <Tag key={i} className={`assistant-msg-list${b.ordered ? ' assistant-msg-list--ordered' : ''}`}>
              {b.items.map((item, j) => (
                <li key={j}>
                  {renderInlineFormatted(item)}
                  {revealing && isLastBlock && j === b.items.length - 1 ? (
                    <span className="assistant-stream-caret" aria-hidden="true" />
                  ) : null}
                </li>
              ))}
            </Tag>
          );
        }
        return (
          <p key={i} className="assistant-msg-text">
            {renderInlineFormatted(b.text)}
            {revealing && isLastBlock ? <span className="assistant-stream-caret" aria-hidden="true" /> : null}
          </p>
        );
      })}
    </div>
  );
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  mode: 'ask' | 'research';
  text: string;
  navTo?: string;
  thoughtSteps?: string[];
  thoughtDurationMs?: number;
  citations?: Citation[];
  escalate?: boolean;
  showFaqChips?: boolean;
  redactedCount?: number;
  proposedTerms?: ProposedTerm[];
  feedback?: 'up' | 'down' | null;
}

function AssistantThinking({ isAr, steps }: { isAr: boolean; steps: string[] }) {
  const defaultPhases = useMemo(
    () =>
      isAr
        ? ['فهم الطلب وسياق المحادثة…', 'التحقق من مسارات VOXRELAY والصلاحيات…', 'صياغة إجابة منظمة وواضحة…']
        : ['Understanding intent & context…', 'Checking VoxRelay routes & auth state…', 'Structuring a clear reply…'],
    [isAr],
  );
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const timerTick = window.setInterval(() => {
      setElapsedMs(Date.now() - start);
    }, 100);
    const phaseTick = window.setInterval(() => {
      setPhaseIdx((prev) => Math.min(prev + 1, defaultPhases.length - 1));
    }, 750);
    return () => {
      window.clearInterval(timerTick);
      window.clearInterval(phaseTick);
    };
  }, [defaultPhases.length]);

  const visibleSteps = steps.length > 0 ? steps : defaultPhases.slice(0, phaseIdx + 1);
  const activeText = visibleSteps[visibleSteps.length - 1] || defaultPhases[0];
  const elapsedLabel = `${(elapsedMs / 1000).toFixed(1)}s`;

  return (
    <div className="assistant-thinking-card" role="status" aria-live="polite" aria-label={`Thinking: ${activeText}`}>
      <div className="assistant-thinking-head">
        <div className="assistant-thinking-title-wrap">
          <span className="assistant-thinking-orb" aria-hidden="true">
            <span className="assistant-thinking-orb-aura" />
            <svg className="assistant-thinking-orb-svg" viewBox="0 0 32 32" fill="none">
              <circle
                className="assistant-thinking-halo"
                cx="16"
                cy="16"
                r="13"
                stroke="#C24C2E"
                strokeOpacity="0.35"
                strokeWidth="1.4"
                strokeDasharray="18 8 6 8"
                strokeLinecap="round"
              />
              <g className="assistant-thinking-star">
                <path
                  d="M16 4.5L17.95 13.05L26.5 16L17.95 18.95L16 27.5L14.05 18.95L5.5 16L14.05 13.05L16 4.5Z"
                  fill="#C24C2E"
                />
                <path
                  d="M16 8.5L17.2 14.2L22.8 16L17.2 17.8L16 23.5L14.8 17.8L9.2 16L14.8 14.2L16 8.5Z"
                  fill="#F3A261"
                  fillOpacity="0.72"
                />
              </g>
            </svg>
          </span>
          <span key={activeText} className="assistant-thinking-label">
            {activeText}
          </span>
        </div>
        <span className="assistant-thinking-timer" aria-hidden="true">
          {elapsedLabel}
        </span>
      </div>

      <div className="assistant-thinking-trace" aria-hidden="true">
        {visibleSteps.map((step, idx) => {
          const isCurrent = idx === visibleSteps.length - 1;
          return (
            <div
              key={`${idx}-${step}`}
              className={`assistant-thinking-trace-item ${isCurrent ? 'is-active' : 'is-done'}`}
            >
              <span className="assistant-thinking-trace-dot" />
              <span>{step}</span>
            </div>
          );
        })}
      </div>

      <div className="assistant-thinking-skeleton" aria-hidden="true">
        <span className="assistant-thinking-skel-line" />
        <span className="assistant-thinking-skel-line" />
        <span className="assistant-thinking-skel-line" />
      </div>
    </div>
  );
}

function ThoughtSummaryPill({
  steps,
  durationMs,
  isAr,
}: {
  steps?: string[];
  durationMs?: number;
  isAr: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  if (!steps || steps.length === 0 || !durationMs) return null;
  const secs = Math.max(0.2, durationMs / 1000).toFixed(1);

  return (
    <div className="assistant-thought-summary">
      <button
        type="button"
        className="assistant-thought-toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
      >
        {expanded ? <ChevronDown size={12} aria-hidden="true" /> : <ChevronRight size={12} aria-hidden="true" />}
        <span>{isAr ? `فكّر لمدة ${secs} ث` : `Thought for ${secs}s`}</span>
      </button>
      {expanded && (
        <ul className="assistant-thought-steps">
          {steps.map((s, idx) => (
            <li key={`${idx}-${s}`}>{s}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AssistantTrigger({
  open,
  onToggle,
  streaming = false,
  buttonRef,
  variant = 'header',
}: {
  open: boolean;
  onToggle: () => void;
  streaming?: boolean;
  buttonRef?: React.RefObject<HTMLButtonElement | null>;
  variant?: 'header' | 'sidebar';
}) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const isBn = locale === 'bn';

  return (
    <button
      ref={buttonRef}
      type="button"
      className={variant === 'sidebar' ? 'sidebar-assistant-btn' : 'hdr-assistant-btn'}
      aria-expanded={open}
      aria-controls={open ? 'assistant-panel' : undefined}
      aria-label={isAr ? 'مساعد العمل' : isBn ? 'কর্মক্ষেত্র সহকারী' : 'Work assistant'}
      title={isAr ? 'مساعد العمل (Cmd+/)' : isBn ? 'কর্মক্ষেত্র সহকারী (Cmd+/)' : 'Work assistant (Cmd+/)'}
      onClick={onToggle}
    >
      <span className="vox-border-beam-glow vox-border-beam-glow--pill vox-border-beam-glow--always" aria-hidden="true" />
      <span className="vox-border-beam vox-border-beam--pill vox-border-beam--always" aria-hidden="true" />
      <BrandMark size={16} pulsing={streaming} />
      <span>{isAr ? 'المساعد' : isBn ? 'সহকারী' : 'Assistant'}</span>
    </button>
  );
}

export function AssistantDock({
  open,
  onOpenChange,
  returnFocusToRef,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  returnFocusToRef?: React.RefObject<HTMLButtonElement | null>;
}) {
  const { locale } = useLocale();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { session } = useAuth();
  const isAr = locale === 'ar';
  const navTimerRef = useRef<number | null>(null);
  const revealTimerRef = useRef<number | null>(null);
  const [revealingId, setRevealingId] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (navTimerRef.current) window.clearTimeout(navTimerRef.current);
      if (revealTimerRef.current) window.clearInterval(revealTimerRef.current);
    };
  }, []);

  const [mode, setMode] = useState<'ask' | 'research'>('ask');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const messagesRef = useRef<ChatMessage[]>([]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  const [streaming, setStreaming] = useState(false);
  const [activeSteps, setActiveSteps] = useState<string[]>([]);
  const [savedTerms, setSavedTerms] = useState<Record<string, boolean>>({});
  const [escalatedMsgId, setEscalatedMsgId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  const faqChips = useMemo(
    () =>
      isAr
        ? [
            'كيف يعمل الجدول واستيراد .ics؟',
            'كيف تعمل الخصوصية وعدم التسجيل؟',
            'ما هي مستويات T0–T3 التشغيلية؟',
            'كيف أقوم بفحص الجهاز؟',
          ]
        : [
            'How does scheduling & .ics import work?',
            'How does zero recording & privacy work?',
            'What are T0–T3 operational tiers?',
            'How do I run a device check?',
          ],
    [isAr],
  );

  const researchSuggestions = useMemo(
    () =>
      isAr
        ? ['تحضير مصطلحات عيادة قلب', 'تحضير مصطلحات جلسة قانونية', 'تحضير جلسة فيديو عن بُعد']
        : ['Cardiology intake prep brief', 'Administrative hearing legal prep', 'Remote video audio VRI setup'],
    [isAr]
  );

  useEffect(() => {
    if (messages.length > 0) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming]);

  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(timer);
    } else if (wasOpen.current) {
      wasOpen.current = false;
      returnFocusToRef?.current?.focus();
    }
  }, [open, returnFocusToRef]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === '/') {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === 'Escape' && open) {
        e.preventDefault();
        onOpenChange(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  const sendQuestion = useCallback(
    async (questionText: string, overrideMode?: 'ask' | 'research') => {
      const q = questionText.trim();
      if (!q || streaming) return;
      const runMode = overrideMode || mode;
      const userId = `u-${Date.now()}`;
      const assistantId = `a-${Date.now()}`;
      const priorHistory = messagesRef.current
        .filter((m) => m.text && m.text.trim().length > 0 && !m.showFaqChips)
        .slice(-10)
        .map((m) => ({
          role: m.role,
          text: m.text.trim().slice(0, 1100),
        }));

      setMessages((prev) => [
        ...prev,
        { id: userId, role: 'user', mode: runMode, text: q },
        { id: assistantId, role: 'assistant', mode: runMode, text: '' },
      ]);
      setInput('');
      setStreaming(true);
      setActiveSteps([]);

      if (navTimerRef.current) {
        window.clearTimeout(navTimerRef.current);
        navTimerRef.current = null;
      }
      if (revealTimerRef.current) {
        window.clearInterval(revealTimerRef.current);
        revealTimerRef.current = null;
      }
      setRevealingId(null);

      const thinkStartedAt = Date.now();
      const collectedSteps: string[] = [];

      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        };
        if (session?.access_token) {
          headers.Authorization = `Bearer ${session.access_token}`;
        }
        const res = await fetch('/api/assistant', {
          method: 'POST',
          credentials: 'same-origin',
          headers,
          body: JSON.stringify({
            question: q,
            mode: runMode,
            locale,
            route: pathname,
            ...(priorHistory.length > 0 ? { history: priorHistory } : {}),
          }),
        });

        if (!res.ok || !res.body) {
          throw new Error('Assistant request failed');
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let streamedAnswer = '';
        let publicError = false;
        let pendingNavTo: string | null = null;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';
          for (const frame of frames) {
            const line = frame.trim();
            if (!line.startsWith('data:')) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;
            const evt = JSON.parse(jsonStr);
            if (evt.type === 'step') {
              if (typeof evt.label === 'string' && evt.label) collectedSteps.push(evt.label);
              setActiveSteps((prev) => [...prev, evt.label]);
            } else if (evt.type === 'delta') {
              streamedAnswer += evt.text;
            } else if (evt.type === 'navigate' && typeof evt.to === 'string' && evt.to.startsWith('/') && !evt.to.startsWith('//')) {
              pendingNavTo = evt.to;
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, navTo: evt.to } : m))
              );
            } else if (evt.type === 'citations') {
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, citations: evt.items || [] } : m))
              );
            } else if (evt.type === 'proposed_terms') {
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, proposedTerms: evt.terms || [] } : m))
              );
            } else if (evt.type === 'offer_ticket') {
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, escalate: true } : m))
              );
            } else if (evt.type === 'quick_chips') {
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, showFaqChips: true } : m))
              );
            } else if (evt.type === 'error') {
              publicError = true;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, text: m.text || evt.message || 'Unable to process request.' } : m
                )
              );
            } else if (evt.type === 'done') {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        citations: evt.citations || m.citations || [],
                        escalate: Boolean(evt.escalate || m.escalate),
                        redactedCount: evt.redactedCount || m.redactedCount || 0,
                        proposedTerms: evt.proposedTerms || m.proposedTerms || [],
                      }
                    : m
                )
              );
            }
          }
        }
        const thoughtDurationMs = Date.now() - thinkStartedAt;
        if (!publicError) {
          const finalText = streamedAnswer;

          const schedulePendingNav = () => {
            if (!pendingNavTo) return;
            const targetRoute = pendingNavTo;
            navTimerRef.current = window.setTimeout(() => {
              navigate(targetRoute);
              onOpenChange(false);
              navTimerRef.current = null;
            }, 520);
          };

          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    thoughtSteps: collectedSteps.length > 0 ? collectedSteps : undefined,
                    thoughtDurationMs: collectedSteps.length > 0 ? thoughtDurationMs : undefined,
                  }
                : m,
            ),
          );

          const prefersReduced =
            typeof window !== 'undefined' &&
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;

          if (prefersReduced || finalText.length <= 16) {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, text: finalText } : m)),
            );
            schedulePendingNav();
          } else {
            const tokens = finalText.match(/\S+\s*/g) || [finalText];
            let cursor = 0;
            const stepSize = Math.max(1, Math.ceil(tokens.length / 28));
            setRevealingId(assistantId);
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, text: tokens.slice(0, stepSize).join('') } : m)),
            );
            cursor = stepSize;
            revealTimerRef.current = window.setInterval(() => {
              cursor = Math.min(tokens.length, cursor + stepSize);
              const partial = tokens.slice(0, cursor).join('');
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, text: partial } : m)),
              );
              if (cursor >= tokens.length) {
                if (revealTimerRef.current) {
                  window.clearInterval(revealTimerRef.current);
                  revealTimerRef.current = null;
                }
                setRevealingId(null);
                schedulePendingNav();
              }
            }, 22);
          }
        }
      } catch {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  text: isAr
                    ? 'تعذر الاتصال بالمساعد حالياً. يمكنك فتح تذكرة دعم بشري مباشرة.'
                    : 'Unable to reach the assistant right now. You can open a human support ticket directly.',
                  escalate: true,
                }
              : m
          )
        );
      } finally {
        setStreaming(false);
        setActiveSteps([]);
      }
    },
    [isAr, locale, mode, navigate, onOpenChange, pathname, session, streaming]
  );

  async function submitFeedback(msgId: string, vote: 'up' | 'down') {
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, feedback: vote } : m)));
    try {
      await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'feedback', messageId: msgId, vote, route: pathname }),
      });
    } catch {
      // non-blocking
    }
  }

  async function saveTerm(term: ProposedTerm) {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
      const res = await fetch('/api/terms', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          label: term.label,
          target_term: term.target_term,
          notes: term.notes || 'Added from Research Prep',
          source_lang: 'en',
          target_lang: 'ar',
        }),
      });
      if (res.ok) {
        setSavedTerms((prev) => ({ ...prev, [term.label]: true }));
      }
    } catch {
      // ignore if signed out
    }
  }

  async function escalateToHuman(msg: ChatMessage) {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
      const res = await fetch('/api/support', {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({
          category: 'boundary_escalation',
          subject: isAr ? 'تصعيد من مساعد العمل' : 'Work Assistant escalation',
          body: msg.text.slice(0, 600),
          route: pathname,
        }),
      });
      if (res.ok) {
        setEscalatedMsgId(msg.id);
      }
    } catch {
      // fallback link still available
    }
  }

  if (!open) return null;

  return (
    <aside
      id="assistant-panel"
      className="assistant-drawer"
      role="dialog"
      aria-modal="false"
      aria-label={isAr ? 'مساعد VOXRELAY' : 'VOXRELAY Work Assistant'}
    >
      <div className="assistant-drawer-head">
        <div className="assistant-drawer-title">
          <span className="assistant-heading-copy">
            <span className="assistant-title-row">
              <BrandMark size={18} pulsing={streaming} />
              <strong>{isAr ? 'مساعد العمل' : 'Work assistant'}</strong>
            </span>
            <span className="assistant-drawer-sub">
              {isAr ? 'قاعدة المعرفة الموثقة · بدون تسجيل' : 'Grounded KB · zero recording'}
            </span>
          </span>
        </div>
        <div className="assistant-header-actions">
        <button
          type="button"
          className="assistant-close"
          aria-label={isAr ? 'إغلاق المساعد' : 'Close assistant'}
          onClick={() => onOpenChange(false)}
        >
          ×
        </button>
        </div>
      </div>

      <div className="assistant-mode-bar" role="tablist" aria-label={isAr ? 'وضع المساعد' : 'Assistant mode'}>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'ask'}
          className={mode === 'ask' ? 'is-active' : ''}
          onClick={() => setMode('ask')}
        >
          {isAr ? 'سؤال موثق' : 'Ask KB'}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'research'}
          className={mode === 'research' ? 'is-active' : ''}
          onClick={() => setMode('research')}
        >
          {isAr ? 'بحث تحضيري' : 'Research Prep'}
        </button>
      </div>

      <div className="assistant-messages" aria-live="polite" aria-relevant="additions text">
        {messages.length === 0 ? (
          <div className="assistant-empty">
            <p className="assistant-greeting">
              {mode === 'research'
                ? isAr
                  ? 'أدخل موضوع الجلسة أو اختر موضوعاً أدناه لتحضير قائمة مصطلحات.'
                  : 'Enter a session domain or pick a topic below to generate a grounded terminology prep brief.'
                : isAr
                  ? 'مرحباً! اسأل عن الجدولة واستيراد .ics، الخصوصية وعدم التسجيل، فحص الجهاز، أو مستويات T0–T3.'
                  : 'Hi! Ask about scheduling & .ics import, zero-recording privacy, device checks, or T0–T3 operational tiers.'}
            </p>
            <div className="assistant-chips">
              {(mode === 'research' ? researchSuggestions : faqChips).map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className="assistant-chip"
                  onClick={() => {
                    void sendQuestion(chip, mode);
                  }}
                >
                  <span>{chip}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isLast = idx === messages.length - 1;
            const isTyping = msg.role === 'assistant' && streaming && isLast && !msg.text;
            return (
              <div key={msg.id} className={`assistant-msg assistant-msg--${msg.role}`}>
                <div className="assistant-msg-meta">
                  <span>{msg.role === 'user' ? (isAr ? 'أنت' : 'You') : 'VOXRELAY'}</span>
                  {msg.redactedCount ? (
                    <Badge tone="amber">
                      {isAr ? `تم تنقيح ${msg.redactedCount}` : `${msg.redactedCount} PII redacted`}
                    </Badge>
                  ) : null}
                </div>
                {isTyping ? (
                  <AssistantThinking isAr={isAr} steps={activeSteps} />
                ) : (
                  <>
                    {msg.role === 'assistant' && !msg.showFaqChips ? (
                      <ThoughtSummaryPill steps={msg.thoughtSteps} durationMs={msg.thoughtDurationMs} isAr={isAr} />
                    ) : null}
                    <AssistantFormattedBody text={msg.text} revealing={revealingId === msg.id} />
                    {msg.navTo ? (
                      <Link
                        to={msg.navTo}
                        className="assistant-nav-badge"
                        onClick={() => onOpenChange(false)}
                      >
                        <ExternalLink size={12} aria-hidden="true" />
                        <span>
                          {isAr ? `جارٍ الفتح: ${msg.navTo}` : `Opening ${msg.navTo}`}
                        </span>
                      </Link>
                    ) : null}
                  </>
                )}

                {msg.showFaqChips && (
                  <div className="assistant-chips" style={{ marginTop: 4 }}>
                    {faqChips.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        className="assistant-chip"
                        onClick={() => {
                          setMode('ask');
                          void sendQuestion(chip, 'ask');
                        }}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}

                {msg.citations && msg.citations.length > 0 && (
                  <div className="assistant-citations">
                    {msg.citations.map((c) => (
                      <Link key={c.id} to={c.href || c.route || '/faq'} className="assistant-citation-chip">
                        [{c.id}] {c.title}
                      </Link>
                    ))}
                  </div>
                )}

                {msg.proposedTerms && msg.proposedTerms.length > 0 && (
                  <div className="assistant-proposed-terms">
                    <p className="assistant-proposed-label">
                      {isAr ? 'مصطلحات مقترحة للحفظ (بموافقتك):' : 'Suggested terms (confirm to save):'}
                    </p>
                    {msg.proposedTerms.map((term) => (
                      <div key={term.label} className="assistant-term-row">
                        <span>
                          <strong>{term.label}</strong> — {term.target_term}
                        </span>
                        <Button
                          size="sm"
                          variant={savedTerms[term.label] ? 'secondary' : 'primary'}
                          disabled={Boolean(savedTerms[term.label])}
                          onClick={() => void saveTerm(term)}
                        >
                          {savedTerms[term.label]
                            ? isAr
                              ? 'محفوظ'
                              : 'Saved'
                            : isAr
                              ? 'حفظ'
                              : 'Save'}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                {msg.role === 'assistant' && msg.text && !msg.showFaqChips && (
                  <div className="assistant-msg-actions">
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(msg.text)}
                    >
                      {isAr ? 'نسخ' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      aria-pressed={msg.feedback === 'up'}
                      onClick={() => void submitFeedback(msg.id, 'up')}
                    >
                      {isAr ? 'مفيد' : 'Helpful'}
                    </button>
                    <button
                      type="button"
                      aria-pressed={msg.feedback === 'down'}
                      onClick={() => void submitFeedback(msg.id, 'down')}
                    >
                      {isAr ? 'غير كافٍ' : 'Needs work'}
                    </button>
                    {msg.escalate && (
                      <button
                        type="button"
                        className="is-escalate"
                        onClick={() => void escalateToHuman(msg)}
                      >
                        {escalatedMsgId === msg.id
                          ? isAr
                            ? 'تم فتح تذكرة'
                            : 'Ticket opened'
                          : isAr
                            ? 'إحالة لدعم بشري'
                            : 'Human support'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
        {streaming && activeSteps.length > 0 && (
          <div className="assistant-steps" aria-live="polite">
            {activeSteps.map((s) => (
              <div key={s} className="assistant-step-line">
                {s}
              </div>
            ))}
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="assistant-internal-composer">
        <form
          className="assistant-form"
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(input);
          }}
        >
          <input
            ref={inputRef}
            type="text"
            dir="auto"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void sendQuestion(input);
              }
            }}
            placeholder={mode === 'research' ? (isAr ? 'أدخل موضوع الجلسة لتحضير قائمة...' : 'Session topic for a prep brief...') : (isAr ? 'اكتب سؤالك هنا...' : 'Ask about scheduling, privacy, or prep...')}
            aria-label={isAr ? 'رسالة المساعد' : 'Assistant message'}
          />
          <button
            type="submit"
            className="assistant-send-btn"
            disabled={streaming || !input.trim()}
          >
            {streaming ? (isAr ? 'جارٍ...' : 'Sending') : isAr ? 'إرسال' : 'Send'}
          </button>
        </form>
      </div>
    </aside>
  );
}
