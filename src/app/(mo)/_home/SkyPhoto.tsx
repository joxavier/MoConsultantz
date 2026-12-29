"use client";
import { useEffect, useRef, useState } from "react";

// The sky as a picture: the camera (or the night-sky background), the stars
// drawn over it, and the Mo logo. It is made on the visitor's device and goes
// nowhere unless they share or save it.
export async function takeSkyPhoto(sky: HTMLCanvasElement, video: HTMLVideoElement | null, zoom: number): Promise<File> {
  const photo = document.createElement("canvas");
  const [width, height] = [(photo.width = sky.width), (photo.height = sky.height)];
  const ctx = photo.getContext("2d")!;
  if (video?.videoWidth) {
    const scale = Math.max(width / video.videoWidth, height / video.videoHeight) * zoom;
    const [w, h] = [video.videoWidth * scale, video.videoHeight * scale];
    ctx.drawImage(video, (width - w) / 2, (height - h) / 2, w, h);
  } else {
    const night = ctx.createRadialGradient(width / 2, 0, 0, width / 2, 0, height);
    night.addColorStop(0, "#0a1f4d");
    night.addColorStop(0.7, "#04071a");
    ctx.fillStyle = night;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(sky, 0, 0);

  const unit = Math.min(width, height) / 100;
  const shade = ctx.createLinearGradient(0, height - unit * 34, 0, height);
  shade.addColorStop(0, "rgba(6,6,12,0)");
  shade.addColorStop(1, "rgba(6,6,12,.85)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, height - unit * 34, width, unit * 34);
  const logo = new Image();
  logo.src = "/mo-dark.png";
  await logo.decode().catch(() => {});
  if (logo.naturalWidth) ctx.drawImage(logo, unit * 5, height - unit * 23, unit * 19, (unit * 19 * logo.naturalHeight) / logo.naturalWidth);
  ctx.fillStyle = "#fff";
  ctx.font = `600 ${unit * 4.2}px Inter, ui-sans-serif, system-ui, sans-serif`;
  ctx.textAlign = "right";
  ctx.fillText("modevz.ca", width - unit * 5, height - unit * 7);

  const blob = await new Promise<Blob | null>((resolve) => photo.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob) throw new Error("no picture");
  return new File([blob], "mo-sky.jpg", { type: "image/jpeg" });
}

export function SkyPhotoCard({ file, onClose }: { file: File; onClose: () => void }) {
  const [url, setUrl] = useState("");
  const cardRef = useRef<HTMLDivElement>(null);
  const canShare = typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });

  useEffect(() => {
    const made = URL.createObjectURL(file);
    setUrl(made);
    cardRef.current?.focus();
    return () => URL.revokeObjectURL(made);
  }, [file]);

  const button = "rounded-full px-6 py-3 text-sm font-semibold";
  return (
    <div
      ref={cardRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Your sky photo"
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") onClose();
      }}
      className="pointer-events-auto absolute inset-0 z-10 flex flex-col items-center justify-center gap-5 bg-[#06060c]/90 p-6 outline-none"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt="Your view of the sky, with the Mo logo" className="max-h-[68vh] max-w-full rounded-2xl shadow-2xl" />}
      <div className="flex flex-wrap justify-center gap-2">
        {canShare && (
          <button type="button" onClick={() => navigator.share({ files: [file] }).catch(() => {})} className={`${button} bg-mo-gradient`}>
            Share
          </button>
        )}
        <a href={url || undefined} download={file.name} className={`${button} ${canShare ? "border border-white/40" : "bg-mo-gradient"}`}>
          Save photo
        </a>
        <button type="button" onClick={onClose} className={`${button} border border-white/40`}>
          Done
        </button>
      </div>
    </div>
  );
}
