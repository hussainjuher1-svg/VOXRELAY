import { useEffect, useRef } from 'react';
import { Sparkles } from 'lucide-react';
import './companion.css';

export type CompanionState = 'idle' | 'attentive' | 'thinking' | 'speaking';

/** A procedural, articulated WebGL character. No camera or microphone is used. */
export function Companion({ state = 'idle', className = '', paused = false }: { state?: CompanionState; className?: string; paused?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const activity = useRef(state);
  const isPaused = useRef(paused);

  useEffect(() => { activity.current = state; isPaused.current = paused; host.current?.dispatchEvent(new Event('companion-state')); }, [state, paused]);

  useEffect(() => {
    const container = host.current;
    if (!container || typeof window.WebGLRenderingContext === 'undefined') return;
    let disposed = false;
    let cleanup = () => {};
    // The 3D engine is loaded only when a character is actually mounted.
    void import('three').then((THREE) => {
      if (disposed) return;
      let renderer: import('three').WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
      } catch {
        return;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.23;
      container.appendChild(renderer.domElement);
      container.dataset.ready = 'true';
      renderer.domElement.setAttribute('aria-hidden', 'true');

      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-1.55, 1.55, 1.8, -1.8, .1, 20);
      camera.position.set(0, .1, 7);
      camera.lookAt(0, 0, 0);
      scene.add(new THREE.HemisphereLight(0xfff7ed, 0x786c5d, 2.05));
      const key = new THREE.DirectionalLight(0xffedcf, 3.5); key.position.set(-3, 4, 6); scene.add(key);
      const rim = new THREE.DirectionalLight(0xffe5ca, 2.2); rim.position.set(4, 2, -2); scene.add(rim);
      const fill = new THREE.PointLight(0xffca96, 20, 15); fill.position.set(3, 1, 4); scene.add(fill);

      const pearl = new THREE.MeshPhysicalMaterial({ color: 0xe9dfcf, metalness: .12, roughness: .33, clearcoat: .7, clearcoatRoughness: .22 });
      const dark = new THREE.MeshPhysicalMaterial({ color: 0x100f0d, metalness: .26, roughness: .17, clearcoat: 1, clearcoatRoughness: .08 });
      const joint = new THREE.MeshStandardMaterial({ color: 0x25221e, metalness: .55, roughness: .29 });
      const gold = new THREE.MeshStandardMaterial({ color: 0xc39c78, metalness: .58, roughness: .3 });
      const light = new THREE.MeshStandardMaterial({ color: 0xfff3df, emissive: 0xffc983, emissiveIntensity: 2.6, roughness: .2 });
      const sheen = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .19, depthWrite: false });
      const sphere = new THREE.SphereGeometry(1, 40, 28);
      const root = new THREE.Group(); scene.add(root);
      const form = (parent: import('three').Object3D, material: import('three').Material, pos: [number, number, number], scale: [number, number, number]) => {
        const mesh = new THREE.Mesh(sphere, material);
        mesh.position.set(...pos); mesh.scale.set(...scale); parent.add(mesh); return mesh;
      };
      // A single tapered shell, with no legs or floating accessories.
      const shellGeometry = new THREE.SphereGeometry(1, 48, 32);
      const vertices = shellGeometry.attributes.position;
      for (let i = 0; i < vertices.count; i++) {
        const y = vertices.getY(i);
        const taper = .92 + .08 * y;
        vertices.setX(i, vertices.getX(i) * taper);
        vertices.setZ(i, vertices.getZ(i) * taper);
      }
      shellGeometry.computeVertexNormals();
      const body = new THREE.Group(); body.position.set(.10, -.47, 0); body.rotation.z = .05; root.add(body);
      form(body, joint, [0, .52, 0], [.20, .10, .17]);
      const shell = new THREE.Mesh(shellGeometry, pearl);
      shell.scale.set(.72, .80, .44); body.add(shell);
      // A discreet relay inlay, rather than a copied logo.
      form(body, gold, [0, .03, .404], [.042, .083, .013]).rotation.z = -.45;
      form(body, gold, [-.052, -.045, .397], [.032, .062, .012]).rotation.z = -.45;
      form(body, gold, [.052, -.045, .397], [.032, .062, .012]).rotation.z = -.45;

      // One continuous raised arm and a quiet balancing arm.
      const raisedArm = new THREE.Group(); raisedArm.position.set(-.47, .34, .05); raisedArm.rotation.z = .85; body.add(raisedArm);
      form(raisedArm, joint, [0, 0, 0], [.15, .12, .15]);
      form(raisedArm, pearl, [0, .38, 0], [.16, .50, .16]);
      form(raisedArm, dark, [0, .82, .01], [.135, .10, .14]);
      const restingArm = new THREE.Group(); restingArm.position.set(.47, .27, -.03); restingArm.rotation.z = .22; body.add(restingArm);
      form(restingArm, joint, [0, 0, 0], [.13, .13, .13]);
      form(restingArm, pearl, [0, -.29, 0], [.14, .34, .15]);
      form(restingArm, dark, [0, -.58, .015], [.11, .065, .115]);

      const head = new THREE.Group(); head.position.set(.06, .69, 0); root.add(head);
      form(head, pearl, [0, 0, 0], [.88, .66, .52]);
      form(head, dark, [0, -.015, .45], [.73, .49, .16]);
      form(head, sheen, [-.32, .27, .585], [.18, .025, .01]).rotation.z = -.30;
      const eyes: import('three').Group[] = [];
      for (const side of [-1, 1]) {
        const eye = new THREE.Group(); eye.position.set(side * .285, .035, .605); eye.rotation.z = -.14; head.add(eye); eyes.push(eye);
        form(eye, light, [0, 0, 0], [.045, .135, .018]);
      }
      const mouth = form(head, light, [0, -.27, .595], [.045, .001, .01]);

      let width = 1, height = 1, frame = 0, running = false, intersecting = true;
      let gazeX = 0, gazeY = 0, lookX = 0, lookY = 0;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
      const clock = new THREE.Clock();
      const resize = () => {
        width = container.clientWidth || 120; height = container.clientHeight || 150;
        renderer.setSize(width, height, false);
        const aspect = width / height;
        camera.top = 1.75; camera.bottom = -1.75; camera.left = -1.75 * aspect; camera.right = 1.75 * aspect;
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
      };
      const pointer = (event: PointerEvent) => {
        if (reduced.matches || event.pointerType === 'touch') return;
        gazeX = Math.max(-1, Math.min(1, (event.clientX / Math.max(window.innerWidth, 1) - .5) * 2));
        gazeY = Math.max(-1, Math.min(1, (event.clientY / Math.max(window.innerHeight, 1) - .5) * 2));
      };
      const draw = () => {
        if (!running || disposed) return;
        const t = clock.getElapsedTime();
        const state = activity.current;
        lookX += ((state === 'thinking' ? -.32 : gazeX) - lookX) * .045;
        lookY += ((state === 'thinking' ? -.35 : gazeY) - lookY) * .045;
        root.position.y = Math.sin(t * 1.15) * .035;
        root.rotation.z = Math.sin(t * .62) * .025;
        root.rotation.y = Math.sin(t * .42) * .055;
        head.rotation.y = lookX * .18 + Math.sin(t * .48) * .035;
        head.rotation.x = lookY * .1;
        head.rotation.z = (state === 'thinking' ? -.16 : state === 'attentive' ? -.10 : -.13) + Math.sin(t * .7) * .025;
        raisedArm.rotation.z = .85 + Math.sin(t * .8) * .045 + (state === 'thinking' ? .10 : 0);
        restingArm.rotation.z = .22 + Math.sin(t * .8 + .8) * .035 + (state === 'speaking' ? .07 : 0);
        const cycle = t % 4.7;
        const blink = cycle > 4.43 && cycle < 4.61 ? Math.max(.09, Math.abs(cycle - 4.52) / .09) : 1;
        eyes.forEach((eye, i) => {
          eye.position.x = (i === 0 ? -.285 : .285) + lookX * .045;
          eye.position.y = .035 - lookY * .025;
          eye.scale.y = blink * (state === 'thinking' ? .68 : state === 'attentive' ? 1.08 : 1);
        });
        mouth.scale.y = state === 'speaking' ? .008 + Math.abs(Math.sin(t * 9)) * .018 : .001;
        renderer.render(scene, camera);
        frame = window.requestAnimationFrame(draw);
      };
      const staticPose = () => {
        const state = activity.current;
        head.rotation.z = state === 'thinking' ? -.16 : state === 'attentive' ? -.10 : -.13;
        eyes.forEach((eye) => { eye.scale.y = state === 'thinking' ? .68 : 1; });
        mouth.scale.y = state === 'speaking' ? .025 : .001;
        renderer.render(scene, camera);
      };
      const update = () => {
        const shouldRun = !disposed && !document.hidden && intersecting && !reduced.matches && !isPaused.current;
        if (shouldRun && !running) { running = true; clock.start(); frame = requestAnimationFrame(draw); }
        if (!shouldRun && running) { running = false; cancelAnimationFrame(frame); clock.stop(); }
        if (reduced.matches) staticPose();
      };
      const onState = () => { update(); if (reduced.matches && !isPaused.current) staticPose(); };
      const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
      observer?.observe(container);
      const visibility = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((entries) => { intersecting = entries[0]?.isIntersecting ?? true; update(); }) : null;
      visibility?.observe(container);
      window.addEventListener('pointermove', pointer, { passive: true });
      window.addEventListener('resize', resize);
      document.addEventListener('visibilitychange', update);
      reduced.addEventListener('change', update);
      container.addEventListener('companion-state', onState);
      resize(); update();
      cleanup = () => {
        running = false; cancelAnimationFrame(frame); observer?.disconnect(); visibility?.disconnect();
        window.removeEventListener('pointermove', pointer); window.removeEventListener('resize', resize);
        document.removeEventListener('visibilitychange', update); reduced.removeEventListener('change', update); container.removeEventListener('companion-state', onState);
        const geometries = new Set<import('three').BufferGeometry>();
        const materials = new Set<import('three').Material>();
        scene.traverse((obj) => { if (obj instanceof THREE.Mesh) { geometries.add(obj.geometry); (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach((material) => materials.add(material)); } });
        geometries.forEach((geometry) => geometry.dispose()); materials.forEach((material) => material.dispose());
        renderer.dispose(); renderer.domElement.remove(); delete container.dataset.ready;
      };
      if (disposed) cleanup();
    }).catch(() => { /* Leave the lightweight fallback visible if WebGL fails. */ });
    return () => { disposed = true; cleanup(); };
  }, []);

  return <div ref={host} className={`vox-companion ${className}`} data-state={state} data-paused={paused ? 'true' : 'false'} aria-hidden="true"><span className="vox-companion-fallback"><Sparkles size={25} strokeWidth={1.5} /></span></div>;
}
