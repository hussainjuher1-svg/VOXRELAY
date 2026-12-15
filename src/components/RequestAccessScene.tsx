import { preload } from 'react-dom';

const base = '/images/contact/request-scene/base.webp';
const scenePath = '/images/contact/request-scene';

/** Decorative, locally hosted layers extracted from the supplied editorial scene. */
export function RequestAccessScene({ isAr }: { isAr: boolean }) {
  preload(base, { as: 'image', fetchPriority: 'high' });
  return (
    <figure className="contact-masthead__art" aria-hidden="true">
      <div className="contact-masthead__image">
        <img className="request-scene__base" src={base} alt="" width="464" height="440" fetchPriority="high" decoding="async" />
        <img className="request-scene__layer request-scene__head" src={`${scenePath}/head.webp`} alt="" width="464" height="440" decoding="async" />
        <img className="request-scene__layer request-scene__chin" src={`${scenePath}/chin.webp`} alt="" width="464" height="440" decoding="async" />
        <img className="request-scene__layer request-scene__pen" src={`${scenePath}/pen.webp`} alt="" width="464" height="440" decoding="async" />
        <svg className="request-scene__details" viewBox="0 0 464 440" fill="none" focusable="false" aria-hidden="true">
          {/* Fine, fictional book-spine titles; these remain part of the static artwork. */}
          <g fill="#51483f" fontFamily="Newsreader, Georgia, serif" fontSize="3.2" opacity=".68">
            <text x="14" y="69" transform="rotate(90 14 69)">LANGUAGE</text>
            <text x="25" y="68" transform="rotate(90 25 68)">LISTENING</text>
            <text x="71" y="72" transform="rotate(90 71 72)">DIALOGUE</text>
          </g>
        </svg>
        <svg className="request-scene__notes" viewBox="0 0 464 440" fill="none" focusable="false" aria-hidden="true">
          <g fill="#294335" fontFamily="Newsreader, Georgia, serif" fontStyle="italic" transform="rotate(-9 235 396)">
            <text x="235" y="396" fontSize="4.1">Key terms</text>
            <text x="229" y="402" fontSize="3.6">Listen and clarify</text>
            <path d="M234 403h12" stroke="#294335" strokeWidth=".45" strokeLinecap="round" />
          </g>
        </svg>
        <svg className="request-scene__reflection" viewBox="0 0 464 440" fill="none" focusable="false" aria-hidden="true">
          <path d="M372 292 393 287 366 350 348 355Z" fill="#fff9e9" />
          <path d="M399 286 407 284 379 349 373 350Z" fill="#fff9e9" />
        </svg>
      </div>
      <figcaption><span>{isAr ? 'مساحة للتحضير' : 'A PLACE TO PREPARE'}</span><span>VOXRELAY / 01</span></figcaption>
    </figure>
  );
}
