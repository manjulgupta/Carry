import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface PageHeaderProps {
  title: string;
  backLabel?: string;
  backTo?: string;
}

/**
 * Sticky mobile top bar separating the back-navigation pill on the left
 * from the page heading on the right.
 */
export default function PageHeader({ title, backLabel = 'Home', backTo = '/app' }: PageHeaderProps) {
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-20 flex min-h-14 items-center justify-between gap-3 border-b border-[#E6E4DD] bg-[#FAF9F6]/95 px-4 py-2 backdrop-blur dark:border-zinc-800 dark:bg-[#0B0C0E]/95">
      <button
        type="button"
        onClick={() => navigate(backTo)}
        className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-[#E6E4DD] bg-white px-3 text-[13px] font-medium text-[#6B6A65] shadow-sm transition-colors hover:bg-[#F1EFEA] hover:text-[#191918] active:scale-[0.98] dark:border-zinc-800 dark:bg-[#13151A] dark:text-[#8A8F98] dark:hover:bg-[#1C1F26] dark:hover:text-[#F3F4F6]"
      >
        <ArrowLeft size={15} className="shrink-0" />
        <span>{backLabel}</span>
      </button>
      <h1 className="min-w-0 truncate text-right text-base font-semibold tracking-tight text-[#191918] dark:text-[#F3F4F6]">
        {title}
      </h1>
    </header>
  );
}
