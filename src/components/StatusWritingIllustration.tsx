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

/** A separate, quiet line-drawing loop for the snapshot; it does not encode status. */
export function StatusSnapshotIllustration() {
  return (
    <svg className="status-snapshot-art" viewBox="0 0 180 180" aria-hidden="true" focusable="false">
      <path className="status-snapshot-art__line" d="M 21 112 C 40 80 61 78 67 102 C 73 126 49 133 47 113 C 45 88 78 57 101 74 C 119 88 110 111 128 116 C 140 119 151 110 160 95" fill="none" stroke="#252522" strokeWidth="3" strokeLinecap="round" pathLength="1" />
      <circle className="status-snapshot-art__dot" cx="145" cy="70" r="10" fill="#91b2c4" />
    </svg>
  );
}
