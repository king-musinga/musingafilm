import { motion } from "framer-motion";

type Props = {
  title?: string;
};

const CinematicSplash = ({ title = "MY CINEMA" }: Props) => {
  return (
    <div className="fixed inset-0 z-[9999] bg-black text-white overflow-hidden">
      <motion.div
        className="absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,hsla(199,89%,55%,0.22)_0%,transparent_55%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_40%_65%,hsla(271,81%,56%,0.18)_0%,transparent_60%)]" />
        <div className="absolute inset-0 bg-gradient-to-b from-black via-black/90 to-black" />
      </motion.div>

      <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 px-6">
        <div className="mx-auto w-full max-w-xl">
          <motion.div
            className="relative rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl px-6 py-7 shadow-[0_30px_120px_rgba(0,0,0,0.65)]"
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.99 }}
            transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <motion.div
              className="pointer-events-none absolute -inset-[2px] rounded-2xl"
              style={{
                background:
                  "linear-gradient(120deg, transparent 0%, hsla(199,89%,55%,0.35) 25%, hsla(271,81%,56%,0.22) 50%, transparent 80%)",
                filter: "blur(14px)",
              }}
              initial={{ opacity: 0.25 }}
              animate={{ opacity: [0.22, 0.4, 0.22] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            />

            <motion.div
              className="absolute left-4 right-4 top-3 h-[2px] rounded-full bg-cinema-blue/50"
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.8, ease: "easeOut", delay: 0.15 }}
              style={{ transformOrigin: "left" }}
            />

            <div className="relative">
              <motion.div
                className="text-center"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6, delay: 0.2 }}
              >
                <div className="text-[11px] tracking-[0.38em] text-muted-foreground">PRESENTS</div>
                <div className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight">
                  <span className="bg-clip-text text-transparent bg-[linear-gradient(90deg,hsla(199,89%,55%,1),hsla(271,81%,56%,1))]">
                    {title}
                  </span>
                </div>
                <div className="mt-2 text-sm text-muted-foreground">Loading experience</div>
              </motion.div>

              <div className="mt-6">
                <div className="flex items-center gap-3">
                  <div className="flex-1">
                    <div className="h-[6px] rounded-full bg-white/10 overflow-hidden">
                      <motion.div
                        className="h-full w-1/2 rounded-full"
                        style={{
                          background:
                            "linear-gradient(90deg, hsla(199,89%,55%,0.95), hsla(271,81%,56%,0.85))",
                          boxShadow: "0 0 24px hsla(199,89%,55%,0.35)",
                        }}
                        initial={{ x: "-100%" }}
                        animate={{ x: ["-100%", "100%"] }}
                        transition={{ duration: 1.3, repeat: Infinity, ease: "easeInOut" }}
                      />
                    </div>
                  </div>
                  <motion.div
                    className="h-8 w-8 rounded-full border border-white/15 bg-white/5 flex items-center justify-center"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }}
                  >
                    <div className="h-3 w-3 rounded-full bg-cinema-blue/80" />
                  </motion.div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      <motion.div
        className="absolute inset-x-0 bottom-8 flex justify-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.5 }}
      >
        <div className="text-[10px] tracking-[0.28em] text-muted-foreground">CINEMATIC MODE</div>
      </motion.div>
    </div>
  );
};

export default CinematicSplash;
