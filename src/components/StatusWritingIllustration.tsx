import { useEffect, useRef } from 'react';

/** The nib follows the same path whose ink is revealed, so the drawing is actually written. */
export function StatusWritingIllustration() {
  const illustration = useRef<SVGSVGElement>(null);
  const stroke = useRef<SVGPathElement>(null);
  const hand = useRef<SVGGElement>(null);

  useEffect(() => {
    const svg = illustration.current;
    const path = stroke.current;
    const pen = hand.current;
    if (!svg || !path || !pen || typeof path.getTotalLength !== 'function') return;
    const length = path.getTotalLength();
    if (!Number.isFinite(length) || length <= 0) return;

    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let frame: number | undefined;
    let start: number | undefined;
    let visible = typeof IntersectionObserver === 'undefined';
    const draw = (progress: number, opacity: number) => {
      const point = path.getPointAtLength(length * progress);
      path.style.strokeDasharray = String(length);
      path.style.strokeDashoffset = String(length * (1 - progress));
      path.style.opacity = String(opacity);
      pen.setAttribute('transform', `translate(${point.x - 878} ${point.y - 438})`);
      pen.style.opacity = String(opacity);
    };
    const stop = () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = undefined;
      start = undefined;
    };
    const tick = (time: number) => {
      start ??= time;
      const t = (time - start) % 8500;
      const progress = Math.min(t / 5700, 1);
      const opacity = t > 7800 ? (8500 - t) / 700 : Math.min(t / 250, 1);
      draw(progress, Math.max(0, opacity));
      frame = requestAnimationFrame(tick);
    };
    const update = () => {
      stop();
      if (media?.matches || document.hidden || !visible) {
        draw(1, 1);
      } else {
        frame = requestAnimationFrame(tick);
      }
    };
    const observer = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); })
      : null;
    observer?.observe(svg);
    media?.addEventListener?.('change', update);
    document.addEventListener('visibilitychange', update);
    update();
    return () => {
      stop();
      observer?.disconnect();
      media?.removeEventListener?.('change', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  return (
    <svg ref={illustration} className="status-writing-art" viewBox="0 0 1376 768" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <circle cx="622" cy="449" r="15" fill="#90b2c4" stroke="#191918" strokeWidth="4" />
      <path ref={stroke} className="status-writing-art__stroke" d="M 637 449 C 648 425 670 426 670 436 C 670 444 648 446 648 455 C 648 466 670 463 685 444 C 696 430 700 414 704 404 C 699 421 690 449 695 455 C 701 462 718 450 732 434 C 728 440 720 451 726 455 C 733 461 744 450 751 437 C 745 450 746 459 753 458 C 761 457 773 444 782 433 C 792 419 797 406 800 401 C 794 420 786 447 791 455 C 797 462 810 450 820 440 C 814 450 815 458 823 458 C 832 458 841 446 848 436 C 842 449 841 457 847 458 C 855 460 867 450 876 439 C 890 421 906 424 905 434 C 904 442 884 446 885 454 C 886 465 906 458 918 444" fill="none" stroke="#191918" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <g ref={hand} transform="translate(40 6)">
        <image href="/images/status-writing-hand.png" x="875" y="190" width="460" height="460" />
      </g>
    </svg>
  );
}

/** A lighthouse beacon, decorative and independent of the live status value. */
export function StatusSnapshotIllustration() {
  return (
    <svg className="status-snapshot-art" viewBox="0 0 180 200" aria-hidden="true" focusable="false">
      <g className="status-snapshot-art__beam status-snapshot-art__beam--left">
        <path d="M 90 54 L 5 24 Q 0 52 5 81 Z" fill="#dfb868" opacity=".32" />
        <path d="M 68 46 L 14 30 M 66 59 L 14 73" fill="none" stroke="#b08b56" strokeWidth="1.4" strokeLinecap="round" opacity=".7" />
      </g>
      <g className="status-snapshot-art__beam status-snapshot-art__beam--right">
        <path d="M 90 54 L 175 24 Q 180 52 175 81 Z" fill="#dfb868" opacity=".32" />
        <path d="M 112 46 L 166 30 M 114 59 L 166 73" fill="none" stroke="#b08b56" strokeWidth="1.4" strokeLinecap="round" opacity=".7" />
      </g>
      <image href="/images/status-beacon.webp" x="48" y="30" width="84" height="153" />
      <circle className="status-snapshot-art__light" cx="90" cy="52" r="5" fill="#f8d68c" />
    </svg>
  );
}
