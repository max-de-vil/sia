import { LOGIN_BG, AUTH_VIDEO_BG } from "@/lib/brand";

export default function AuthVideoBackground() {
  return (
    <>
      <video
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        poster={LOGIN_BG}
        className="fixed inset-0 h-full w-full object-cover -z-10"
        aria-hidden="true"
      >
        <source src={AUTH_VIDEO_BG} type="video/mp4" />
      </video>
      <div className="fixed inset-0 -z-10 bg-gradient-to-br from-black/80 via-black/60 to-black/85" />
    </>
  );
}
