/** Original editorial diagrams: visual metaphors, not product screenshots. */
export function PublicArtwork({ kind }: { kind: 'workflow' | 'interpreter' | 'organization' | 'privacy' | 'faq' | 'contact' | 'status' }) {
  return (
    <div className={`public-art public-art--${kind}`} aria-hidden="true">
      <span className="public-art__index">VOXRELAY / {({ workflow: '01', interpreter: '02', organization: '03', privacy: '04', faq: '05', contact: '06', status: '07' })[kind]}</span>
      <svg viewBox="0 0 520 360" fill="none" focusable="false">
        {kind === 'workflow' && <>
          <path d="M34 181H486M260 40V320" stroke="#254d3c" strokeOpacity=".23" />
          <path d="M71 218C125 218 126 102 190 102S252 263 316 263 381 145 449 145" stroke="#254d3c" strokeWidth="2.5" />
          <circle cx="71" cy="218" r="15" fill="#ce6a4e"/><circle cx="260" cy="184" r="15" fill="#e4b65a"/><circle cx="449" cy="145" r="15" fill="#254d3c"/>
          <circle cx="71" cy="218" r="31" stroke="#254d3c" strokeOpacity=".32"/><circle cx="449" cy="145" r="31" stroke="#254d3c" strokeOpacity=".32"/>
          <path d="M67 77h92M356 294h92" stroke="#254d3c" strokeWidth="1.5"/>
          <text x="67" y="66" fill="#254d3c" fontSize="13" fontFamily="monospace" letterSpacing="2">BEFORE</text><text x="357" y="285" fill="#254d3c" fontSize="13" fontFamily="monospace" letterSpacing="2">AFTER</text>
        </>}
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
          <path d="M87 180a173 173 0 0 1 346 0M110 180a150 150 0 0 1 300 0M135 180a125 125 0 0 1 250 0" stroke="#254d3c" strokeWidth="1.5"/>
          <path d="M87 180a173 173 0 0 0 346 0M110 180a150 150 0 0 0 300 0M135 180a125 125 0 0 0 250 0" stroke="#254d3c" strokeOpacity=".25" strokeWidth="1.5"/>
          <path d="M36 180h448" stroke="#254d3c" strokeOpacity=".4"/>
          <circle cx="260" cy="180" r="72" fill="#f7f3e8" stroke="#254d3c" strokeWidth="2"/><circle cx="260" cy="180" r="11" fill="#ca654d"/>
          <path d="M201 302h118" stroke="#254d3c" strokeWidth="2"/>
        </>}
        {kind === 'faq' && <>
          <path d="M65 95H455M65 180H455M65 265H455" stroke="#254d3c" strokeOpacity=".35"/>
          <circle cx="151" cy="95" r="38" fill="#d87c5f"/><circle cx="257" cy="180" r="56" fill="#f0d49a"/><circle cx="367" cy="265" r="38" fill="#a8bfae"/>
          <path d="M151 78v34M134 95h34M244 180h26M354 265h26" stroke="#254d3c" strokeWidth="2.5"/>
          <path d="M151 133c0 26 54 47 106 47s110 22 110 47" stroke="#254d3c" strokeWidth="2"/>
        </>}
        {kind === 'contact' && <>
          <path d="M61 239L216 84l242 40-155 155-242-40Z" fill="#f8f4e9" stroke="#254d3c" strokeWidth="2"/>
          <path d="M61 239l192-42 205-73M253 197L216 84M253 197l50 82" stroke="#254d3c" strokeWidth="2"/>
          <circle cx="253" cy="197" r="26" fill="#c95e47"/><path d="M242 197h22M253 186v22" stroke="#fffaf0" strokeWidth="2"/>
          <path d="M60 62h104M357 299h104" stroke="#254d3c" strokeOpacity=".55"/>
        </>}
        {kind === 'status' && <>
          <circle cx="260" cy="180" r="118" stroke="#254d3c" strokeOpacity=".3"/><circle cx="260" cy="180" r="87" stroke="#254d3c" strokeOpacity=".5"/>
          <path d="M69 180h105l25-45 35 89 28-68 19 24h170" stroke="#254d3c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
          <circle cx="451" cy="180" r="10" fill="#ca654d"/><path d="M92 285h80M348 75h80" stroke="#254d3c" strokeOpacity=".5"/>
        </>}
      </svg>
      <span className="public-art__foot">{kind === 'privacy' ? 'A CLEAR BOUNDARY' : kind === 'workflow' ? 'A LITTLE MORE ROOM' : kind === 'contact' ? 'START A CONVERSATION' : kind === 'status' ? 'A MOMENT IN TIME' : kind === 'faq' ? 'QUESTIONS, CONSIDERED' : kind === 'organization' ? 'COORDINATION, WITH CARE' : 'THE WORK BEHIND THE WORDS'}</span>
    </div>
  );
}
