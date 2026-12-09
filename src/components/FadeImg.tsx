"use client";

// An image that fills its parent and fades in once it has loaded, over a soft pulsing
// placeholder, so photos never pop in. Cached images show at once (no flash).
import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";

export default function FadeImg({ className = "", fill = false, ...props }: ImgHTMLAttributes<HTMLImageElement> & { fill?: boolean }) {
  const ref = useRef<HTMLImageElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth > 0) setReady(true);
  }, []);
  return (
    <span className={fill ? "absolute inset-0 block" : "relative block h-full w-full"}>
      {!ready && <span aria-hidden className="absolute inset-0 animate-pulse bg-gray-200/70" />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        {...props}
        ref={ref}
        alt={props.alt ?? ""}
        decoding="async"
        onLoad={(e) => (setReady(true), props.onLoad?.(e))}
        onError={(e) => (setReady(true), props.onError?.(e))}
        className={`h-full w-full transition-[opacity,transform] duration-500 ${ready ? "opacity-100" : "opacity-0"} ${className}`}
      />
    </span>
  );
}
