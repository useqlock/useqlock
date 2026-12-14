"use client";

import { useEffect, useRef, useState } from "react";

/*
 * The hero object: the owner's padlock-Q mark as a real 3D metal object (three.js, loaded only when the hero is on screen),
 * turning slowly like the reference's looping render. The outline is rebuilt from the owner's QLOCK.png (measured in pixels:
 * ring, shackle, tail), extruded with a bevel and lit by a generated room environment plus a Robin Neon rim light.
 * Paused off screen and in hidden tabs; one still frame under reduced motion; a rendered .webp poster without JS or WebGL.
 */

const TURN_SECONDS = 22;

export function HeroMark3D({ className = "" }: { className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const host = box.current;
    if (!host) return;
    let disposed = false;
    let cleanup: (() => void) | null = null;

    const start = async () => {
      const THREE = await import("three");
      const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
      if (disposed) return;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
      } catch {
        return; // no WebGL: the poster stays
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      const canvas = renderer.domElement;
      canvas.setAttribute("aria-hidden", "true");
      canvas.className = "ql-mark3d-canvas";
      host.appendChild(canvas);

      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = env;
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
      camera.position.set(0, 0, 7.4);

      // Outline in the owner's mark coordinates (pixels of the trimmed QLOCK.png, ring centre at 895,1454; 1000 px = 1 unit).
      const S = 1 / 1000;
      const ring = new THREE.Shape();
      ring.absarc(0, 0, 892 * S, 0, Math.PI * 2, false);
      const ringHole = new THREE.Path();
      ringHole.absarc(0, 0, 646 * S, 0, Math.PI * 2, true);
      ring.holes.push(ringHole);

      const cy = 961 * S;
      const shackle = new THREE.Shape();
      shackle.moveTo(487 * S, 700 * S);
      shackle.lineTo(487 * S, cy);
      shackle.absarc(0, cy, 487 * S, 0, Math.PI, false);
      shackle.lineTo(-487 * S, 700 * S);
      shackle.lineTo(-283 * S, 700 * S);
      shackle.lineTo(-283 * S, cy);
      shackle.absarc(0, cy, 283 * S, Math.PI, 0, true);
      shackle.lineTo(283 * S, 700 * S);
      shackle.closePath();

      const tail = new THREE.Shape();
      const pt = (x: number, y: number) => [(x - 895) * S, (1454 - y) * S] as const;
      tail.moveTo(...pt(943.5, 1352.5));
      tail.lineTo(...pt(757, 1539));
      tail.lineTo(...pt(1569, 2351));
      tail.lineTo(...pt(1942, 2351));
      tail.closePath();

      const bevel = { bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.035, bevelSegments: 5, curveSegments: 72 };
      // Slightly different depths so faces that overlap never sit in the same plane (no z-fighting at the joints).
      const geoms = [
        new THREE.ExtrudeGeometry(ring, { ...bevel, depth: 0.34 }),
        new THREE.ExtrudeGeometry(shackle, { ...bevel, depth: 0.3 }),
        new THREE.ExtrudeGeometry(tail, { ...bevel, depth: 0.38 }),
      ];
      geoms[0].translate(0, 0, -0.17);
      geoms[1].translate(0, 0, -0.15);
      geoms[2].translate(0, 0, -0.19);

      const metal = new THREE.MeshPhysicalMaterial({ color: 0x2f6b3a, metalness: 1, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.25, envMapIntensity: 1.25 });
      const group = new THREE.Group();
      for (const g of geoms) group.add(new THREE.Mesh(g, metal));
      const bb = new THREE.Box3().setFromObject(group);
      const c = bb.getCenter(new THREE.Vector3());
      group.children.forEach((m) => m.position.sub(c));
      const pivot = new THREE.Group();
      pivot.add(group);
      scene.add(pivot);

      const rim = new THREE.DirectionalLight(0xccff00, 2.6);
      rim.position.set(-4, 3, -3);
      scene.add(rim);
      const key = new THREE.DirectionalLight(0xe8ffe0, 1.6);
      key.position.set(3, 4, 5);
      scene.add(key);
      const fill = new THREE.PointLight(0x00c805, 6, 12);
      fill.position.set(2.5, -2.5, 2.5);
      scene.add(fill);

      const size = () => {
        const w = host.clientWidth;
        const h = host.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // Keep the whole mark in frame while it turns: fit about 3.6 units high and 2.8 wide.
        const tan = Math.tan((camera.fov * Math.PI) / 360);
        camera.position.z = Math.max(3.6 / 2 / tan, 2.8 / 2 / (tan * camera.aspect));
        camera.updateProjectionMatrix();
      };
      size();
      const ro = new ResizeObserver(size);
      ro.observe(host);

      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      let visible = true;
      let raf = 0;
      let last = performance.now();
      let t = 0;
      const pose = () => {
        pivot.rotation.y = -0.55 + (t / TURN_SECONDS) * Math.PI * 2;
        pivot.rotation.x = 0.16 + Math.sin(t * 0.35) * 0.06;
        pivot.rotation.z = -0.08 + Math.sin(t * 0.22) * 0.03;
        pivot.position.y = Math.sin(t * 0.5) * 0.05;
      };
      const frame = (now: number) => {
        raf = 0;
        t += Math.min(0.05, (now - last) / 1000);
        last = now;
        pose();
        renderer.render(scene, camera);
        if (visible && !document.hidden && !reduce) raf = requestAnimationFrame(frame);
      };
      const kick = () => {
        if (!raf && visible && !document.hidden) {
          last = performance.now();
          raf = requestAnimationFrame(frame);
        }
      };
      pose();
      renderer.render(scene, camera);
      setReady(true);
      if (!reduce) kick();
      const io = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible && !reduce) kick();
      });
      io.observe(host);
      const onVis = () => !reduce && kick();
      document.addEventListener("visibilitychange", onVis);

      cleanup = () => {
        cancelAnimationFrame(raf);
        io.disconnect();
        ro.disconnect();
        document.removeEventListener("visibilitychange", onVis);
        geoms.forEach((g) => g.dispose());
        metal.dispose();
        env.dispose();
        pmrem.dispose();
        renderer.dispose();
        canvas.remove();
      };
    };

    // Load three.js only once the hero is about to be seen.
    const gate = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          gate.disconnect();
          void start();
        }
      },
      { rootMargin: "200px" },
    );
    gate.observe(host);
    return () => {
      disposed = true;
      gate.disconnect();
      cleanup?.();
    };
  }, []);

  return (
    <div ref={box} className={`ql-mark3d ${ready ? "is-ready" : ""} ${className}`} aria-hidden="true">
      <img src="/art/mark-3d.webp" alt="" className="ql-mark3d-poster" width={884} height={960} decoding="async" />
    </div>
  );
}
