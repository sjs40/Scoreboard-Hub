import { useEffect, useRef } from "react";

interface VideoModalProps {
  url: string;
  title: string;
  onClose: () => void;
}

export function VideoModal({ url, title, onClose }: VideoModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  function handleOverlayClick(e: React.MouseEvent) {
    if (e.target === overlayRef.current) onClose();
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 px-4"
      onClick={handleOverlayClick}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        onClick={onClose}
        className="absolute top-[env(safe-area-inset-top,16px)] right-4 mt-4 p-2 rounded-full bg-gray-800 text-gray-400 hover:text-white z-10"
        aria-label="Close video"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path strokeLinecap="round" d="M6 6l12 12M6 18L18 6" />
        </svg>
      </button>

      <p className="text-xs text-gray-400 text-center mb-3 px-8 leading-snug max-w-xs">
        {title}
      </p>

      <div className="w-full max-w-md rounded-xl overflow-hidden bg-black shadow-2xl">
        <video
          src={url}
          controls
          autoPlay
          playsInline
          className="w-full aspect-video object-contain bg-black"
        />
      </div>

      <p className="text-[11px] text-gray-600 mt-3">Tap outside to close</p>
    </div>
  );
}
