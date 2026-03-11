import React, { useRef } from 'react';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
  neonBorder?: boolean;
  gradientBorder?: boolean;
  spotlight?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
}

const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className = '',
  hover = false,
  neonBorder = false,
  gradientBorder = false,
  spotlight = false,
  onClick,
  style,
}) => {
  const ref = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!spotlight || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    ref.current.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
    ref.current.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
  };

  return (
    <div
      ref={ref}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      style={style}
      className={`
        bg-slate-900/50 backdrop-blur-xl border border-white/[0.08] rounded-2xl
        ${hover ? 'bento-card cursor-pointer hover:border-cyan-500/20 hover:shadow-[0_0_30px_rgba(6,182,212,0.08)]' : ''}
        ${neonBorder ? 'neon-border' : ''}
        ${gradientBorder ? 'gradient-border-animated' : ''}
        ${spotlight ? 'spotlight-card' : ''}
        ${className}
      `}
    >
      {children}
    </div>
  );
};

export default GlassCard;
