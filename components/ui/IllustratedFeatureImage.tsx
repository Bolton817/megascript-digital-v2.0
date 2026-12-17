import React from "react";
import Image from "next/image";
import { getPngAsset, PngAssetId } from "@/config/png-assets";
import {
  ParallaxVisual,
  ParallaxVisualOptions,
} from "@/components/motion/ParallaxVisual";

export interface IllustratedFeatureImageProps {
  assetId: PngAssetId;
  priority?: boolean;
  className?: string;
  imgClassName?: string;
  sizes?: string;
  parallax?: boolean | ParallaxVisualOptions;
}

export function IllustratedFeatureImage({
  assetId,
  priority = false,
  className = "",
  imgClassName = "",
  sizes = "(max-width: 768px) 85vw, 420px",
  parallax = false,
}: IllustratedFeatureImageProps) {
  const asset = getPngAsset(assetId);

  let content: React.ReactNode;

  if (!asset.darkModeSafe) {
    content = (
      <div
        className={`rounded-3xl bg-white dark:bg-slate-100 p-4 sm:p-5 border border-surface-border shadow-card ${
          parallax ? "" : className
        }`.trim()}
      >
        <Image
          src={asset.src}
          alt={asset.alt}
          width={asset.width}
          height={asset.height}
          priority={priority}
          sizes={sizes}
          className={`w-full h-auto object-contain ${imgClassName}`.trim()}
        />
      </div>
    );
  } else if (asset.cutoutStyle === "full-bleed-square") {
    content = (
      <div
        className={`rounded-3xl overflow-hidden border border-surface-border shadow-card bg-surface ${
          parallax ? "" : className
        }`.trim()}
      >
        <Image
          src={asset.src}
          alt={asset.alt}
          width={asset.width}
          height={asset.height}
          priority={priority}
          sizes={sizes}
          className={`w-full h-auto object-cover ${imgClassName}`.trim()}
        />
      </div>
    );
  } else {
    content = (
      <div
        className={`relative flex items-center justify-center ${
          parallax ? "" : className
        }`.trim()}
      >
        <Image
          src={asset.src}
          alt={asset.alt}
          width={asset.width}
          height={asset.height}
          priority={priority}
          sizes={sizes}
          className={`w-full h-auto object-contain drop-shadow-[0_18px_32px_rgba(15,23,42,0.14)] dark:drop-shadow-[0_18px_32px_rgba(0,0,0,0.45)] ${imgClassName}`.trim()}
        />
      </div>
    );
  }

  if (!parallax) {
    return content;
  }

  const parallaxOpts: ParallaxVisualOptions =
    typeof parallax === "object" ? parallax : {};

  return (
    <ParallaxVisual
      mode={parallaxOpts.mode}
      distance={parallaxOpts.distance}
      scrub={parallaxOpts.scrub}
      className={className}
    >
      {content}
    </ParallaxVisual>
  );
}
