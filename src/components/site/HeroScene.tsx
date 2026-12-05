"use client";

import { useEffect, useRef } from "react";

/**
 * Home hero 3D scene: a living "warehouse" of inventory blocks with an RFID-style scan
 * beam sweeping across it, lighting up every item it reads. Follows the pointer and eases
 * back as the page scrolls.
 *
 * three.js loads lazily (own chunk). The scene pauses when off-screen or the tab is hidden,
 * draws one still frame for prefers-reduced-motion, and silently does nothing if WebGL is
 * unavailable (the hero's CSS gradient stays as the fallback).
 */
export default function HeroScene({ className = "" }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};

    import("three").then((THREE) => {
      if (disposed) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const small = window.innerWidth < 768;

      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: !small, alpha: true, powerPreference: "high-performance" });
      } catch {
        return; // no WebGL: keep the CSS background
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 1.75));
      renderer.setSize(host.clientWidth, host.clientHeight);
      renderer.domElement.setAttribute("aria-hidden", "true");
      renderer.domElement.style.display = "block";
      host.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog(0x0b0a12, 16, 46);

      const camera = new THREE.PerspectiveCamera(38, host.clientWidth / host.clientHeight, 0.1, 100);

      scene.add(new THREE.HemisphereLight(0xb48cff, 0x0b0a12, 1.2));
      const sun = new THREE.DirectionalLight(0xffffff, 1.7);
      sun.position.set(-10, 22, 12);
      scene.add(sun);
      const beamLight = new THREE.PointLight(0x33e7f5, 60, 14, 2);
      scene.add(beamLight);

      // Floor
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(120, 120),
        new THREE.MeshStandardMaterial({ color: 0x100c1d, roughness: 1, metalness: 0 })
      );
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);
      const grid = new THREE.GridHelper(120, 130, 0x33206a, 0x1a1430);
      grid.position.y = 0.005;
      scene.add(grid);

      // Inventory blocks
      const COLS = small ? 24 : 44;
      const ROWS = small ? 16 : 26;
      const GAP = 0.92;
      const W = COLS * GAP;
      const D = ROWS * GAP;
      const count = COLS * ROWS;
      const geo = new THREE.BoxGeometry(0.76, 1, 0.76);
      geo.translate(0, 0.5, 0); // grow upward from the floor
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.3 });
      const blocks = new THREE.InstancedMesh(geo, mat, count);
      const seeds = Float32Array.from({ length: count }, () => Math.random());
      const base = new THREE.Color(0x26184a);
      const hi = new THREE.Color(0x8110ff);
      const scan = new THREE.Color(0x33e7f5);
      const tmp = new THREE.Color();
      for (let i = 0; i < count; i++) blocks.setColorAt(i, base);
      scene.add(blocks);

      // Scan beam: a light curtain + a bright line on the floor
      const curtain = new THREE.Mesh(
        new THREE.PlaneGeometry(D + 4, 5),
        new THREE.MeshBasicMaterial({
          color: 0x33e7f5,
          transparent: true,
          opacity: 0.09,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      curtain.rotation.y = Math.PI / 2;
      curtain.position.y = 2.5;
      scene.add(curtain);
      const laser = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.05, D + 4),
        new THREE.MeshBasicMaterial({ color: 0x8bd3ff })
      );
      laser.position.y = 0.03;
      scene.add(laser);

      // Floating data particles
      const P = small ? 140 : 320;
      const pPos = new Float32Array(P * 3);
      for (let i = 0; i < P; i++) {
        pPos[i * 3] = (Math.random() - 0.5) * W * 1.2;
        pPos[i * 3 + 1] = Math.random() * 9;
        pPos[i * 3 + 2] = (Math.random() - 0.5) * D * 1.2;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
      const pMat = new THREE.PointsMaterial({
        color: 0xc4a3ff,
        size: 0.07,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const particles = new THREE.Points(pGeo, pMat);
      scene.add(particles);

      const dummy = new THREE.Object3D();
      const pointer = { x: 0, y: 0 };
      const eased = { x: 0, y: 0 };

      const frame = (ms: number) => {
        const t = ms * 0.001;
        const sweep = W + 10;
        const beamX = -W / 2 - 5 + ((t * 3.2) % sweep);

        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const i = r * COLS + c;
            const x = (c - COLS / 2 + 0.5) * GAP;
            const z = (r - ROWS / 2 + 0.5) * GAP;
            const wave = Math.sin(x * 0.33 + t * 0.7) * 0.5 + Math.cos(z * 0.42 + t * 0.55) * 0.5;
            const k = Math.max(0, 1 - Math.abs(x - beamX) / 1.7); // closeness to the beam
            const h = 0.3 + (wave + 1) * 0.55 + seeds[i] * 0.45 + k * k * 1.3;
            dummy.position.set(x, 0, z);
            dummy.scale.set(1, h, 1);
            dummy.updateMatrix();
            blocks.setMatrixAt(i, dummy.matrix);
            tmp.copy(base).lerp(hi, Math.min(1, (wave + 1) * 0.22 + seeds[i] * 0.22)).lerp(scan, k);
            blocks.setColorAt(i, tmp);
          }
        }
        blocks.instanceMatrix.needsUpdate = true;
        if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true;

        curtain.position.x = beamX;
        laser.position.x = beamX;
        beamLight.position.set(beamX, 2.4, 0);
        particles.rotation.y = t * 0.025;
        particles.position.y = Math.sin(t * 0.4) * 0.3;

        eased.x += (pointer.x - eased.x) * 0.045;
        eased.y += (pointer.y - eased.y) * 0.045;
        const s = Math.min(window.scrollY / window.innerHeight, 1);
        camera.position.set(eased.x * 3.2, 12.5 - eased.y * 1.6 + s * 5, 23 - s * 3);
        camera.lookAt(eased.x * 0.8, 0.6, 0);
        renderer.render(scene, camera);
      };

      const onPointer = (e: PointerEvent) => {
        pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
      };

      let visible = true;
      const sync = () => renderer.setAnimationLoop(!reduce && visible && !document.hidden ? frame : null);
      const io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        sync();
      });
      io.observe(host);
      document.addEventListener("visibilitychange", sync);
      if (!reduce) window.addEventListener("pointermove", onPointer, { passive: true });

      const ro = new ResizeObserver(() => {
        const w = host.clientWidth;
        const h = host.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        if (reduce) frame(9000);
      });
      ro.observe(host);

      frame(9000); // first (or only) frame
      sync();

      cleanup = () => {
        renderer.setAnimationLoop(null);
        io.disconnect();
        ro.disconnect();
        document.removeEventListener("visibilitychange", sync);
        window.removeEventListener("pointermove", onPointer);
        scene.traverse((o) => {
          const m = o as InstanceType<typeof THREE.Mesh>;
          m.geometry?.dispose?.();
          const mm = m.material as { dispose?: () => void } | { dispose?: () => void }[] | undefined;
          if (Array.isArray(mm)) mm.forEach((x) => x.dispose?.());
          else mm?.dispose?.();
        });
        renderer.dispose();
        renderer.domElement.remove();
      };
    });

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return <div ref={hostRef} className={className} />;
}
