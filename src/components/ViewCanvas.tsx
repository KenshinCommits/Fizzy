"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { View } from "@react-three/drei";
import { Suspense, useEffect } from "react";
import dynamic from "next/dynamic";

const Loader = dynamic(
  () => import("@react-three/drei").then((mod) => mod.Loader),
  { ssr: false },
);

// Sections that render into this canvas via <View>. When none of them is on
// screen the canvas has nothing to draw, so stop the render loop entirely.
const VIEW_HOST_SELECTOR = ".hero, .skydive";

function PauseWhenOffscreen() {
  const setFrameloop = useThree((state) => state.setFrameloop);
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    const visible = new Set<Element>();
    let observer: IntersectionObserver | null = null;
    let retryTimer: number | undefined;

    const attach = (attempt = 0) => {
      const hosts = document.querySelectorAll(VIEW_HOST_SELECTOR);
      if (hosts.length === 0) {
        if (attempt < 20) retryTimer = window.setTimeout(() => attach(attempt + 1), 250);
        return;
      }
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) visible.add(entry.target);
            else visible.delete(entry.target);
          });
          if (visible.size > 0) {
            setFrameloop("always");
          } else {
            setFrameloop("never");
            // Wipe the last frame so nothing stale lingers on the fixed canvas.
            gl.setScissorTest(false);
            gl.clear();
          }
        },
        { rootMargin: "100px 0px" },
      );
      hosts.forEach((el) => observer?.observe(el));
    };

    attach();

    return () => {
      window.clearTimeout(retryTimer);
      observer?.disconnect();
      setFrameloop("always");
    };
  }, [setFrameloop, gl]);

  return null;
}

export default function ViewCanvas() {
  return (
    <>
      <Canvas
        style={{
          position: "fixed",
          top: 0,
          left: "50%",
          transform: "translateX(-50%)",
          overflow: "hidden",
          pointerEvents: "none",
          zIndex: 30,
        }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        camera={{
          fov: 30,
        }}
      >
        <PauseWhenOffscreen />
        <Suspense fallback={null}>
          <View.Port />
        </Suspense>
      </Canvas>
      <Loader />
    </>
  );
}
