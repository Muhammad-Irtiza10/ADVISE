interface ProgressRingProps {
  progress: number;
  size?: number;
  strokeWidth?: number;
  gradientFrom?: string;
  gradientTo?: string;
  label?: string;
  detail?: string;
}

const ProgressRing = ({
  progress,
  size = 120,
  strokeWidth = 8,
  gradientFrom = "#22d3ee",
  gradientTo = "#3b82f6",
  label,
  detail,
}: ProgressRingProps) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset =
    circumference - (Math.min(progress, 100) / 100) * circumference;
  const id = `ring-${(label || "").replace(/\s+/g, "-")}-${Math.random().toString(36).slice(2, 6)}`;

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <defs>
            <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={gradientFrom} />
              <stop offset="100%" stopColor={gradientTo} />
            </linearGradient>
          </defs>
          {/* Track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(148, 163, 184, 0.06)"
            strokeWidth={strokeWidth}
          />
          {/* Progress */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={`url(#${id})`}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="transition-all duration-1000 ease-out"
          />
        </svg>
        {/* Center value */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-lg font-bold text-slate-100">
            {Math.round(progress)}%
          </span>
        </div>
      </div>
      {label && (
        <span className="text-xs font-medium text-slate-300 text-center leading-tight">
          {label}
        </span>
      )}
      {detail && (
        <span className="text-[10px] text-slate-500 text-center">{detail}</span>
      )}
    </div>
  );
};

export default ProgressRing;
