export const PROJECT_CONQUEROR_LOGO_SRC = '/assets/aistudio/Project_Conqueror_Logo_f90cbbdb.png';

/**
 * Full Project Conqueror horizontal logo lockup (emblem + vertical rule + wordmark),
 * framed cleanly from the official PNG asset with dark-mode contrast backing.
 */
export function BrandLogo({
  size = 'md',
  alt = 'Project Conqueror',
  decorative = false,
  className = '',
}: {
  size?: 'sm' | 'md' | 'lg';
  alt?: string;
  decorative?: boolean;
  className?: string;
}) {
  const heightClass =
    size === 'sm' ? 'h-8' : size === 'lg' ? 'h-12' : 'h-9 sm:h-10';

  return (
    <span
      className={`inline-flex items-center rounded-md transition-colors dark:bg-white dark:px-2.5 dark:py-1 dark:ring-1 dark:ring-border/70 ${className}`}
    >
      <span className={`relative block ${heightClass} aspect-[3.84/1] shrink-0 overflow-hidden`}>
        <img
          src={PROJECT_CONQUEROR_LOGO_SRC}
          alt={decorative ? '' : alt}
          aria-hidden={decorative ? true : undefined}
          className="pointer-events-none absolute -left-[2.9%] -top-[61.6%] h-[227.3%] w-[105.2%] max-w-none select-none mix-blend-multiply dark:mix-blend-normal"
        />
      </span>
    </span>
  );
}

/**
 * Compact square emblem mark extracted cleanly from the official Project Conqueror logo.
 */
export function BrandEmblem({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-block shrink-0 overflow-hidden rounded-md bg-white ring-1 ring-border/50 ${className}`}
    >
      <img
        src={PROJECT_CONQUEROR_LOGO_SRC}
        alt=""
        className="pointer-events-none absolute -left-[13.3%] -top-[60%] h-[224%] w-[398.1%] max-w-none select-none"
      />
    </span>
  );
}


/**
 * Backwards-compatible wordmark export for any older feature components.
 * New layouts should prefer BrandLogo.
 */
export function BrandWordmark({ className = 'h-10 w-64' }: { className?: string }) {
  return <BrandLogo className={className} />;
}
