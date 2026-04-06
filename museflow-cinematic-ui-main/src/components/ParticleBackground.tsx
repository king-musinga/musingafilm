import { useEffect, useRef, useState } from "react";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  opacity: number;
  color: string;
  depth: number;
}

const ParticleBackground = ({ className = "" }: { className?: string }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();
  const particlesRef = useRef<Particle[]>([]);
  const mouseRef = useRef({ x: 0, y: 0 });
  const mouseActiveRef = useRef(false);
  const dimensionsRef = useRef({ width: 0, height: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const updateDimensions = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      if (rect) {
        const next = { width: rect.width, height: rect.height };
        dimensionsRef.current = next;
        canvas.width = next.width;
        canvas.height = next.height;
      }
    };

    updateDimensions();
    window.addEventListener("resize", updateDimensions);

    // Initialize particles
    const { width, height } = dimensionsRef.current;
    const particleCount = Math.min(110, Math.floor((width * height) / 11000));
    const particles: Particle[] = [];

    const colors = [
      "rgba(56, 189, 248, 0.6)",  // cinema-blue
      "rgba(168, 85, 247, 0.4)",  // cinema-purple
      "rgba(255, 255, 255, 0.3)", // white
    ];

    for (let i = 0; i < particleCount; i++) {
      const depth = Math.random();
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * (0.25 + depth * 0.25),
        vy: (Math.random() - 0.5) * (0.25 + depth * 0.25),
        radius: 0.6 + depth * 2.6,
        opacity: 0.12 + depth * 0.55,
        color: colors[Math.floor(Math.random() * colors.length)],
        depth,
      });
    }

    particlesRef.current = particles;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouseRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
      mouseActiveRef.current = true;
    };

    const handleMouseLeave = () => {
      mouseActiveRef.current = false;
    };

    canvas.addEventListener("mousemove", handleMouseMove);
    canvas.addEventListener("mouseleave", handleMouseLeave);

    const animate = () => {
      const dims = dimensionsRef.current;
      // Motion trails: fade previous frame slightly instead of clearing completely
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "rgba(0,0,0,0.10)";
      ctx.fillRect(0, 0, dims.width, dims.height);

      // Create gradient background
      const gradient = ctx.createLinearGradient(0, 0, dims.width, dims.height);
      gradient.addColorStop(0, "rgba(0, 0, 0, 0.02)");
      gradient.addColorStop(0.5, "rgba(56, 189, 248, 0.02)");
      gradient.addColorStop(1, "rgba(168, 85, 247, 0.02)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, dims.width, dims.height);

      const centerX = dims.width * 0.5;
      const centerY = dims.height * 0.5;
      const t = performance.now() * 0.0002;

      particlesRef.current.forEach((particle, index) => {
        const parallax = 0.25 + particle.depth * 0.9;

        // Update position
        particle.x += particle.vx * parallax;
        particle.y += particle.vy * parallax;

        // Subtle global swirl (keeps motion fluid even without mouse)
        const dxC = particle.x - centerX;
        const dyC = particle.y - centerY;
        const swirl = 0.00006 + particle.depth * 0.00009;
        particle.vx += (-dyC) * swirl;
        particle.vy += (dxC) * swirl;

        // Gentle breathing noise
        particle.vx += Math.sin(t + particle.x * 0.004) * 0.002;
        particle.vy += Math.cos(t + particle.y * 0.004) * 0.002;

        // Bounce off walls
        if (particle.x <= particle.radius || particle.x >= dims.width - particle.radius) {
          particle.vx *= -1;
        }
        if (particle.y <= particle.radius || particle.y >= dims.height - particle.radius) {
          particle.vy *= -1;
        }

        // Mouse interaction
        if (mouseActiveRef.current) {
          const dx = mouseRef.current.x - particle.x;
          const dy = mouseRef.current.y - particle.y;
          const distance = Math.sqrt(dx * dx + dy * dy);
          const maxDistance = 180;

          if (distance > 0.001 && distance < maxDistance) {
            const force = (1 - distance / maxDistance);
            const angle = Math.atan2(dy, dx);

            // Hold SHIFT? repel more. Otherwise attract (Antigravity-like field)
            const direction = 1;
            const strength = (0.020 + particle.depth * 0.020) * force * direction;
            particle.vx += Math.cos(angle) * strength;
            particle.vy += Math.sin(angle) * strength;

            // Orbit / curl around pointer (depth gives stronger curl)
            const curl = (0.012 + particle.depth * 0.012) * force;
            particle.vx += -Math.sin(angle) * curl;
            particle.vy += Math.cos(angle) * curl;
          }
        }

        // Apply velocity damping
        particle.vx *= 0.985;
        particle.vy *= 0.985;

        // Ensure minimum velocity
        if (Math.abs(particle.vx) < 0.003) particle.vx = (Math.random() - 0.5) * 0.06;
        if (Math.abs(particle.vy) < 0.003) particle.vy = (Math.random() - 0.5) * 0.06;

        // Soft speed clamp (prevents chaotic spikes)
        const maxSpeed = 0.65 + particle.depth * 0.85;
        const speed = Math.sqrt(particle.vx * particle.vx + particle.vy * particle.vy);
        if (speed > maxSpeed) {
          particle.vx = (particle.vx / speed) * maxSpeed;
          particle.vy = (particle.vy / speed) * maxSpeed;
        }

        // Draw particle
        ctx.globalCompositeOperation = "lighter";
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
        ctx.fillStyle = particle.color;
        ctx.globalAlpha = particle.opacity;
        ctx.fill();

        // Draw connections
        particlesRef.current.slice(index + 1).forEach(otherParticle => {
          const dx = otherParticle.x - particle.x;
          const dy = otherParticle.y - particle.y;
          const distance = Math.sqrt(dx * dx + dy * dy);
          const maxConnectionDistance = 140;

          if (distance < maxConnectionDistance) {
            ctx.beginPath();
            ctx.moveTo(particle.x, particle.y);
            ctx.lineTo(otherParticle.x, otherParticle.y);
            ctx.strokeStyle = particle.color;
            const depthMix = (particle.depth + otherParticle.depth) * 0.5;
            ctx.globalAlpha = (1 - distance / maxConnectionDistance) * (0.12 + depthMix * 0.22);
            ctx.lineWidth = 0.35 + depthMix * 0.65;
            ctx.stroke();
          }
        });
      });

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      animationRef.current = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener("resize", updateDimensions);
      canvas.removeEventListener("mousemove", handleMouseMove);
      canvas.removeEventListener("mouseleave", handleMouseLeave);
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={`absolute inset-0 pointer-events-none ${className}`}
      style={{ mixBlendMode: "screen" }}
    />
  );
};

export default ParticleBackground;
