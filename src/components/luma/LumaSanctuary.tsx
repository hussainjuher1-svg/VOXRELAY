import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUp, Check, Copy, Mic, X } from 'lucide-react';
import { useAuth, useLocale } from '../../context/hooks';
import { publicAssistantReply } from '../publicAssistantReply';
import { LumaAvatar, type LumaMood } from './LumaAvatar';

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

interface LumaMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  citations?: Citation[];
  escalate?: boolean;
  proposedTerms?: ProposedTerm[];
  navTo?: string;
}

const STARTER_CHIPS = [
  'Stage ES ↔ EN cardiology glossary',
  'Run a silent mic check',
  'Quiet close & wipe scratchpad',
] as const;

const HAPPY_MS = 2200;

/** Split a plain answer into a concise editorial heading + structured prose body. */
function splitEditorial(text: string): { heading: string; prose: string } {
  const trimmed = text.trim();
  if (!trimmed) return { heading: '', prose: '' };
  const lines = trimmed.split('\n');
  const firstLine = lines[0].trim();

  // Explicit markdown heading line -> split cleanly from body.
  if (/^#{2,4}\s+/.test(firstLine)) {
    return {
      heading: firstLine.replace(/^#{2,4}\s+/, '').trim(),
      prose: lines.slice(1).join('\n').trim(),
    };
  }

  // Multi-line or structured answers (lists, code blocks, callouts, tables):
  // keep everything in prose unless the first line is a short standalone title.
  const hasStructure = /(^|\n)\s*([-•*]\s+|\d+[.)]\s+|```|>\s*|\|)/.test(trimmed) || /\s[-•*]\s+\*\*/.test(trimmed);
  if (hasStructure) {
    const firstIsPlainShort =
      lines.length > 1 &&
      firstLine.length <= 76 &&
      !/^([-•*]\s+|\d+[.)]\s+|```|>\s*|\|)/.test(firstLine);
    if (firstIsPlainShort) {
      return { heading: firstLine, prose: lines.slice(1).join('\n').trim() };
    }
    return { heading: '', prose: trimmed };
  }

  // Single short sentence -> crisp heading only.
  const sentence = trimmed.slice(0, 96).match(/^[\s\S]{2,76}?[.!?](?=\s|$)/);
  if (sentence) {
    const heading = sentence[0].trim();
    const prose = trimmed.slice(sentence[0].length).trim();
    return { heading, prose };
  }
  if (trimmed.length <= 80) {
    return { heading: trimmed, prose: '' };
  }
  return { heading: '', prose: trimmed };
}

function CodeExtractBlock({ code, language }: { code: string; language?: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  };
  return (
    <div className="vrluma-code-card">
      <div className="vrluma-code-head">
        <span className="vrluma-code-lang">{language || 'extract'}</span>
        <button type="button" className="vrluma-code-copy" onClick={handleCopy} aria-label="Copy code block">
          {copied ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="vrluma-code-pre">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(\[[^\]]+\]\((?:https?:\/\/[^\s)]+|\/[^\s)]+)\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g);
  return parts.map((part, idx) => {
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)$/);
    if (linkMatch) {
      const href = linkMatch[2];
      if (href.startsWith('/')) {
        return (
          <Link key={idx} to={href} className="vrluma-inline-link">
            {renderInline(linkMatch[1])}
          </Link>
        );
      }
      try {
        const u = new URL(href);
        if (u.origin === window.location.origin || u.host.endsWith('vercel.app') || u.host.includes('voxrelay')) {
          return (
            <Link key={idx} to={`${u.pathname}${u.search}${u.hash}`} className="vrluma-inline-link">
              {renderInline(linkMatch[1])}
            </Link>
          );
        }
      } catch {
        /* fall through to the plain label below */
      }
      return <span key={idx}>{renderInline(linkMatch[1])}</span>;
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{renderInline(part.slice(2, -2))}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return <code key={idx}>{part.slice(1, -1)}</code>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx}>{renderInline(part.slice(1, -1))}</em>;
    }
    return part;
  });
}

function isTableRow(line: string): boolean {
  return /^\|.+\|$/.test(line.trim());
}

function isTableDivider(line: string): boolean {
  return /^\|[\s:-]+(?:\|[\s:-]+)+\|$/.test(line.trim());
}

