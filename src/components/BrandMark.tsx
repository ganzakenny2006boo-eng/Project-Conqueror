export function BrandEmblem({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} role="img" aria-label="Project Conqueror">
      <rect width="64" height="64" fill="#FFFFFF" />
      <path d="M47 13.5C42.8 8.8 36.7 6 30 6C15.6 6 5 17.4 5 32s10.6 26 25 26c6.7 0 12.8-2.8 17-7.5" stroke="#005456" strokeWidth="7" strokeLinecap="square"/>
      <circle cx="47" cy="17" r="6.2" fill="#F5AD32"/>
    </svg>
  );
}

export function BrandWordmark({ className = 'h-10 w-64' }: { className?: string }) {
  return (
    <svg viewBox="0 0 560 112" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} role="img" aria-label="Project Conqueror" preserveAspectRatio="xMinYMid meet">
      <rect width="560" height="112" fill="#FFFFFF" />
      <path d="M73 22C64 12 51 7 37 7C17 7 5 23 5 48s12 41 32 41c14 0 27-5 36-15" stroke="#005456" strokeWidth="8" strokeLinecap="square"/>
      <circle cx="74" cy="25" r="8" fill="#F5AD32"/>
      <path d="M108 12V100" stroke="#005456" strokeWidth="2"/>
      <text x="132" y="42" fill="#005456" fontFamily="Public Sans, Arial, sans-serif" fontSize="19" fontWeight="400" letterSpacing="7">PROJECT</text>
      <text x="130" y="86" fill="#005456" fontFamily="Public Sans, Arial, sans-serif" fontSize="40" fontWeight="800" letterSpacing="1.1">CONQUEROR</text>
    </svg>
  );
}
