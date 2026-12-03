interface NavbarProps {
  onNavigateHome: () => void;
}

export function Navbar({ onNavigateHome }: NavbarProps) {
  return (
    <header className="bg-[#112543] text-white border-b border-[#0d1c33]">
      <div className="max-w-[1160px] mx-auto px-6 h-14 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={onNavigateHome}
          className="text-[15px] font-bold tracking-tight text-white hover:text-blue-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Student Mark Management
        </button>
        <span className="text-xs font-medium text-slate-300 whitespace-nowrap shrink-0">
          Academic Records Portal
        </span>
      </div>
    </header>
  );
}
