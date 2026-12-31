import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { WeaponDef } from '../data/weapons';
import { buildWeapon3D } from '../game/WeaponModel3D';

interface WeaponPreview3DProps {
  weapon: WeaponDef;
  namedSkinId: string;
  wrapId: string;
  charmId: string;
}

export const WeaponPreview3D: React.FC<WeaponPreview3DProps> = ({
  weapon,
  namedSkinId,
  wrapId,
  charmId,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<{
    scene: THREE.Scene;
    modelHolder: THREE.Group;
    yaw: number;
    pitch: number;
    yawVel: number;
    dragging: boolean;
    lastX: number;
    lastY: number;
  } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const width = el.clientWidth || 340;
    const height = el.clientHeight || 210;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.05, 50);
    camera.position.set(0, 0.18, 1.32);
    camera.lookAt(0, 0.0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const amb = new THREE.AmbientLight(0xffffff, 1.35);
    scene.add(amb);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    keyLight.position.set(2.5, 3.5, 2.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.1);
    rimLight.position.set(-2.5, 1.0, -2.0);
    scene.add(rimLight);

    const modelHolder = new THREE.Group();
    scene.add(modelHolder);

    stateRef.current = {
      scene,
      modelHolder,
      yaw: -Math.PI * 0.36,
      pitch: 0.12,
      yawVel: 0,
      dragging: false,
      lastX: 0,
      lastY: 0,
    };

    let animId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const st = stateRef.current;
      if (st) {
        if (!st.dragging) {
          st.yaw += dt * 0.72;
          st.yawVel *= 0.9;
        }
        st.modelHolder.rotation.set(st.pitch, st.yaw, 0);
        st.modelHolder.position.y = Math.sin(clock.elapsedTime * 2.0) * 0.02;

        // Swing charm dynamically as you spin the weapon!
        const charm = st.modelHolder.getObjectByName('charmPivot');
        if (charm) {
          charm.rotation.z = Math.sin(clock.elapsedTime * 3.8) * 0.16 + st.yawVel * 3.5;
          charm.rotation.x = Math.cos(clock.elapsedTime * 2.9) * 0.12;
        }
      }
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!el) return;
      const w = el.clientWidth || 340;
      const h = el.clientHeight || 210;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    const st = stateRef.current;
    if (!st) return;
    while (st.modelHolder.children.length > 0) {
      st.modelHolder.remove(st.modelHolder.children[0]);
    }
    const model = buildWeapon3D(weapon, {
      namedSkinId,
      wrapId,
      charmId,
      includeHands: false,
    });
    const box = new THREE.Box3().setFromObject(model);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.35);
    const scale = 0.84 / maxDim;
    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    st.modelHolder.add(model);
  }, [weapon, namedSkinId, wrapId, charmId]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!stateRef.current) return;
    stateRef.current.dragging = true;
    stateRef.current.lastX = e.clientX;
    stateRef.current.lastY = e.clientY;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const st = stateRef.current;
    if (!st || !st.dragging) return;
    const dx = e.clientX - st.lastX;
    const dy = e.clientY - st.lastY;
    st.lastX = e.clientX;
    st.lastY = e.clientY;
    st.yawVel = dx * 0.012;
    st.yaw += dx * 0.012;
    st.pitch = Math.max(-0.65, Math.min(0.65, st.pitch + dy * 0.01));
  };

  const handlePointerUp = () => {
    if (stateRef.current) stateRef.current.dragging = false;
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="relative w-full h-44 sm:h-48 rounded-xl bg-[#111317] border-2 border-white/15 cursor-grab active:cursor-grabbing overflow-hidden game-touch-layer"
      title="Drag to inspect 3D Weapon, Skin, Wrap & Charm"
    />
  );
};
