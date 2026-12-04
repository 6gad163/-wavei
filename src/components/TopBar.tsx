import React from 'react';
import { Upload } from 'lucide-react';

export type NavSection = 'studio' | 'history' | 'export' | 'guide';

interface TopBarProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  onOpenUpload: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeNav,
  onSelectNav,
  onOpenUpload,
}) => {
  const navItems: Array<{ id: NavSection; label: string }> = [
    { id: 'studio', label: 'Studio' },
    { id: 'history', label: 'Recent Tracks' },
    { id: 'export', label: 'Export' },
    { id: 'guide', label: 'Language Guide' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-black/[0.08] dark:border-white/[0.08] bg-[#F7F8FA]/95 dark:bg-[#0B0D11]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 md:h-16 max-w-[1440px] items-center justify-between gap-4 md:gap-8 px-4 sm:px-6 lg:px-8">
        <a
          href="#studio"
          onClick={(e) => {
            e.preventDefault();
            onSelectNav('studio');
          }}
          className="font-display text-xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded"
        >
          Solex
        </a>

        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          {navItems.map((item) => {
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectNav(item.id)}
                className={`relative py-1.5 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded ${
                  isActive
                    ? 'text-neutral-950 dark:text-white'
                    : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-amber-600 dark:bg-amber-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-600 hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-400 px-4 py-2 text-sm font-semibold text-white dark:text-neutral-950 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0B0D11]"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Upload Track</span>
          </button>
        </div>
      </div>
    </header>
  );
};
