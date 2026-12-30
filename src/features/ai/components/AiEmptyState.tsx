import {
  Code2,
  Layers,
  Lightbulb,
  Compass,
  ArrowRight,
  Brain,
  Globe,
  Sparkles,
} from 'lucide-react';
import { useAiStore } from '../store/ai.store';
import { AiRotatingIcon } from './AiRotatingIcon';

const SUGGESTIONS = [
  {
    icon: <Code2 className="w-4 h-4 text-zinc-900 dark:text-zinc-100" />,
    category: 'Code & Architecture',
    prompt:
      'Refactor a React 19 component with concurrent mode and custom hooks for peak performance',
    tag: 'TypeScript',
  },
  {
    icon: <Layers className="w-4 h-4 text-zinc-900 dark:text-zinc-100" />,
    category: 'System Design',
    prompt: 'Design a WebRTC signaling architecture for group video calls',
    tag: 'High Scale',
  },
  {
    icon: <Lightbulb className="w-4 h-4 text-zinc-900 dark:text-zinc-100" />,
    category: 'Product Strategy',
    prompt: 'Draft a launch checklist for a new chat app feature',
    tag: 'Product',
  },
  {
    icon: <Compass className="w-4 h-4 text-zinc-900 dark:text-zinc-100" />,
    category: 'Deep Explanation',
    prompt:
      'Explain Zero-Knowledge Succinct Non-Interactive Arguments of Knowledge (zk-SNARKs) with analogies',
    tag: 'Cryptography',
  },
];

export const AiEmptyState = () => {
  const sendMessage = useAiStore((s) => s.sendMessage);

  const handleCardClick = (prompt: string) => {
    sendMessage(prompt);
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-8 md:p-10 relative z-10 animate-in fade-in duration-300">
      <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col justify-center">
        <div className="mb-8 rounded-[2rem] border border-violet-200/70 bg-gradient-to-br from-violet-50 via-white to-cyan-50 p-6 shadow-[0_20px_70px_rgba(124,58,237,0.10)] dark:border-violet-500/20 dark:from-violet-950/30 dark:via-zinc-950 dark:to-cyan-950/20 sm:p-10">
          <div className="mb-7 flex items-center gap-3">
            <div className="rounded-2xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-cyan-400 p-3 text-white shadow-lg shadow-violet-500/20">
              <AiRotatingIcon size="lg" />
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-violet-600 dark:text-violet-300">
                <Sparkles className="h-3.5 w-3.5" /> Leo AI
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Your intelligent workspace
              </p>
            </div>
          </div>

          <h1 className="max-w-2xl text-3xl font-semibold tracking-[-0.04em] text-zinc-950 dark:text-white sm:text-5xl">
            What will we create today?
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-base">
            Think through ideas, build better software, and turn complex questions into clear next
            steps.
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            <span className="flex items-center gap-1.5 rounded-full border border-violet-200 bg-white/80 px-3 py-1.5 text-[11px] font-medium text-zinc-700 shadow-sm dark:border-violet-500/20 dark:bg-zinc-900/70 dark:text-zinc-300">
              <Brain className="h-3.5 w-3.5 text-violet-500" /> Reasoning mode
            </span>
            <span className="flex items-center gap-1.5 rounded-full border border-cyan-200 bg-white/80 px-3 py-1.5 text-[11px] font-medium text-zinc-700 shadow-sm dark:border-cyan-500/20 dark:bg-zinc-900/70 dark:text-zinc-300">
              <Globe className="h-3.5 w-3.5 text-cyan-500" /> Live web search
            </span>
          </div>
        </div>

        <div className="mb-3 flex items-center justify-between px-1">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">
            Start with an idea
          </p>
          <p className="hidden text-[11px] text-zinc-400 sm:block">Choose a prompt to begin</p>
        </div>

        <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
          {SUGGESTIONS.map((item, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleCardClick(item.prompt)}
              className="group flex min-h-[148px] flex-col justify-between rounded-2xl border border-zinc-200/80 bg-white/80 p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-lg hover:shadow-violet-500/10 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-violet-500/40 cursor-pointer active:scale-[0.99]"
            >
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-zinc-200/60 dark:bg-zinc-800 border border-zinc-300/60 dark:border-zinc-700/60 group-hover:scale-105 transition-transform">
                      {item.icon}
                    </div>
                    <span className="text-xs font-semibold text-zinc-900 dark:text-white tracking-tight">
                      {item.category}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-200/50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700">
                    {item.tag}
                  </span>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-zinc-200 leading-snug line-clamp-2">
                  {item.prompt}
                </p>
              </div>

              <div className="flex items-center gap-1 text-[11px] font-medium text-zinc-900 dark:text-white mt-3 opacity-0 group-hover:opacity-100 transition-opacity">
                <span>Try this prompt</span>
                <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
