import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

const MIN_MS = 6000;

function hideHtmlPreloader() {
  try {
    const el = document.getElementById("mf-preloader");
    if (!el) return;
    el.classList.add("mf-preloader-hide");
    window.setTimeout(() => {
      try {
        el.remove();
      } catch {
        // ignore
      }
    }, 380);
  } catch {
    // ignore
  }
}

const AppBootLoader = ({ children }: { children: React.ReactNode }) => {
  const [show, setShow] = useState(true);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setShow(false);
      hideHtmlPreloader();
      try {
        (window as any).__mf_app_ready = true;
      } catch {
        // ignore
      }
    }, MIN_MS);

    return () => window.clearTimeout(t);
  }, []);

  return (
    <>
      {children}
      <AnimatePresence>
        {show ? (
          <motion.div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-cinema-black"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
          >
            <div className="relative flex flex-col items-center">
              <div className="relative h-20 w-20">
                <motion.div
                  className="absolute inset-0 rounded-full border border-white/10"
                  style={{
                    background:
                      "radial-gradient(circle at 30% 30%, hsla(199, 89%, 55%, 0.35), transparent 55%), radial-gradient(circle at 70% 70%, hsla(271, 81%, 56%, 0.25), transparent 55%)",
                    backdropFilter: "blur(10px)",
                  }}
                />
                <motion.div
                  className="absolute inset-0 rounded-full"
                  style={{
                    background:
                      "conic-gradient(from 180deg, hsla(199, 89%, 55%, 0.0), hsla(199, 89%, 55%, 0.95), hsla(271, 81%, 56%, 0.95), hsla(199, 89%, 55%, 0.0))",
                    maskImage: "radial-gradient(circle, transparent 55%, black 58%)",
                    WebkitMaskImage: "radial-gradient(circle, transparent 55%, black 58%)",
                  }}
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1.15, ease: "linear", repeat: Infinity }}
                />
                <motion.div
                  className="absolute inset-0 rounded-full"
                  style={{
                    background:
                      "radial-gradient(circle, hsla(0,0%,100%,0.10) 0%, hsla(0,0%,100%,0.03) 40%, transparent 70%)",
                  }}
                  animate={{ opacity: [0.35, 0.7, 0.35] }}
                  transition={{ duration: 1.4, ease: "easeInOut", repeat: Infinity }}
                />
              </div>

              <motion.div
                className="mt-6 text-center"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: "easeOut" }}
              >
                <div className="text-2xl font-bold tracking-tight text-white">
                  Musinga<span className="text-cinema-blue">Films</span>
                </div>
              </motion.div>

              <div className="mt-6 h-[2px] w-56 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className="h-full bg-gradient-to-r from-cinema-blue to-cinema-purple"
                  initial={{ x: "-60%" }}
                  animate={{ x: ["-60%", "120%"] }}
                  transition={{ duration: 1.0, ease: "easeInOut", repeat: Infinity }}
                />
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
};

export default AppBootLoader;
