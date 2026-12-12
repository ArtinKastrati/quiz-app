"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

/** QR code that opens the join page with the game code filled in. */
export function JoinQrCode({ url, size = 184 }: { url: string; size?: number }) {
  const [svg, setSvg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0a0b16", light: "#ffffff" } })
      .then((s) => !cancelled && setSvg(s))
      .catch(() => !cancelled && setSvg(null));
    return () => {
      cancelled = true;
    };
  }, [url]);

  return (
    <div
      className="rounded-2xl bg-white p-2.5 shadow-lg shadow-black/30 [&_svg]:h-full [&_svg]:w-full"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Kodi QR për të hyrë: ${url}`}
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
    />
  );
}
