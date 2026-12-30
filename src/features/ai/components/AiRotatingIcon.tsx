import { Sparkles } from 'lucide-react';

interface AiRotatingIconProps {
  size?: 'sm' | 'nav' | 'md' | 'lg';
  className?: string;
  animate?: boolean;
}

export const AiRotatingIcon = ({ size = 'md', className = '' }: AiRotatingIconProps) => {
  const sizeMap = {
    sm: { container: 'w-4 h-4', star: 10 },
    nav: { container: 'w-5 h-5', star: 13 },
    md: { container: 'w-6 h-6', star: 15 },
    lg: { container: 'w-10 h-10', star: 22 },
  };

  const current = sizeMap[size];

  return (
    <div
      aria-hidden="true"
      className={`relative flex items-center justify-center shrink-0 ${current.container} ${className}`}
    >
      <div className="absolute inset-0 rounded-[32%] bg-gradient-to-br from-violet-500 via-fuchsia-500 to-cyan-400 shadow-[0_0_18px_rgba(168,85,247,0.35)]" />
      <div className="relative z-10 flex h-[76%] w-[76%] items-center justify-center rounded-[28%] bg-zinc-950 text-white shadow-inner dark:bg-white dark:text-zinc-950">
        <Sparkles size={current.star} strokeWidth={2.5} />
      </div>
    </div>
  );
};
