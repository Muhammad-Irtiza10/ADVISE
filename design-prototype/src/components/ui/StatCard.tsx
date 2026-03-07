import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  gradientFrom?: string;
  gradientTo?: string;
  delay?: number;
}

const StatCard: React.FC<StatCardProps> = ({
  icon: Icon,
  label,
  value,
  gradientFrom = '#ef4444',
  gradientTo = '#dc2626',
  delay = 0,
}) => {
  return (
    <div
      className="group bg-slate-900/50 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-5
                 transition-all duration-300 hover:border-red-500/20 hover:shadow-[0_0_30px_rgba(220,38,38,0.08)]
                 animate-slide-up opacity-0"
      style={{ animationDelay: `${delay}ms`, animationFillMode: 'forwards' }}
    >
      <div className="flex items-center gap-4">
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: `linear-gradient(135deg, ${gradientFrom}18, ${gradientTo}18)` }}
        >
          <Icon className="w-5 h-5" style={{ color: gradientFrom }} />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-slate-500 truncate">{label}</p>
          <p className="text-xl font-bold text-slate-100 mt-0.5">{value}</p>
        </div>
      </div>
    </div>
  );
};

export default StatCard;
