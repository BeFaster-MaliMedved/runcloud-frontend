export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 64 64" className="h-9 w-9" aria-hidden="true">
        <rect width="64" height="64" rx="14" fill="#11504f" />
        <path
          d="M21 42h24a9 9 0 0 0 .9-17.96A12 12 0 0 0 23.2 27.1 7.5 7.5 0 0 0 21 42Z"
          fill="#5eead4"
        />
        <path
          d="M8 34h9M5 40h11M10 46h12"
          stroke="#fb923c"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      <span className="text-xl font-bold tracking-tight text-white">
        Run<span className="text-mint-300">Cloud</span>
      </span>
    </span>
  );
}
