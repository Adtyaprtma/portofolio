// Interactive Three.js 3D Koi Pond scene (UMD-compatible: works on file://, Live Server, GitHub Pages & Netlify)
(() => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const toggleBtn = document.querySelector('[data-three-toggle]');
  const bgCanvas = document.getElementById('three-bg');
  const heroCanvas = document.getElementById('hero-3d');

  if (!window.THREE || (!bgCanvas && !heroCanvas)) {
    if (toggleBtn) toggleBtn.hidden = true;
    return;
  }

  const THREE = window.THREE;
  let isPaused = prefersReducedMotion;

  const syncToggleButton = () => {
    if (!toggleBtn) return;
    toggleBtn.setAttribute('aria-pressed', String(isPaused));
    toggleBtn.setAttribute('aria-label', isPaused ? 'Resume 3D pond animation' : 'Pause 3D pond animation');
    const label = toggleBtn.querySelector('[data-three-label]');
    if (label) label.textContent = isPaused ? '3D Paused' : '3D Active';
  };

  // ============================================================
  // Helper: Build an articulated 3D Koi Fish
  // ============================================================
  function createKoiFish(palette) {
    const fish = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: palette.body,
      roughness: 0.35,
      metalness: 0.1,
    });
    const spotMat = new THREE.MeshStandardMaterial({
      color: palette.spot,
      roughness: 0.38,
      metalness: 0.08,
    });
    const finMat = new THREE.MeshStandardMaterial({
      color: palette.fin,
      roughness: 0.45,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.2,
    });

    // Head + torso (elongated along +Z forward direction)
    const headGeo = new THREE.SphereGeometry(0.32, 16, 12);
    headGeo.scale(0.88, 0.62, 1.35);
    const head = new THREE.Mesh(headGeo, bodyMat);
    head.position.set(0, 0, 0.35);
    fish.add(head);

    // Eyes
    const eyeGeo = new THREE.SphereGeometry(0.045, 8, 8);
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(0.22, 0.06, 0.6);
    const rightEye = leftEye.clone();
    rightEye.position.x = -0.22;
    fish.add(leftEye, rightEye);

    // Dorsal color spot on head/back
    const spot1Geo = new THREE.SphereGeometry(0.21, 12, 10);
    spot1Geo.scale(0.9, 0.45, 1.15);
    const spot1 = new THREE.Mesh(spot1Geo, spotMat);
    spot1.position.set(0, 0.14, 0.3);
    fish.add(spot1);

    // Pectoral side fins (pivot groups for smooth flutter)
    const sideFinGeo = new THREE.ShapeGeometry(
      new THREE.Shape()
        .moveTo(0, 0)
        .quadraticCurveTo(0.42, 0.18, 0.52, -0.28)
        .quadraticCurveTo(0.2, -0.35, 0, -0.08)
    );
    const finL = new THREE.Group();
    finL.position.set(0.24, -0.06, 0.38);
    const finLMesh = new THREE.Mesh(sideFinGeo, finMat);
    finLMesh.rotation.x = Math.PI / 2;
    finL.add(finLMesh);
    fish.add(finL);

    const finR = new THREE.Group();
    finR.position.set(-0.24, -0.06, 0.38);
    const finRMesh = new THREE.Mesh(sideFinGeo, finMat);
    finRMesh.rotation.x = Math.PI / 2;
    finRMesh.scale.x = -1;
    finR.add(finRMesh);
    fish.add(finR);

    // Articulated mid segment
    const midPivot = new THREE.Group();
    midPivot.position.set(0, 0, -0.02);
    const midGeo = new THREE.SphereGeometry(0.26, 14, 10);
    midGeo.scale(0.78, 0.58, 1.35);
    const midMesh = new THREE.Mesh(midGeo, bodyMat);
    midMesh.position.set(0, 0, -0.22);
    midPivot.add(midMesh);

    const spot2Geo = new THREE.SphereGeometry(0.16, 10, 8);
    spot2Geo.scale(0.95, 0.42, 1.1);
    const spot2 = new THREE.Mesh(spot2Geo, spotMat);
    spot2.position.set(0, 0.11, -0.18);
    midPivot.add(spot2);

    // Dorsal fin
    const dorsalGeo = new THREE.ConeGeometry(0.05, 0.65, 6);
    dorsalGeo.scale(0.35, 1, 1);
    const dorsal = new THREE.Mesh(dorsalGeo, finMat);
    dorsal.rotation.x = -Math.PI * 0.42;
    dorsal.position.set(0, 0.2, -0.12);
    midPivot.add(dorsal);

    fish.add(midPivot);

    // Articulated rear segment
    const rearPivot = new THREE.Group();
    rearPivot.position.set(0, 0, -0.46);
    const rearGeo = new THREE.SphereGeometry(0.18, 12, 8);
    rearGeo.scale(0.65, 0.52, 1.45);
    const rearMesh = new THREE.Mesh(rearGeo, bodyMat);
    rearMesh.position.set(0, 0, -0.2);
    rearPivot.add(rearMesh);
    midPivot.add(rearPivot);

    // Articulated forked tail fin
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -0.42);
    const tailShape = new THREE.Shape()
      .moveTo(0, 0)
      .quadraticCurveTo(0.28, 0.36, 0.08, 0.55)
      .quadraticCurveTo(0, 0.22, -0.08, 0.55)
      .quadraticCurveTo(-0.28, 0.36, 0, 0);
    const tailGeo = new THREE.ShapeGeometry(tailShape);
    const tailMesh = new THREE.Mesh(tailGeo, finMat);
    tailMesh.rotation.x = -Math.PI / 2;
    tailPivot.add(tailMesh);
    rearPivot.add(tailPivot);

    // Soft underwater drop shadow plane right beneath fish
    const shadowGeo = new THREE.CircleGeometry(0.65, 16);
    shadowGeo.scale(0.55, 1.35, 1);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0.12, -0.6, -0.05);
    fish.add(shadow);

    return {
      group: fish,
      midPivot,
      rearPivot,
      tailPivot,
      finL,
      finR,
      shadowMat,
    };
  }

  // ============================================================
  // Helper: Build a floating Lily Pad (optional lotus flower)
  // ============================================================
  function createLilyPad(radius, withFlower) {
    const padGroup = new THREE.Group();

    const padGeo = new THREE.CircleGeometry(radius, 28, 0.18, Math.PI * 1.88);
    const padMat = new THREE.MeshStandardMaterial({
      color: 0x2f855a,
      roughness: 0.65,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.rotation.x = -Math.PI / 2;
    padGroup.add(pad);

    // Subtle darker center vein ring
    const veinGeo = new THREE.RingGeometry(radius * 0.08, radius * 0.14, 16);
    const veinMat = new THREE.MeshBasicMaterial({
      color: 0x68d391,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    const vein = new THREE.Mesh(veinGeo, veinMat);
    vein.rotation.x = -Math.PI / 2;
    vein.position.y = 0.01;
    padGroup.add(vein);

    if (withFlower) {
      const petalMat = new THREE.MeshStandardMaterial({
        color: 0xf9a8d4,
        roughness: 0.45,
        side: THREE.DoubleSide,
      });
      const centerMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        roughness: 0.5,
      });
      const flower = new THREE.Group();
      flower.position.y = 0.06;

      for (let i = 0; i < 8; i++) {
        const pGeo = new THREE.SphereGeometry(radius * 0.18, 8, 8);
        pGeo.scale(0.55, 0.3, 1.35);
        const petal = new THREE.Mesh(pGeo, petalMat);
        const angle = (i / 8) * Math.PI * 2;
        petal.position.set(Math.cos(angle) * radius * 0.22, 0.04, Math.sin(angle) * radius * 0.22);
        petal.rotation.y = -angle + Math.PI / 2;
        petal.rotation.x = -0.35;
        flower.add(petal);
      }

      const bud = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.13, 10, 8), centerMat);
      bud.position.y = 0.08;
      flower.add(bud);
      padGroup.add(flower);
    }

    return { group: padGroup, padMat };
  }

  // ============================================================
  // 1. Full-Viewport 3D Koi Pond Background (#three-bg)
  // ============================================================
  let pondState = null;
  if (bgCanvas) {
    try {
      const renderer = new THREE.WebGLRenderer({ canvas: bgCanvas, antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(window.innerWidth, window.innerHeight);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
      camera.position.set(0, 11.5, 6.2);
      camera.lookAt(0, 0, 0);

      // Lighting
      const ambient = new THREE.AmbientLight(0xffffff, 0.78);
      scene.add(ambient);

      const sunLight = new THREE.DirectionalLight(0xffffff, 0.9);
      sunLight.position.set(6, 14, 5);
      scene.add(sunLight);

      const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
      fillLight.position.set(-6, 8, -4);
      scene.add(fillLight);

      // Subtle translucent water tint plane
      const waterGeo = new THREE.PlaneGeometry(40, 28, 24, 18);
      const waterMat = new THREE.MeshStandardMaterial({
        color: 0x0f1f36,
        transparent: true,
        opacity: 0.42,
        roughness: 0.25,
        metalness: 0.2,
      });
      const water = new THREE.Mesh(waterGeo, waterMat);
      water.rotation.x = -Math.PI / 2;
      water.position.y = -0.15;
      scene.add(water);

      // Smooth pebbles deep on the pond floor
      const pebbles = [];
      const pebbleGeo = new THREE.DodecahedronGeometry(0.42, 1);
      const pebbleMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.85,
        metalness: 0.05,
        transparent: true,
        opacity: 0.45,
      });
      for (let i = 0; i < 16; i++) {
        const p = new THREE.Mesh(pebbleGeo, pebbleMat);
        p.position.set((Math.random() - 0.5) * 18, -1.25, (Math.random() - 0.5) * 12);
        const s = 0.6 + Math.random() * 1.1;
        p.scale.set(s * 1.3, s * 0.42, s);
        p.rotation.y = Math.random() * Math.PI;
        scene.add(p);
        pebbles.push(p);
      }

      // Floating lily pads with a couple of lotus flowers
      const lilySpecs = [
        { x: -6.2, z: -3.2, r: 0.95, flower: true },
        { x: -4.8, z: -2.4, r: 0.62, flower: false },
        { x: 6.4, z: -2.8, r: 1.05, flower: false },
        { x: 5.1, z: -1.8, r: 0.72, flower: true },
        { x: -5.5, z: 3.1, r: 0.85, flower: false },
        { x: 6.0, z: 3.4, r: 0.78, flower: false },
      ];
      const lilies = lilySpecs.map((spec, idx) => {
        const pad = createLilyPad(spec.r, spec.flower);
        pad.group.position.set(spec.x, 0.02, spec.z);
        pad.group.rotation.y = idx * 1.4;
        scene.add(pad.group);
        return { ...pad, baseX: spec.x, baseZ: spec.z, phase: idx * 1.3 };
      });

      // Swimming Koi fish
      const palettes = [
        { body: 0xf8fafc, spot: 0xf97316, fin: 0xfed7aa }, // Kohaku (white & orange)
        { body: 0xf97316, spot: 0xfef3c7, fin: 0xffedd5 }, // Orange & cream
        { body: 0xfbbf24, spot: 0xef4444, fin: 0xfef08a }, // Gold & red
        { body: 0xe2e8f0, spot: 0x3b82f6, fin: 0xcbd5e1 }, // Pearl & blue
        { body: 0xef4444, spot: 0xf8fafc, fin: 0xfecaca }, // Crimson & white
      ];

      const isMobile = window.innerWidth < 768;
      const fishCount = isMobile ? 4 : 6;
      const fishList = [];

      for (let i = 0; i < fishCount; i++) {
        const koi = createKoiFish(palettes[i % palettes.length]);
        const scale = (isMobile ? 0.88 : 1.0) + (i % 2) * 0.16;
        koi.group.scale.setScalar(scale);

        const angle = (i / fishCount) * Math.PI * 2;
        const radiusX = 4.6 + (i % 2) * 2.1;
        const radiusZ = 2.8 + (i % 3) * 1.05;
        const speed = 0.24 + i * 0.045;
        const dir = i % 2 === 0 ? 1 : -1;

        scene.add(koi.group);
        fishList.push({
          ...koi,
          isGLB: false,
          angle,
          radiusX,
          radiusZ,
          speed,
          dir,
          yDepth: -0.22 - (i % 2) * 0.2,
          phase: i * 1.7,
        });
      }

      // Upgrade background fish on index.html to assets/models/koi-base.glb when served via HTTP(S)
      if (window.location.protocol !== 'file:' && window.THREE.GLTFLoader) {
        const gltfLoader = new THREE.GLTFLoader();
        gltfLoader.load(
          'assets/models/koi-base.glb',
          (gltf) => {
            let firstMesh = null;
            gltf.scene.traverse((obj) => {
              if (obj.isMesh && !firstMesh) firstMesh = obj;
            });
            if (!firstMesh || !firstMesh.geometry) return;

            const baseGeo = firstMesh.geometry.clone();
            baseGeo.computeBoundingBox();
            const bb = baseGeo.boundingBox;
            const center = new THREE.Vector3();
            bb.getCenter(center);
            baseGeo.translate(-center.x, -center.y, -center.z);
            // Face snout forward (+Z)
            baseGeo.rotateY(Math.PI);
            const size = new THREE.Vector3();
            bb.getSize(size);
            const s = 1.9 / Math.max(size.x, size.z, 0.001);
            baseGeo.scale(s, s, s);
            baseGeo.computeVertexNormals();

            fishList.forEach((f, idx) => {
              const p = palettes[idx % palettes.length];
              const mat = new THREE.MeshStandardMaterial({
                color: idx % 2 === 0 ? p.spot : p.body,
                roughness: 0.3,
                metalness: 0.15,
                side: THREE.DoubleSide,
              });
              const uniforms = {
                uTime: { value: 0 },
                uPhase: { value: f.phase },
              };
              mat.userData.swim = uniforms;
              mat.onBeforeCompile = (shader) => {
                shader.uniforms.uTime = uniforms.uTime;
                shader.uniforms.uPhase = uniforms.uPhase;
                shader.vertexShader =
                  'uniform float uTime;\nuniform float uPhase;\n' + shader.vertexShader;
                shader.vertexShader = shader.vertexShader.replace(
                  '#include <begin_vertex>',
                  [
                    '#include <begin_vertex>',
                    'float spineT = clamp((0.85 - transformed.z) / 1.7, 0.0, 1.0);',
                    'float amp = (0.04 + spineT * spineT * 0.96) * 0.22;',
                    'transformed.x += sin(uTime * 5.6 + uPhase - spineT * 4.2) * amp;',
                  ].join('\n')
                );
              };
              const m = new THREE.Mesh(baseGeo, mat);
              const g = new THREE.Group();
              g.add(m);
              g.position.copy(f.group.position);
              g.rotation.copy(f.group.rotation);
              g.scale.copy(f.group.scale);
              scene.remove(f.group);
              scene.add(g);
              f.group = g;
              f.glbMesh = m;
              f.glbMat = mat;
              f.isGLB = true;
            });
          },
          undefined,
          () => {}
        );
      }

      // Dynamic water ripples
      const ripples = [];
      const rippleGeo = new THREE.RingGeometry(0.18, 0.24, 32);

      const spawnRipple = (x, z, maxScale = 4.2) => {
        const isDark = document.documentElement.classList.contains('dark');
        const mat = new THREE.MeshBasicMaterial({
          color: isDark ? 0x93c5fd : 0xffffff,
          transparent: true,
          opacity: isDark ? 0.4 : 0.58,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(rippleGeo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(x, 0.03, z);
        scene.add(mesh);
        ripples.push({ mesh, mat, age: 0, life: 2.2, maxScale });
      };

      // Clicking anywhere spawns a pond ripple
      window.addEventListener('pointerdown', (e) => {
        const nx = (e.clientX / window.innerWidth) * 2 - 1;
        const ny = -(e.clientY / window.innerHeight) * 2 + 1;
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera({ x: nx, y: ny }, camera);
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        const hit = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(plane, hit)) {
          spawnRipple(hit.x, hit.z, 3.6);
        }
      });

      const applyTheme = () => {
        const isDark = document.documentElement.classList.contains('dark');
        if (isDark) {
          waterMat.color.setHex(0x0b1628);
          waterMat.opacity = 0.42;
          ambient.intensity = 0.72;
          sunLight.color.setHex(0xc7d2fe);
          sunLight.intensity = 0.85;
          pebbleMat.color.setHex(0x334155);
          pebbleMat.opacity = 0.42;
          lilies.forEach((l) => l.padMat.color.setHex(0x1f6b47));
          fishList.forEach((f) => { f.shadowMat.opacity = 0.22; });
        } else {
          waterMat.color.setHex(0xbae6fd);
          waterMat.opacity = 0.34;
          ambient.intensity = 0.92;
          sunLight.color.setHex(0xfffbeb);
          sunLight.intensity = 1.05;
          pebbleMat.color.setHex(0x94a3b8);
          pebbleMat.opacity = 0.35;
          lilies.forEach((l) => l.padMat.color.setHex(0x2f855a));
          fishList.forEach((f) => { f.shadowMat.opacity = 0.14; });
        }
      };

      const resize = () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
      };

      applyTheme();
      window.addEventListener('resize', resize);

      pondState = {
        renderer,
        scene,
        camera,
        fishList,
        lilies,
        ripples,
        spawnRipple,
        applyTheme,
        lastRippleTime: 0,
      };
    } catch {
      pondState = null;
    }
  }

  // ============================================================
  // 2. Hero Mini 3D Koi Preview (#hero-3d, drag to rotate)
  // ============================================================
  let heroState = null;
  if (heroCanvas) {
    try {
      const container = heroCanvas.parentElement;
      const getSize = () => ({
        w: Math.max(200, container?.clientWidth || 320),
        h: Math.max(200, container?.clientHeight || 260),
      });

      const initial = getSize();
      const renderer = new THREE.WebGLRenderer({ canvas: heroCanvas, antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(initial.w, initial.h, false);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(38, initial.w / initial.h, 0.1, 50);
      camera.position.set(0, 2.35, 3.6);
      camera.lookAt(0, 0, 0);

      scene.add(new THREE.AmbientLight(0xffffff, 0.85));
      const key = new THREE.DirectionalLight(0xffffff, 1.0);
      key.position.set(3, 6, 4);
      scene.add(key);

      const stage = new THREE.Group();
      scene.add(stage);

      // Circular miniature water disc
      const pondDisc = new THREE.Mesh(
        new THREE.CircleGeometry(1.55, 40),
        new THREE.MeshStandardMaterial({
          color: 0x0ea5e9,
          transparent: true,
          opacity: 0.2,
          roughness: 0.2,
        })
      );
      pondDisc.rotation.x = -Math.PI / 2;
      pondDisc.position.y = -0.35;
      stage.add(pondDisc);

      // Featured swimming koi inside hero preview
      const koi = createKoiFish({ body: 0xf8fafc, spot: 0xf97316, fin: 0xfed7aa });
      koi.group.scale.setScalar(1.12);
      stage.add(koi.group);

      // Mini lily pad with lotus flower
      const lotusPad = createLilyPad(0.55, true);
      lotusPad.group.position.set(0.85, -0.32, -0.65);
      stage.add(lotusPad.group);

      const applyTheme = () => {
        const isDark = document.documentElement.classList.contains('dark');
        pondDisc.material.color.setHex(isDark ? 0x38bdf8 : 0x0284c7);
        pondDisc.material.opacity = isDark ? 0.18 : 0.22;
        lotusPad.padMat.color.setHex(isDark ? 0x1f6b47 : 0x2f855a);
      };
      applyTheme();

      let isDragging = false;
      let prevX = 0;
      let prevY = 0;
      let userRotY = 0.55;
      let userRotX = 0;

      heroCanvas.addEventListener('pointerdown', (e) => {
        e.stopPropagation(); // Keep hero drag separate from pond ripple click
        isDragging = true;
        prevX = e.clientX;
        prevY = e.clientY;
        heroCanvas.setPointerCapture(e.pointerId);
      });

      heroCanvas.addEventListener('pointermove', (e) => {
        if (!isDragging) return;
        userRotY += (e.clientX - prevX) * 0.012;
        userRotX = Math.max(-0.4, Math.min(0.4, userRotX + (e.clientY - prevY) * 0.008));
        prevX = e.clientX;
        prevY = e.clientY;
        if (isPaused) renderAll(clock.getElapsedTime(), 0);
      });

      const stopDrag = () => { isDragging = false; };
      heroCanvas.addEventListener('pointerup', stopDrag);
      heroCanvas.addEventListener('pointercancel', stopDrag);

      const resize = () => {
        const s = getSize();
        camera.aspect = s.w / s.h;
        camera.updateProjectionMatrix();
        renderer.setSize(s.w, s.h, false);
      };
      window.addEventListener('resize', resize);

      heroState = {
        renderer,
        scene,
        camera,
        stage,
        koi,
        lotusPad,
        applyTheme,
        getUserRot: () => ({ x: userRotX, y: userRotY }),
      };
    } catch {
      heroState = null;
    }
  }

  if (!pondState && !heroState) {
    if (toggleBtn) toggleBtn.hidden = true;
    return;
  }

  // Sync theme changes live
  const observer = new MutationObserver(() => {
    pondState?.applyTheme();
    heroState?.applyTheme();
    if (isPaused) renderAll(clock.getElapsedTime(), 0);
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  const clock = new THREE.Clock();
  let lastElapsed = 0;
  let rafId = null;

  function swimMotion(fish, elapsed, freq = 5.4) {
    const wave = Math.sin(elapsed * freq);
    fish.group.rotation.y += 0;
    fish.midPivot.rotation.y = wave * 0.16;
    fish.rearPivot.rotation.y = Math.sin(elapsed * freq - 0.85) * 0.24;
    fish.tailPivot.rotation.y = Math.sin(elapsed * freq - 1.6) * 0.34;
    fish.finL.rotation.y = Math.sin(elapsed * freq * 0.7) * 0.22;
    fish.finR.rotation.y = -Math.sin(elapsed * freq * 0.7) * 0.22;
  }

  function renderAll(elapsed, dt) {
    if (pondState) {
      // Swim each koi smoothly along an organic curved pond path
      pondState.fishList.forEach((f) => {
        const t = f.angle + elapsed * f.speed * f.dir;
        const x = Math.cos(t) * f.radiusX + Math.sin(t * 2) * 0.65;
        const z = Math.sin(t) * f.radiusZ + Math.cos(t * 1.5) * 0.5;

        const dtLook = 0.05 * f.dir;
        const nx = Math.cos(t + dtLook) * f.radiusX + Math.sin((t + dtLook) * 2) * 0.65;
        const nz = Math.sin(t + dtLook) * f.radiusZ + Math.cos((t + dtLook) * 1.5) * 0.5;

        f.group.position.set(x, f.yDepth + Math.sin(elapsed * 1.2 + f.phase) * 0.05, z);
        f.group.rotation.y = Math.atan2(nx - x, nz - z);
        if (f.isGLB && f.glbMat && f.glbMat.userData.swim) {
          f.glbMat.userData.swim.uTime.value = elapsed;
        } else if (f.isGLB && f.glbMesh) {
          f.glbMesh.rotation.y = Math.sin(elapsed * (5.2 + f.speed * 4) + f.phase) * 0.14;
        } else {
          swimMotion(f, elapsed + f.phase, 5.2 + (f.speed * 4));
        }
      });

      // Gently drift lily pads
      pondState.lilies.forEach((l) => {
        l.group.position.x = l.baseX + Math.sin(elapsed * 0.4 + l.phase) * 0.14;
        l.group.position.z = l.baseZ + Math.cos(elapsed * 0.35 + l.phase) * 0.12;
        l.group.rotation.y += dt * 0.04;
      });

      // Ambient periodic ripple from a swimming fish
      if (elapsed - pondState.lastRippleTime > 2.4 && pondState.fishList.length > 0) {
        pondState.lastRippleTime = elapsed;
        const picker = pondState.fishList[Math.floor(elapsed) % pondState.fishList.length];
        pondState.spawnRipple(picker.group.position.x, picker.group.position.z, 3.2);
      }

      // Animate & clean up water ripples
      for (let i = pondState.ripples.length - 1; i >= 0; i--) {
        const r = pondState.ripples[i];
        r.age += dt;
        const p = r.age / r.life;
        if (p >= 1) {
          pondState.scene.remove(r.mesh);
          r.mat.dispose();
          pondState.ripples.splice(i, 1);
        } else {
          const s = 1 + p * r.maxScale;
          r.mesh.scale.set(s, s, 1);
          r.mat.opacity = (1 - p) * (document.documentElement.classList.contains('dark') ? 0.36 : 0.5);
        }
      }

      pondState.renderer.render(pondState.scene, pondState.camera);
    }

    if (heroState) {
      const user = heroState.getUserRot();
      heroState.stage.rotation.y = elapsed * 0.25 + user.y;
      heroState.stage.rotation.x = user.x;
      heroState.koi.group.position.y = Math.sin(elapsed * 1.4) * 0.08;
      heroState.koi.group.rotation.y = Math.sin(elapsed * 0.6) * 0.18;
      swimMotion(heroState.koi, elapsed, 5.8);
      heroState.lotusPad.group.rotation.y = elapsed * 0.12;
      heroState.renderer.render(heroState.scene, heroState.camera);
    }
  }

  function animate() {
    if (isPaused) return;
    rafId = requestAnimationFrame(animate);
    const elapsed = clock.getElapsedTime();
    const dt = Math.min(0.05, Math.max(0.001, elapsed - lastElapsed));
    lastElapsed = elapsed;
    renderAll(elapsed, dt);
  }

  syncToggleButton();
  if (prefersReducedMotion) {
    renderAll(0, 0);
  } else {
    animate();
  }

  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      isPaused = !isPaused;
      syncToggleButton();
      if (isPaused) {
        if (rafId !== null) cancelAnimationFrame(rafId);
        rafId = null;
      } else {
        lastElapsed = clock.getElapsedTime();
        animate();
      }
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    } else if (!document.hidden && !isPaused && rafId === null) {
      lastElapsed = clock.getElapsedTime();
      animate();
    }
  });
})();
