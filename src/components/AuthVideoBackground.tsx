import { useEffect, useRef, useState } from "react";
import { LOGIN_BG, AUTH_VIDEO_BG } from "@/lib/brand";

export default function AuthVideoBackground() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;

    const tryPlay = () => {
      const p = v.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    };

    const onCanPlay = () => {
      setReady(true);
      tryPlay();
    };

    v.addEventListener("canplay", onCanPlay);
    v.addEventListener("loadeddata", onCanPlay);

    // Reanudar si el navegador pausa al volver de background / cambio de tamaño
    const onVisibility = () => {
      if (document.visibilityState === "visible") tryPlay();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", tryPlay);
    window.addEventListener("orientationchange", tryPlay);

    tryPlay();

    return () => {
      v.removeEventListener("canplay", onCanPlay);
      v.removeEventListener("loadeddata", onCanPlay);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", tryPlay);
      window.removeEventListener("orientationchange", tryPlay);
    };
  }, []);

  return (
    <>
      {/* Poster fallback siempre visible mientras carga el video */}
      <div
        className="fixed inset-0 z-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${LOGIN_BG})` }}
        aria-hidden="true"
      />
      <video
        ref={videoRef}
        autoPlay
        muted
        loop
        playsInline
        disablePictureInPicture
        preload="auto"
        poster={LOGIN_BG}
        className={`fixed inset-0 h-full w-full object-cover z-0 transition-opacity duration-700 ${
          ready ? "opacity-100" : "opacity-0"
        }`}
        aria-hidden="true"
      >
        <source src={AUTH_VIDEO_BG} type="video/mp4" />
      </video>
      <div className="fixed inset-0 z-[1] bg-gradient-to-br from-[#080f27]/48 via-[#101b3a]/34 to-[#080f27]/52" />
    </>
  );
}
