/** Original editorial diagrams: visual metaphors, not product screenshots. */
export function PublicArtwork({ kind }: { kind: 'interpreter' | 'organization' | 'privacy' | 'contact' }) {
  return (
    <div className={`public-art public-art--${kind}`} aria-hidden="true">
      <span className="public-art__index">VOXRELAY / {({ interpreter: '02', organization: '03', privacy: '04', contact: '06' })[kind]}</span>
      <svg viewBox="0 0 520 360" fill="none" focusable="false">
        {kind === 'interpreter' && <>
          <path d="M86 273V83C86 72 95 63 106 63H276V252H106C95 252 86 262 86 273ZM276 63H415C426 63 435 72 435 83V273C435 262 426 252 415 252H276V63Z" fill="#faf7ef" stroke="#254d3c" strokeWidth="2"/>
          <path d="M112 103H230M112 129H207M112 155H239M112 181H196M304 109H404M304 135H386M304 161H405M304 187H369" stroke="#254d3c" strokeOpacity=".55" strokeWidth="2"/>
          <path d="M276 63V274M86 273C86 284 95 293 106 293H415C426 293 435 284 435 273" stroke="#254d3c" strokeWidth="2"/>
          <circle cx="371" cy="218" r="31" fill="#dc785d"/><path d="M356 218h30M371 203v30" stroke="#fbf8f0" strokeWidth="2"/>
          <path d="M50 317H469" stroke="#254d3c" strokeOpacity=".35"/>
        </>}
        {kind === 'organization' && <>
          <path d="M72 98H448M72 180H448M72 262H448M147 53V308M260 53V308M373 53V308" stroke="#254d3c" strokeOpacity=".24"/>
          <path d="M147 98C205 98 202 180 260 180S315 262 373 262M147 262C205 262 202 180 260 180S315 98 373 98" stroke="#254d3c" strokeWidth="2"/>
          <circle cx="147" cy="98" r="23" fill="#d9795e"/><circle cx="147" cy="262" r="23" fill="#efc36d"/><circle cx="260" cy="180" r="31" fill="#254d3c"/><circle cx="373" cy="98" r="23" fill="#9bb6a5"/><circle cx="373" cy="262" r="23" fill="#f8f5ec" stroke="#254d3c" strokeWidth="2"/>
        </>}
        {kind === 'privacy' && <>
          <path d="M92 251c34-35 60-40 98-20 35 19 65 26 100 5 36-21 75-19 135 6" stroke="#26483a" strokeWidth="3" strokeLinecap="round"/>
          <path d="M142 236c-1-55 6-128 18-167 50-12 116-13 162 2 16 53 22 110 16 166" fill="#f8f3e9" stroke="#26483a" strokeWidth="3" strokeLinejoin="round"/>
          <path d="M166 89c44-9 101-9 143 0M175 110c36-6 88-6 126 0" stroke="#26483a" strokeWidth="2" strokeLinecap="round" opacity=".65"/>
          <path d="M184 154c37-10 88-9 117 0M184 175c26-6 56-7 83-3M183 197c31-7 73-7 103-2" stroke="#26483a" strokeWidth="2.5" strokeLinecap="round"/>
          <path d="M301 198c21-23 49-23 68-7 16 15 13 39-5 52-14 11-33 11-50 4" fill="#d87e62" stroke="#26483a" strokeWidth="3" strokeLinecap="round"/>
          <path d="M88 269c44-5 81-1 115 15M337 270c32-12 61-12 95-6" stroke="#b1834e" strokeWidth="2" strokeLinecap="round"/>
          <circle cx="103" cy="93" r="5" fill="#c96e50"/><circle cx="407" cy="122" r="4" fill="#c96e50"/>
        </>}
        {kind === 'contact' && <>
          <path d="M61 239L216 84l242 40-155 155-242-40Z" fill="#f8f4e9" stroke="#254d3c" strokeWidth="2"/>
          <path d="M61 239l192-42 205-73M253 197L216 84M253 197l50 82" stroke="#254d3c" strokeWidth="2"/>
          <circle cx="253" cy="197" r="26" fill="#c95e47"/><path d="M242 197h22M253 186v22" stroke="#fffaf0" strokeWidth="2"/>
          <path d="M60 62h104M357 299h104" stroke="#254d3c" strokeOpacity=".55"/>
        </>}

      </svg>
      <span className="public-art__foot">{kind === 'privacy' ? 'A CLEAR BOUNDARY' : kind === 'contact' ? 'START A CONVERSATION' : kind === 'organization' ? 'COORDINATION, WITH CARE' : 'THE WORK BEHIND THE WORDS'}</span>
    </div>
  );
}
