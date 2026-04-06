import { useEffect, useState } from "react";

interface Raindrop {
  id: number;
  left: number;
  animationDuration: number;
  animationDelay: number;
  opacity: number;
}

const RainfallEffect = () => {
  const [raindrops, setRaindrops] = useState<Raindrop[]>([]);

  useEffect(() => {
    // Generate raindrops
    const drops: Raindrop[] = [];
    for (let i = 0; i < 100; i++) {
      drops.push({
        id: i,
        left: Math.random() * 100,
        animationDuration: Math.random() * 2 + 1, // 1s to 3s
        animationDelay: Math.random() * 3, // 0s to 3s delay
        opacity: Math.random() * 0.7 + 0.3, // 0.3 to 1 opacity
      });
    }
    setRaindrops(drops);
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      <div className="absolute inset-0">
        {raindrops.map((drop) => (
          <div
            key={drop.id}
            className="absolute w-0.5 h-8 bg-gradient-to-b from-transparent via-blue-400/50 to-blue-300/70"
            style={{
              left: `${drop.left}%`,
              animation: `fall ${drop.animationDuration}s linear ${drop.animationDelay}s infinite`,
              opacity: drop.opacity,
            }}
          />
        ))}
      </div>
      <style>{`
        @keyframes fall {
          0% {
            transform: translateY(-100vh);
          }
          100% {
            transform: translateY(100vh);
          }
        }
      `}</style>
    </div>
  );
};

export default RainfallEffect;
