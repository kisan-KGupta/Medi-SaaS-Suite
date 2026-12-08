"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  MotionConfig,
  motion,
  useAnimationFrame,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { ArrowRight, ScanSearch } from "lucide-react";

const cn = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(" ");
const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const SPRING_SOFT = { type: "spring", stiffness: 240, damping: 30 } as const;
const FOLLOW_SPRING = { stiffness: 160, damping: 22, mass: 0.6 };
const BEATS = { eyebrow: 0, title: 0.08, description: 0.35, actions: 0.45 } as const;

// An element arriving on its beat: it rises a little and comes into focus.
const beat = (b: keyof typeof BEATS) => ({
  initial: { opacity: 0, y: 12, filter: "blur(6px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)" },
  transition: { delay: BEATS[b], duration: 0.6, ease: EASE_OUT },
});

// The pointer over an element, smoothed by a spring. While nobody steers it (or on touch screens) it drifts
// in a slow figure of eight, so the effect still shows; with reduced motion it rests in the middle.
function useWanderingPointer(ref: RefObject<HTMLElement | null>) {
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const [isSteering, setIsSteering] = useState(false);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const move = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      rawX.set(e.clientX - box.left);
      rawY.set(e.clientY - box.top);
      setIsSteering(true);
    };
    const leave = () => setIsSteering(false);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [ref, rawX, rawY]);
  useAnimationFrame((time) => {
    const el = ref.current;
    if (!el || isSteering) return;
    const t = reduce ? 0 : time;
    rawX.set((0.5 + 0.38 * Math.sin(t / 1700)) * el.clientWidth);
    rawY.set((0.5 + 0.28 * Math.sin(t / 850)) * el.clientHeight);
  });
  const x: MotionValue<number> = useSpring(rawX, FOLLOW_SPRING);
  const y: MotionValue<number> = useSpring(rawY, FOLLOW_SPRING);
  return { x, y, isSteering };
}

const HEADLINE = "text-5xl font-semibold tracking-tighter text-balance sm:text-7xl lg:text-8xl";
// Both layers share one grid cell and the same padding, so the two lines sit exactly on top of each other.
const LAYER = "col-start-1 row-start-1 flex items-center justify-center px-4 py-8";

// A headline with a second one under it. A lens follows the pointer and shows the hidden line through a
// circle, while the same circle is cut out of the line on top.
function LensHeadline({ title, hiddenTitle }: { title: string; hiddenTitle: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const { x, y, isSteering } = useWanderingPointer(boxRef);
  const radius = useSpring(110, SPRING_SOFT);
  const diameter = useTransform(radius, (v) => v * 2);
  const lensMask = useMotionTemplate`radial-gradient(circle ${radius}px at ${x}px ${y}px, black 98%, transparent 100%)`;
  const surfaceMask = useMotionTemplate`radial-gradient(circle ${radius}px at ${x}px ${y}px, transparent 98%, black 100%)`;
  useEffect(() => {
    radius.set(isSteering ? 150 : 110);
  }, [isSteering, radius]);
  return (
    <div ref={boxRef} className="relative mt-4 grid w-full max-w-5xl cursor-none touch-pan-y">
      <motion.h1
        style={{ maskImage: surfaceMask, WebkitMaskImage: surfaceMask }}
        className={cn(LAYER, HEADLINE, "text-foreground")}
      >
        {title}
        <span className="sr-only"> {hiddenTitle}</span>
      </motion.h1>
      <motion.p
        aria-hidden
        style={{ maskImage: lensMask, WebkitMaskImage: lensMask }}
        className={cn(
          LAYER,
          HEADLINE,
          "rounded-3xl bg-primary font-serif font-normal tracking-tight text-primary-foreground italic",
        )}
      >
        {hiddenTitle}
      </motion.p>
      <motion.span
        aria-hidden
        style={{ x, y, width: diameter, height: diameter, translateX: "-50%", translateY: "-50%" }}
        className="pointer-events-none absolute top-0 left-0 rounded-full shadow-2xl ring-1 ring-primary/30"
      />
    </div>
  );
}

export interface Cta {
  label: string;
  href: string;
}

export interface XRayLensHeroProps {
  eyebrow?: ReactNode;
  // The line everyone reads.
  title: string;
  // The line the lens reveals underneath.
  hiddenTitle: string;
  description: string;
  primaryCta: Cta;
  secondaryCta?: Cta;
  className?: string;
  children?: ReactNode;
}

// A centred hero whose headline hides a second, truer one, found with a lens that follows the cursor.
export function XRayLensHero({
  eyebrow,
  title,
  hiddenTitle,
  description,
  primaryCta,
  secondaryCta,
  className,
  children,
}: XRayLensHeroProps) {
  return (
    <MotionConfig reducedMotion="user">
      <section
        className={cn(
          "relative isolate flex min-h-svh flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-primary/8 via-background to-background px-5 py-20 text-center",
          className,
        )}
      >
        {eyebrow && (
          <motion.p
            {...beat("eyebrow")}
            className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-background/75 px-3.5 py-1 text-xs font-semibold text-primary backdrop-blur"
          >
            <span aria-hidden className="relative flex size-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-primary/60 motion-reduce:animate-none" />
              <span className="relative size-2 rounded-full bg-primary" />
            </span>
            {eyebrow}
          </motion.p>
        )}
        <motion.div {...beat("title")} className="flex w-full justify-center">
          <LensHeadline title={title} hiddenTitle={hiddenTitle} />
        </motion.div>
        <motion.p {...beat("description")} className="max-w-xl text-lg text-balance text-muted-foreground">
          {description}
        </motion.p>
        <motion.div {...beat("actions")} className="mt-8 flex flex-col items-center gap-5">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href={primaryCta.href}
              className="group inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition-all hover:brightness-105"
            >
              {primaryCta.label}
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
            </a>
            {secondaryCta && (
              <a
                href={secondaryCta.href}
                className="inline-flex h-11 items-center rounded-full border border-border bg-card/80 px-6 text-sm font-medium text-foreground transition-colors hover:bg-muted"
              >
                {secondaryCta.label}
              </a>
            )}
          </div>
          <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <ScanSearch aria-hidden className="size-3.5 text-primary" />
            Move over the headline to see what&apos;s underneath
          </p>
        </motion.div>
        {children}
      </section>
    </MotionConfig>
  );
}

export default XRayLensHero;
