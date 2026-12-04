import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export function ForensicCanvas3D({ subtle = false }: { subtle?: boolean }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x1a0418, 0.0085);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 1000);
    camera.position.set(0, 0, 50);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    // Cyber grid floor in deep aubergine & marigold
    const gridHelper = new THREE.GridHelper(160, 40, 0xe88800, 0x3a0f34);
    gridHelper.position.y = -22;
    const gridMaterials = Array.isArray(gridHelper.material)
      ? gridHelper.material
      : [gridHelper.material];
    gridMaterials.forEach((mat) => {
      mat.opacity = 0.28;
      mat.transparent = true;
    });
    scene.add(gridHelper);

    // Cyber particle nebula
    const particlesCount = 700;
    const posArray = new Float32Array(particlesCount * 3);
    const colorsArray = new Float32Array(particlesCount * 3);

    const colorAubergine = new THREE.Color('#3A0F34');
    const colorMarigold = new THREE.Color('#E88800');
    const colorSilver = new THREE.Color('#DDE3E8');

    for (let i = 0; i < particlesCount * 3; i += 3) {
      posArray[i] = (Math.random() - 0.5) * 130;
      posArray[i + 1] = (Math.random() - 0.5) * 90;
      posArray[i + 2] = (Math.random() - 0.5) * 80;

      const rand = Math.random();
      const c = rand > 0.65 ? colorMarigold : rand > 0.35 ? colorSilver : colorAubergine;
      colorsArray[i] = c.r;
      colorsArray[i + 1] = c.g;
      colorsArray[i + 2] = c.b;
    }

    const particlesGeo = new THREE.BufferGeometry();
    particlesGeo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
    particlesGeo.setAttribute('color', new THREE.BufferAttribute(colorsArray, 3));

    const particlesMat = new THREE.PointsMaterial({
      size: 1.4,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
    });

    const particlesMesh = new THREE.Points(particlesGeo, particlesMat);
    scene.add(particlesMesh);

    // Composite 3D Floating Forensic Shield & Neo-Brutalist Wireframe Assembly
    const neoGroup = new THREE.Group();

    const boxGeo = new THREE.BoxGeometry(22, 14, 2.5);
    const boxEdges = new THREE.EdgesGeometry(boxGeo);
    const boxLineMat = new THREE.LineBasicMaterial({
      color: 0xe88800,
      transparent: true,
      opacity: 0.45,
    });
    const wireframeBox = new THREE.LineSegments(boxEdges, boxLineMat);
    neoGroup.add(wireframeBox);

    const ringGeo1 = new THREE.TorusGeometry(14, 0.08, 16, 80);
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: 0xdde3e8,
      wireframe: true,
      transparent: true,
      opacity: 0.3,
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = Math.PI / 3;
    neoGroup.add(ring1);

    const ringGeo2 = new THREE.TorusGeometry(11, 0.09, 16, 70);
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0xe88800,
      wireframe: true,
      transparent: true,
      opacity: 0.5,
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.y = Math.PI / 4;
    neoGroup.add(ring2);

    const coreGeo = new THREE.OctahedronGeometry(4.2, 0);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x3a0f34,
      emissive: 0x20041f,
      roughness: 0.35,
      metalness: 0.6,
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    neoGroup.add(coreMesh);

    neoGroup.position.set(0, 2, -10);
    scene.add(neoGroup);

    // Three-point warm/cool lighting
    const hemiLight = new THREE.HemisphereLight(0xdde3e8, 0x1a0418, 0.85);
    scene.add(hemiLight);

    const pLightOrange = new THREE.PointLight(0xe88800, 3.2, 95);
    pLightOrange.position.set(20, 20, 20);
    scene.add(pLightOrange);

    const pLightViolet = new THREE.PointLight(0x781c6a, 4.0, 100);
    pLightViolet.position.set(-25, -15, 15);
    scene.add(pLightViolet);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let mouseX = 0;
    let mouseY = 0;
    let targetX = 0;
    let targetY = 0;

    const handleMouseMove = (e: MouseEvent) => {
      mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };

    const handleContextRestored = () => {
      setContextLost(false);
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('resize', handleResize);
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const renderFrame = (elapsedTime: number) => {
      targetX += (mouseX - targetX) * 0.05;
      targetY += (mouseY - targetY) * 0.05;

      neoGroup.rotation.y = elapsedTime * 0.18 + targetX * 0.4;
      neoGroup.rotation.x = Math.sin(elapsedTime * 0.3) * 0.12 + targetY * 0.25;
      neoGroup.position.y = 2 + Math.sin(elapsedTime * 0.8) * 1.4;

      ring1.rotation.z = elapsedTime * 0.25;
      ring2.rotation.y = -elapsedTime * 0.35;
      coreMesh.rotation.y = elapsedTime * 0.45;
      coreMesh.rotation.x = elapsedTime * 0.3;

      gridHelper.position.z = (elapsedTime * 4) % 4;

      particlesMesh.rotation.y = elapsedTime * 0.03;
      particlesMesh.rotation.x = elapsedTime * 0.015;

      camera.position.x += (targetX * 3.5 - camera.position.x) * 0.04;
      camera.position.y += (-targetY * 3.5 - camera.position.y) * 0.04;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
    };

    if (prefersReducedMotion) {
      renderFrame(0.4);
    } else {
      const tick = () => {
        if (disposed) return;
        const elapsedTime = clock.getElapsedTime();
        renderFrame(elapsedTime);
        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };
      tick();
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      boxGeo.dispose();
      boxEdges.dispose();
      boxLineMat.dispose();
      ringGeo1.dispose();
      ringMat1.dispose();
      ringGeo2.dispose();
      ringMat2.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      particlesGeo.dispose();
      particlesMat.dispose();
      gridHelper.geometry.dispose();
      gridMaterials.forEach((m) => m.dispose());
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return (
    <>
      <div
        ref={mountRef}
        aria-hidden="true"
        className="fixed inset-0 w-full h-full pointer-events-none z-0"
      />
      <div
        aria-hidden="true"
        className={`fixed inset-0 pointer-events-none z-0 transition-opacity duration-300 ${
          subtle || contextLost ? 'bg-[#1a0418]/80' : 'bg-[#1a0418]/65'
        }`}
      />
    </>
  );
}
