export function BrandEmblem({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="6" className="fill-brand" />
      <path
        d="M8.5 16C8.5 11.8579 11.8579 8.5 16 8.5C18.358 8.5 20.461 9.588 21.835 11.29"
        stroke="white"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M23.5 16C23.5 20.1421 20.1421 23.5 16 23.5C13.642 23.5 11.539 22.412 10.165 20.71"
        stroke="white"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="2.75" fill="white" />
    </svg>
  );
}