function splitTableCells(line: string): string[] {
  return line.trim().slice(1, -1).split('|').map((c) => c.trim());
}

function renderProse(text: string): ReactNode {
  // Normalize accidental inline bold-label bullets ("...setup - **Session prep:**") outside code fences.
  const segments = text.split(/(```[\s\S]*?```)/g);
  const normalized = segments
    .map((seg) => (seg.startsWith('```') ? seg : seg.replace(/([^\n])\s+-\s+(?=\*\*[^*\n]+:\*\*)/g, '$1\n- ')))
    .join('');
  const lines = normalized.split('\n');
  const blocks: ReactNode[] = [];

  let i = 0;
  let keyCounter = 0;
  const nextKey = (prefix: string) => `${prefix}-${keyCounter++}`;

  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();

    if (!line) {
      i += 1;
      continue;
    }

    // Fenced code / extract block
    if (line.startsWith('```')) {
      const language = line.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push(<CodeExtractBlock key={nextKey('code')} code={codeLines.join('\n')} language={language} />);
      continue;
    }

    // Markdown table
    if (isTableRow(line) && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const headers = splitTableCells(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && isTableRow(lines[i])) {
        rows.push(splitTableCells(lines[i]));
        i += 1;
      }
      blocks.push(
        <div key={nextKey('tbl')} className="vrluma-table-wrap">
          <table>
            <thead>
              <tr>{headers.map((h, j) => <th key={j}>{renderInline(h)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r, rIdx) => (
                <tr key={rIdx}>{r.map((c, j) => <td key={j}>{renderInline(c)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(line)) {
      blocks.push(<hr key={nextKey('hr')} className="vrluma-divider" />);
      i += 1;
      continue;
    }

    // Headings
    if (/^#{2,4}\s+/.test(line)) {
      blocks.push(<h4 key={nextKey('h')}>{renderInline(line.replace(/^#{2,4}\s+/, ''))}</h4>);
      i += 1;
      continue;
    }

    // Blockquote / callout
    if (/^>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(<blockquote key={nextKey('q')}>{renderInline(quoteLines.join(' '))}</blockquote>);
      continue;
    }

    // Unordered list
    if (/^[-•*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-•*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-•*]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={nextKey('ul')} className="vrluma-list">
          {items.map((item, j) => <li key={j}>{renderInline(item)}</li>)}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol key={nextKey('ol')} className="vrluma-olist">
          {items.map((item, j) => <li key={j}>{renderInline(item)}</li>)}
        </ol>,
      );
      continue;
    }

    // Plain paragraph
    blocks.push(<p key={nextKey('p')}>{renderInline(line)}</p>);
    i += 1;
  }

  return <>{blocks}</>;
}

/**
 * Luma Chat Sanctuary — the editorial open state of the floating assistant.
 * Composer submission runs through the existing VoxRelay assistant handler
 * (`POST /api/assistant` SSE) with the public privacy semantics intact:
 * unauthenticated same-origin omission, KB-safe canned replies when no AI
 * provider answered (`publicAssistantReply`), citations, escalate-to-support
 * and safe navigate events. Mood transitions thinking → happy → idle follow
 * the reference; the mic toggle drives the `listening` mood.
 */
export function LumaSanctuary({
  open,
  onOpenChange,
  externalPrompt,
  onClearExternalPrompt,
  returnFocusToRef,
  mood,
  onMoodChange,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  externalPrompt?: string | null;
  onClearExternalPrompt?: () => void;
  returnFocusToRef?: React.RefObject<HTMLButtonElement | null>;
  mood: LumaMood;
  onMoodChange: (mood: LumaMood) => void;
}) {
  const { locale } = useLocale();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { session, isAuthenticated } = useAuth();
  const isAr = locale === 'ar';

  const [messages, setMessages] = useState<LumaMessage[]>([]);
  const messagesRef = useRef<LumaMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [thinkingSteps, setThinkingSteps] = useState<string[]>([]);
  const [motionPaused, setMotionPaused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<HTMLDivElement>(null);
  const navTimerRef = useRef<number | null>(null);
  const revealTimerRef = useRef<number | null>(null);
  const happyTimerRef = useRef<number | null>(null);
  const wasOpenRef = useRef(false);
  const moodRef = useRef(mood);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  useEffect(() => {
    const onMotionEvent = (event: Event) => {
      setMotionPaused((event as CustomEvent<{ paused: boolean }>).detail?.paused ?? false);
    };
    window.addEventListener('voxrelay:motion-pause', onMotionEvent);
    return () => window.removeEventListener('voxrelay:motion-pause', onMotionEvent);
  }, []);

  useEffect(() => {
    return () => {
      if (navTimerRef.current) window.clearTimeout(navTimerRef.current);
      if (revealTimerRef.current) window.clearInterval(revealTimerRef.current);
      if (happyTimerRef.current) window.clearTimeout(happyTimerRef.current);
    };
  }, []);

  const clearHappy = useCallback(() => {
    if (happyTimerRef.current) {
      window.clearTimeout(happyTimerRef.current);
      happyTimerRef.current = null;
    }
  }, []);

  const goHappy = useCallback(() => {
    clearHappy();
    onMoodChange('happy');
    happyTimerRef.current = window.setTimeout(() => {
      if (moodRef.current === 'happy') onMoodChange('idle');
    }, HAPPY_MS);
  }, [clearHappy, onMoodChange]);

  // Focus the composer on open; return focus to the launcher on close;
  // listening resets when the panel closes.
  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(timer);
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      if (moodRef.current === 'listening') onMoodChange('idle');
      returnFocusToRef?.current?.focus();
    }
  }, [open, onMoodChange, returnFocusToRef]);

  // Keep the newest turn in view.
  useEffect(() => {
    const el = streamRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  const sendQuestion = useCallback(
    async (questionText: string) => {
      const q = questionText.trim();
      if (!q || busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      setThinkingSteps([]);
      clearHappy();
      onMoodChange('thinking');

      const userId = `u-${Date.now()}`;
      const assistantId = `a-${Date.now()}`;
      const priorHistory = messagesRef.current
        .filter((m) => m.text && m.text.trim().length > 0)
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text.trim().slice(0, 1100) }));

      setMessages((prev) => [
        ...prev,
        { id: userId, role: 'user', text: q },
        { id: assistantId, role: 'assistant', text: '' },
      ]);
      setInput('');

      if (navTimerRef.current) {
        window.clearTimeout(navTimerRef.current);
        navTimerRef.current = null;
      }
      if (revealTimerRef.current) {
        window.clearInterval(revealTimerRef.current);
        revealTimerRef.current = null;
      }

      const finishBusy = () => {
        busyRef.current = false;
        setBusy(false);
      };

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
          credentials: isAuthenticated ? 'same-origin' : 'omit',
          headers,
          body: JSON.stringify({
            question: q,
            mode: 'ask',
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
        let publicUsedAi = false;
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
            if (evt.type === 'meta' && (evt.provider === 'gemini' || evt.provider === 'groq' || evt.direct === true)) {
              publicUsedAi = true;
            } else if (evt.type === 'step' && typeof evt.label === 'string' && evt.label.trim()) {
              const label = evt.label.trim();
              setThinkingSteps((prev) => (prev[prev.length - 1] === label ? prev : [...prev.slice(-2), label]));
            } else if (evt.type === 'delta') {
              streamedAnswer += evt.text;
            } else if (evt.type === 'navigate' && typeof evt.to === 'string' && evt.to.startsWith('/') && !evt.to.startsWith('//')) {
              pendingNavTo = evt.to;
              setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, navTo: evt.to } : m)));
            } else if (evt.type === 'citations') {
              setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, citations: evt.items || [] } : m)));
            } else if (evt.type === 'proposed_terms') {
              setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, proposedTerms: evt.terms || [] } : m)));
            } else if (evt.type === 'offer_ticket') {
              setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, escalate: true } : m)));
            } else if (evt.type === 'error') {
              publicError = true;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        text: isAr
                          ? 'تعذر الاتصال بالمساعد. يُرجى المحاولة مجدداً أو التواصل مع الدعم.'
                          : 'Unable to reach the assistant. Please try again or contact support.',
                        escalate: true,
                      }
                    : m,
                ),
              );
            } else if (evt.type === 'done') {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        citations: evt.citations || m.citations || [],
                        escalate: Boolean(evt.escalate || m.escalate),
                        proposedTerms: evt.proposedTerms || m.proposedTerms || [],
                      }
                    : m,
                ),
              );
            }
          }
        }

        if (publicError) {
          onMoodChange('idle');
          finishBusy();
          return;
        }

        const finalText = publicUsedAi ? streamedAnswer : publicAssistantReply(streamedAnswer, isAr);

        const schedulePendingNav = () => {
          if (!pendingNavTo) return;
          const targetRoute = pendingNavTo;
          navTimerRef.current = window.setTimeout(() => {
            navigate(targetRoute);
            onOpenChange(false);
            navTimerRef.current = null;
          }, 520);
        };

        const prefersReduced =
          typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        if (prefersReduced || finalText.length <= 16) {
          setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, text: finalText } : m)));
          schedulePendingNav();
          goHappy();
          finishBusy();
        } else {
          const tokens = finalText.match(/\S+\s*/g) || [finalText];
          const stepSize = Math.max(1, Math.ceil(tokens.length / 28));
          let cursor = stepSize;
          setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, text: tokens.slice(0, stepSize).join('') } : m)));
          revealTimerRef.current = window.setInterval(() => {
            cursor = Math.min(tokens.length, cursor + stepSize);
            const partial = tokens.slice(0, cursor).join('');
            setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, text: partial } : m)));
            if (cursor >= tokens.length) {
              if (revealTimerRef.current) {
                window.clearInterval(revealTimerRef.current);
                revealTimerRef.current = null;
              }
              schedulePendingNav();
              goHappy();
              finishBusy();
            }
          }, 22);
        }
      } catch {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  text: isAr
                    ? 'تعذر الاتصال بالمساعد. يُرجى المحاولة مجدداً أو التواصل مع الدعم.'
                    : 'Unable to reach the assistant right now. Please try again or contact us.',
                  escalate: true,
                }
              : m,
          ),
        );
        onMoodChange('idle');
        finishBusy();
      }
    },
    [clearHappy, goHappy, isAr, isAuthenticated, locale, navigate, onMoodChange, onOpenChange, pathname, session],
  );

  // Deep-link prompt (e.g. /?assistant=q from the FAQ page): open + ask.
  useEffect(() => {
    if (!open || !externalPrompt) return;
    const promptToSend = externalPrompt;
    onClearExternalPrompt?.();
    const timer = window.setTimeout(() => {
      void sendQuestion(promptToSend);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [externalPrompt, onClearExternalPrompt, open, sendQuestion]);

  function submit(e: FormEvent) {
    e.preventDefault();
    void sendQuestion(input);
  }

  function resetConversation() {
    if (busyRef.current) return;
    setMessages([]);
    setInput('');
    clearHappy();
    onMoodChange('idle');
    inputRef.current?.focus();
  }

  function toggleListening() {
    if (busyRef.current) return;
    clearHappy();
    onMoodChange(moodRef.current === 'listening' ? 'idle' : 'listening');
  }

  const isEmpty = messages.length === 0;
  const showThinking = busy && messages.length > 0 && messages[messages.length - 1].role === 'assistant' && messages[messages.length - 1].text === '';
  const stateLabel = mood === 'listening' ? 'Listening locally…' : mood === 'thinking' ? 'Preparing answer…' : 'Local browser memory';

  if (!open) return null;

  return (
    <aside
      id="luma-sanctuary"
      className={`vrluma-sanctuary${motionPaused ? ' is-paused' : ''}`}
      role="dialog"
      aria-modal="false"
      aria-label="Luma conversation"
    >
      <div className="vrluma-head">
        <div className="vrluma-head-left">
          <LumaAvatar mood={mood} size={40} float={false} />
          <span className="vrluma-head-name">Luma</span>
          <span className="vrluma-head-sep" aria-hidden="true">/</span>
          <span className={`vrluma-head-state${mood === 'listening' ? ' is-listening' : ''}`}>{stateLabel}</span>
        </div>
        <div className="vrluma-head-actions">
          <button type="button" className="vrluma-clear-btn" onClick={resetConversation} disabled={busy}>
            New session
          </button>
          <button type="button" className="vrluma-close-btn" aria-label="Close Luma" onClick={() => onOpenChange(false)}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="vrluma-stream" ref={streamRef} aria-live="polite" aria-relevant="additions text">
        {isEmpty && !busy ? (
          <div className="vrluma-welcome">
            <h2 className="vrluma-welcome-title">What are we preparing for?</h2>
            <p className="vrluma-welcome-sub">
              Ask me to stage a bilingual glossary, run a silent acoustic check, or clear your temporary pre-call notes.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="vrluma-msg-user">
                  {msg.text}
                </div>
              );
            }
            if (!msg.text) return null;
            const { heading, prose } = splitEditorial(msg.text);
            const eyebrow = msg.proposedTerms && msg.proposedTerms.length > 0 ? `Proposed terms · ${msg.proposedTerms.length}` : 'Private desk note';
            const hasProof = (msg.citations && msg.citations.length > 0) || msg.escalate || msg.navTo;
            return (
              <article key={msg.id} className="vrluma-msg-bot">
                <div className="vrluma-msg-eyebrow">{eyebrow}</div>
                {heading ? <h3 className="vrluma-msg-heading">{renderInline(heading)}</h3> : null}
                {prose ? <div className="vrluma-msg-prose">{renderProse(prose)}</div> : null}
                {msg.proposedTerms && msg.proposedTerms.length > 0 ? (
                  <div className="vrluma-msg-card">
                    {msg.proposedTerms.map((term, i) => (
                      <div key={`${term.label}-${i}`} className="vrluma-term-row">
                        <span className="vrluma-term-src">{term.label}</span>
                        <span className="vrluma-term-dst">{term.target_term}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
                <div className="vrluma-proof">
                  {msg.citations?.map((c) => (
                    <Link key={c.id} to={c.href || c.route || '/faq'} className="vrluma-proof-link">
                      {c.title}
                    </Link>
                  ))}
                  {msg.navTo ? (
                    <Link to={msg.navTo} className="vrluma-proof-link" onClick={() => onOpenChange(false)}>
                      Opening {msg.navTo}
                    </Link>
                  ) : null}
                  {msg.escalate ? (
                    <Link to="/contact" className="vrluma-proof-link">
                      Contact support
                    </Link>
                  ) : null}
                  {!hasProof ? <span>Kept in this tab · Wipe anytime with New session</span> : null}
                </div>
              </article>
            );
          })
        )}
        {showThinking ? (
          <div className="vrluma-think-card" role="status" aria-label="Thinking">
            <div className="vrluma-think-head">
              <span className="vrluma-think-orb" aria-hidden="true">
                <span className="vrluma-think-ring" />
                <span className="vrluma-think-core" />
              </span>
              <span className="vrluma-think-title">
                {thinkingSteps.length > 0 ? thinkingSteps[thinkingSteps.length - 1] : 'Luma is thinking through your note…'}
              </span>
            </div>
            {thinkingSteps.length > 1 ? (
              <ul className="vrluma-think-steps" aria-hidden="true">
                {thinkingSteps.slice(0, -1).map((step, idx) => (
                  <li key={idx}>
                    <span className="vrluma-think-check" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="vrluma-think-skel" aria-hidden="true">
              <span style={{ width: '68%' }} />
              <span style={{ width: '92%' }} />
              <span style={{ width: '54%' }} />
            </div>
          </div>
        ) : null}
      </div>

      <div className="vrluma-footer">
        {isEmpty && !busy ? (
          <div className="vrluma-suggestions">
            {STARTER_CHIPS.map((chip) => (
              <button key={chip} type="button" className="vrluma-sug-chip" onClick={() => void sendQuestion(chip)}>
                {chip}
              </button>
            ))}
          </div>
        ) : null}
        <form className="vrluma-composer" onSubmit={submit}>
          <input
            ref={inputRef}
            className="vrluma-composer-input"
            type="text"
            maxLength={400}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Luma anything before your session…"
            aria-label="Ask Luma"
            autoComplete="off"
          />
          <button
            type="button"
            className={`vrluma-icon-btn${mood === 'listening' ? ' is-active' : ''}`}
            aria-label="Toggle listening"
            aria-pressed={mood === 'listening'}
            onClick={toggleListening}
          >
            <Mic size={17} aria-hidden="true" />
          </button>
          <button type="submit" className="vrluma-send-circle" aria-label="Send message" disabled={!input.trim() || busy}>
            <ArrowUp size={16} aria-hidden="true" />
          </button>
        </form>
      </div>
    </aside>
  );
}
