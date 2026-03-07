import React from 'react';

const AnimatedBackground: React.FC = () => {
  // Generate deterministic star positions
  const stars = Array.from({ length: 80 }, (_, i) => ({
    left: `${(i * 17.3 + 5.7) % 100}%`,
    top: `${(i * 23.1 + 11.2) % 100}%`,
    size: i % 8 === 0 ? 2.5 : i % 4 === 0 ? 1.8 : 1,
    duration: 2 + (i % 5) * 0.8,
    delay: (i % 7) * 0.7,
  }));

  // Red shooting stars
  const shootingStars = [
    { top: '12%', right: '5%', delay: 0, duration: 2 },
    { top: '35%', right: '15%', delay: 5, duration: 1.5 },
    { top: '55%', right: '25%', delay: 9, duration: 1.8 },
    { top: '20%', right: '40%', delay: 14, duration: 2.2 },
  ];

  // Floating red particles
  const particles = Array.from({ length: 15 }, (_, i) => ({
    left: `${(i * 13.7 + 8) % 100}%`,
    top: `${(i * 19.3 + 15) % 100}%`,
    size: 2 + (i % 3),
    duration: 10 + (i % 5) * 3,
    delay: i * 1.2,
  }));

  return (
    <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
      {/* Base gradient — deep black with subtle red undertone */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_120%_80%_at_50%_-20%,#0c0506_0%,#030708_50%,#020304_100%)]" />

      {/* Aurora / Nebula — RED morphing blobs */}
      <div
        className="absolute morph-blob blur-[180px] opacity-70"
        style={{
          width: '700px', height: '500px',
          top: '-15%', left: '-10%',
          background: 'linear-gradient(135deg, rgba(220,38,38,0.08) 0%, rgba(185,28,28,0.06) 40%, rgba(244,63,94,0.07) 100%)',
          animation: 'morph 18s ease-in-out infinite, float-rotate 25s ease-in-out infinite',
        }}
      />
      <div
        className="absolute morph-blob blur-[160px] opacity-60"
        style={{
          width: '550px', height: '400px',
          bottom: '-10%', right: '-5%',
          background: 'linear-gradient(225deg, rgba(244,63,94,0.08) 0%, rgba(220,38,38,0.05) 40%, rgba(185,28,28,0.06) 100%)',
          animation: 'morph 22s ease-in-out infinite reverse, float-rotate 30s ease-in-out infinite reverse',
        }}
      />
      <div
        className="absolute morph-blob blur-[140px] opacity-50"
        style={{
          width: '400px', height: '350px',
          top: '50%', left: '30%',
          background: 'linear-gradient(315deg, rgba(220,38,38,0.06) 0%, rgba(255,255,255,0.03) 50%, rgba(244,63,94,0.04) 100%)',
          animation: 'morph 20s ease-in-out infinite, float-rotate 35s ease-in-out infinite',
          animationDelay: '-7s',
        }}
      />

      {/* Smaller warm accent blob */}
      <div
        className="absolute morph-blob blur-[100px] opacity-40"
        style={{
          width: '250px', height: '200px',
          top: '20%', right: '20%',
          background: 'radial-gradient(circle, rgba(220,38,38,0.06) 0%, transparent 70%)',
          animation: 'morph 16s ease-in-out infinite, float-rotate 20s ease-in-out infinite reverse',
          animationDelay: '-4s',
        }}
      />

      {/* Stars — white, red, and rose colored */}
      {stars.map((star, i) => (
        <div
          key={i}
          className="absolute rounded-full"
          style={{
            left: star.left,
            top: star.top,
            width: `${star.size}px`,
            height: `${star.size}px`,
            background: i % 7 === 0 ? '#fca5a5' : i % 11 === 0 ? '#fb7185' : '#ffffff',
            boxShadow: star.size > 1.5 ? `0 0 ${star.size * 3}px ${star.size}px rgba(255,255,255,0.15)` : 'none',
            opacity: 0.15,
            animation: `twinkle ${star.duration}s ease-in-out infinite`,
            animationDelay: `${star.delay}s`,
          }}
        />
      ))}

      {/* RED Shooting stars */}
      {shootingStars.map((s, i) => (
        <div
          key={`shoot-${i}`}
          className="absolute"
          style={{
            top: s.top,
            right: s.right,
            width: '100px',
            height: '1px',
            background: 'linear-gradient(90deg, transparent, rgba(220,38,38,0.6), rgba(255,255,255,0.8))',
            borderRadius: '999px',
            transform: 'rotate(-35deg)',
            opacity: 0,
            animation: `shooting-star ${s.duration}s ease-out infinite`,
            animationDelay: `${s.delay}s`,
          }}
        />
      ))}

      {/* Floating red particles */}
      {particles.map((p, i) => (
        <div
          key={`particle-${i}`}
          className="absolute rounded-full breathing-glow"
          style={{
            left: p.left,
            top: p.top,
            width: `${p.size}px`,
            height: `${p.size}px`,
            background: i % 2 === 0
              ? 'rgba(220, 38, 38, 0.3)'
              : 'rgba(255, 255, 255, 0.15)',
            boxShadow: i % 2 === 0
              ? '0 0 8px 2px rgba(220, 38, 38, 0.15)'
              : '0 0 6px 1px rgba(255, 255, 255, 0.08)',
            animation: `parallax-float-slow ${p.duration}s ease-in-out infinite`,
            animationDelay: `${p.delay}s`,
          }}
        />
      ))}

      {/* Subtle grid with red tint and fade */}
      <div
        className="absolute inset-0 opacity-[0.02]"
        style={{
          backgroundImage: `
            linear-gradient(rgba(220, 38, 38, 0.3) 1px, transparent 1px),
            linear-gradient(90deg, rgba(220, 38, 38, 0.3) 1px, transparent 1px)
          `,
          backgroundSize: '80px 80px',
          maskImage: 'radial-gradient(ellipse 70% 60% at 50% 50%, black, transparent)',
          WebkitMaskImage: 'radial-gradient(ellipse 70% 60% at 50% 50%, black, transparent)',
        }}
      />

      {/* Noise texture */}
      <div className="noise-overlay" />

      {/* Scan line effect */}
      <div className="scan-line" />

      {/* Shooting star + additional keyframes */}
      <style>{`
        @keyframes shooting-star {
          0% { opacity: 0; transform: rotate(-35deg) translateX(0); }
          5% { opacity: 1; }
          15% { opacity: 0; transform: rotate(-35deg) translateX(-300px); }
          100% { opacity: 0; }
        }
      `}</style>
    </div>
  );
};

export default AnimatedBackground;
