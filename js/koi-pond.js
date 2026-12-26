// Full-screen Interactive 3D Koi Pond (Three.js + WebGL + Web Audio)
// Compatible with file://, Live Server, GitHub Pages & Netlify.
// Uses procedural koi immediately and upgrades to assets/models/koi-base.glb when served over HTTP(S).
(() => {
  'use strict';

  const canvas = document.getElementById('pond-canvas');
  const modelStatusEl = document.getElementById('model-status');
  const errEl = document.getElementById('webgl-error');

  const setModelStatus = (text, tone) => {
    if (!modelStatusEl) return;
    modelStatusEl.textContent = text;
    if (tone === 'ok') {
      modelStatusEl.className = 'text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-400/25 text-emerald-100 whitespace-nowrap';
    } else if (tone === 'error') {
      modelStatusEl.className = 'text-[10px] font-medium px-2 py-0.5 rounded-full bg-rose-500/25 text-rose-100 whitespace-nowrap';
    } else {
      modelStatusEl.className = 'text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-100 whitespace-nowrap';
    }
  };

  if (!canvas) return;
  if (!window.THREE) {
    setModelStatus('Three.js CDN failed', 'error');
    if (errEl) errEl.classList.remove('hidden');
    return;
  }

  const THREE = window.THREE;

  try {
    // ============================================================
    // Reusable GLB Asset Slot Registry (procedural fallback intact)
    // ============================================================
    const GLB_SLOTS = {
      kohaku: 'assets/models/koi-base.glb',
      showa: 'assets/models/koi-base.glb',
      ogon: 'assets/models/koi-base.glb',
      platinum: 'assets/models/koi-base.glb',
      lotus: null,
    };

    const VARIETIES = {
      kohaku: {
        name: 'Kohaku',
        baseHex: '#f8fafc',
        accentHex: '#e11d48',
        finHex: '#fef2f2',
        roughness: 0.28,
        metalness: 0.08,
      },
      showa: {
        name: 'Showa',
        baseHex: '#1e293b',
        accentHex: '#dc2626',
        secondaryHex: '#f8fafc',
        finHex: '#cbd5e1',
        roughness: 0.32,
        metalness: 0.12,
      },
      ogon: {
        name: 'Golden Ogon',
        baseHex: '#f59e0b',
        accentHex: '#fde047',
        finHex: '#fef08a',
        roughness: 0.22,
        metalness: 0.48,
      },
      platinum: {
        name: 'Platinum',
        baseHex: '#f1f5f9',
        accentHex: '#bae6fd',
        finHex: '#e0f2fe',
        roughness: 0.2,
        metalness: 0.36,
      },
    };

    // Procedural scale & marking texture for fallback koi
    const textureCache = {};
    function getKoiTexture(varietyKey) {
      if (textureCache[varietyKey]) return textureCache[varietyKey];
      const v = VARIETIES[varietyKey] || VARIETIES.kohaku;
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = v.baseHex;
      ctx.fillRect(0, 0, 256, 256);

      ctx.strokeStyle = varietyKey === 'showa' ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.1)';
      ctx.lineWidth = 1.2;
      const step = 16;
      for (let y = 0; y < 256 + step; y += step) {
        for (let x = 0; x < 256 + step; x += step) {
          const ox = (Math.floor(y / step) % 2) * (step / 2);
          ctx.beginPath();
          ctx.arc(x + ox, y, step * 0.52, 0, Math.PI);
          ctx.stroke();
        }
      }

      if (varietyKey === 'kohaku') {
        ctx.fillStyle = v.accentHex;
        [[128, 48, 56, 36], [118, 128, 64, 42], [136, 198, 48, 30]].forEach(([x, y, rx, ry]) => {
          ctx.beginPath();
          ctx.ellipse(x, y, rx, ry, 0.2, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (varietyKey === 'showa') {
        ctx.fillStyle = v.accentHex;
        ctx.beginPath(); ctx.ellipse(122, 62, 58, 34, -0.15, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(134, 152, 52, 38, 0.22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = v.secondaryHex;
        ctx.beginPath(); ctx.ellipse(142, 108, 44, 24, 0.1, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(116, 206, 38, 22, -0.15, 0, Math.PI * 2); ctx.fill();
      } else if (varietyKey === 'ogon') {
        const g = ctx.createLinearGradient(0, 0, 0, 256);
        g.addColorStop(0, '#fde047'); g.addColorStop(0.5, '#f59e0b'); g.addColorStop(1, '#d97706');
        ctx.fillStyle = g; ctx.globalAlpha = 0.55; ctx.fillRect(0, 0, 256, 256); ctx.globalAlpha = 1;
      } else {
        const g = ctx.createLinearGradient(0, 0, 256, 256);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#bae6fd'); g.addColorStop(1, '#ffffff');
        ctx.fillStyle = g; ctx.globalAlpha = 0.5; ctx.fillRect(0, 0, 256, 256); ctx.globalAlpha = 1;
      }

      const tex = new THREE.CanvasTexture(c);
      textureCache[varietyKey] = tex;
      return tex;
    }

    // GLB vertex-color painting cache
    let loadedKoiBaseGeo = null;
    const paintedGeoCache = {};
    const paintedMatCache = {};

    function getGlbKoiGeo(varietyKey) {
      if (!loadedKoiBaseGeo) return null;
      if (paintedGeoCache[varietyKey]) return paintedGeoCache[varietyKey];

      const geo = loadedKoiBaseGeo.clone();
      const pos = geo.attributes.position;
      const colors = new Float32Array(pos.count * 3);
      const c = new THREE.Color();
      geo.computeBoundingBox();
      const bb = geo.boundingBox;
      const sizeZ = Math.max(0.001, bb.max.z - bb.min.z);
      const sizeY = Math.max(0.001, bb.max.y - bb.min.y);
      const sizeX = Math.max(0.001, bb.max.x - bb.min.x);

      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const nz = (z - bb.min.z) / sizeZ;
        const ny = (y - bb.min.y) / sizeY;
        const nx = Math.abs(x) / (sizeX * 0.5);
        const shimmer = Math.sin(z * 26.0) * Math.sin(y * 30.0 + x * 16.0) * 0.035;

        if (varietyKey === 'kohaku') {
          const patch =
            (nz > 0.68 && nz < 0.9 && ny > 0.36) ||
            (nz > 0.32 && nz < 0.56 && ny > 0.34) ||
            (nz > 0.14 && nz < 0.25 && ny > 0.44);
          c.setHex(patch && nx < 0.72 ? 0xea3c1f : 0xf8fafc);
          c.offsetHSL(0, 0, shimmer);
        } else if (varietyKey === 'showa') {
          const sumi = Math.sin(nz * 11.5 + x * 3.1) > 0.42 && ny > 0.22;
          const hi = Math.cos(nz * 8.2 - x * 2.4) > 0.32 && ny > 0.34;
          c.setHex(sumi ? 0x181f2c : hi ? 0xdc2626 : 0xf1f5f9);
          c.offsetHSL(0, 0, shimmer * 0.7);
        } else if (varietyKey === 'ogon') {
          c.setHex(ny > 0.55 ? 0xfbbf24 : 0xd97706);
          c.offsetHSL(0, 0, shimmer + (nz > 0.75 ? 0.05 : 0));
        } else {
          c.setHex(nx > 0.68 || nz < 0.16 ? 0xbae6fd : 0xf8fafc);
          c.offsetHSL(0, 0, shimmer * 0.8);
        }

        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
      }

      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      paintedGeoCache[varietyKey] = geo;
      return geo;
    }

    function createGlbSwimMaterial(varietyKey) {
      const v = VARIETIES[varietyKey] || VARIETIES.kohaku;
      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: v.roughness,
        metalness: v.metalness,
        side: THREE.DoubleSide,
      });
      // Real-time GPU traveling S-wave deformation (head stays steady, tail sweeps smoothly)
      const uniforms = {
        uTime: { value: 0 },
        uSwimSpeed: { value: 5.5 },
        uPhase: { value: Math.random() * Math.PI * 2 },
        uAmp: { value: 0.24 },
      };
      mat.userData.swim = uniforms;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = uniforms.uTime;
        shader.uniforms.uSwimSpeed = uniforms.uSwimSpeed;
        shader.uniforms.uPhase = uniforms.uPhase;
        shader.uniforms.uAmp = uniforms.uAmp;
        shader.vertexShader =
          'uniform float uTime;\nuniform float uSwimSpeed;\nuniform float uPhase;\nuniform float uAmp;\n' +
          shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          [
            '#include <begin_vertex>',
            '// Normalized spine coordinate: 0 at snout (+Z), 1 at tail tip (-Z)',
            'float spineT = clamp((0.85 - transformed.z) / 1.7, 0.0, 1.0);',
            'float amp = (0.04 + spineT * spineT * 0.96) * uAmp;',
            'float wave = sin(uTime * uSwimSpeed + uPhase - spineT * 4.2);',
            'transformed.x += wave * amp;',
            '// Subtle pectoral fin vertical flutter near the front sides',
            'float finMask = clamp((abs(transformed.x) - 0.22) * 3.0, 0.0, 1.0) * (1.0 - spineT);',
            'transformed.y += sin(uTime * uSwimSpeed * 0.75 + uPhase) * finMask * 0.06;',
          ].join('\n')
        );
      };
      return mat;
    }

    // ============================================================
    // Procedural Web Audio Engine
    // ============================================================
    class PondAudio {
      constructor() {
        this.ctx = null;
        this.master = null;
        this.ambientGain = null;
        this.rainGain = null;
        this.vortexGain = null;
        this.enabled = false;
        this.rainActive = false;
        this.vortexActive = false;
        this.calmActive = false;
        this.noiseBuffer = null;
      }
      ensureContext() {
        if (this.ctx) return;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.0001;
        this.master.connect(this.ctx.destination);

        const length = this.ctx.sampleRate * 2;
        this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        let last = 0;
        for (let i = 0; i < length; i++) {
          last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04;
          data[i] = last * 2.8;
        }

        const makeBed = (type, freq, Q, initialGain) => {
          const src = this.ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          src.loop = true;
          const filter = this.ctx.createBiquadFilter();
          filter.type = type;
          filter.frequency.value = freq;
          filter.Q.value = Q;
          const gain = this.ctx.createGain();
          gain.gain.value = initialGain;
          src.connect(filter).connect(gain).connect(this.master);
          src.start();
          return gain;
        };

        this.ambientGain = makeBed('lowpass', 420, 0.7, 0.09);
        this.rainGain = makeBed('bandpass', 1850, 0.6, 0.0001);
        this.vortexGain = makeBed('bandpass', 260, 2.2, 0.0001);
      }
      setEnabled(next) {
        this.enabled = next;
        if (next) {
          this.ensureContext();
          if (!this.ctx) return;
          if (this.ctx.state === 'suspended') this.ctx.resume();
          this.master.gain.setTargetAtTime(0.55, this.ctx.currentTime, 0.25);
          this.syncLayers();
        } else if (this.ctx && this.master) {
          this.master.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.22);
        }
      }
      syncLayers() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        this.ambientGain.gain.setTargetAtTime(this.calmActive ? 0.05 : 0.1, now, 0.35);
        this.rainGain.gain.setTargetAtTime(this.rainActive ? 0.22 : 0.0001, now, 0.35);
        this.vortexGain.gain.setTargetAtTime(this.vortexActive ? 0.2 : 0.0001, now, 0.35);
      }
      setRain(v) { this.rainActive = v; this.syncLayers(); }
      setVortex(v) { this.vortexActive = v; this.syncLayers(); }
      setCalm(v) { this.calmActive = v; this.syncLayers(); }
      playSplash() {
        if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
        const now = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1400, now);
        filter.frequency.exponentialRampToValueAtTime(360, now + 0.38);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.45, now + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        src.connect(filter).connect(gain).connect(this.master);
        src.start(now); src.stop(now + 0.45);

        const notes = [523.25, 587.33, 659.25, 783.99, 880.0];
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = notes[Math.floor(Math.random() * notes.length)];
        const og = this.ctx.createGain();
        og.gain.setValueAtTime(0.0001, now + 0.04);
        og.gain.linearRampToValueAtTime(0.08, now + 0.07);
        og.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
        osc.connect(og).connect(this.master);
        osc.start(now + 0.04); osc.stop(now + 0.85);
      }
      playDroplet() {
        if (!this.enabled || !this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        const base = 720 + Math.random() * 480;
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 1.4, now + 0.07);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.045, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        osc.connect(g).connect(this.master);
        osc.start(now); osc.stop(now + 0.15);
      }
      handleVisibility() {
        if (!this.ctx) return;
        if (document.hidden && this.ctx.state === 'running') this.ctx.suspend();
        else if (!document.hidden && this.enabled && this.ctx.state === 'suspended') this.ctx.resume();
      }
    }

    const audio = new PondAudio();
    document.addEventListener('visibilitychange', () => audio.handleVisibility());

    // ============================================================
    // WebGL Renderer & Scene
    // ============================================================
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x0b5c6e, 1);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b5c6e);

    const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 14.5, 4.2);
    camera.lookAt(0, -0.4, 0.2);

    const POND_HALF_W = 10.5;
    const POND_HALF_H = 6.2;

    scene.add(new THREE.AmbientLight(0xdff9ff, 0.9));
    const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.2);
    sunLight.position.set(8, 18, 6);
    scene.add(sunLight);
    const fillLight = new THREE.DirectionalLight(0x2dd4bf, 0.55);
    fillLight.position.set(-7, 5, -8);
    scene.add(fillLight);

    // Animated multi-layer caustics pond floor (rich turquoise-emerald depth)
    const floorUniforms = { uTime: { value: 0 }, uCalm: { value: 0 } };
    const floorGeo = new THREE.PlaneGeometry(38, 28);
    const floorMat = new THREE.ShaderMaterial({
      uniforms: floorUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uCalm;
        varying vec2 vUv;

        float causticLayer(vec2 p, float t) {
          float w1 = sin(p.x * 1.15 + sin(p.y * 1.35 + t * 0.9) * 1.35 + t * 0.65);
          float w2 = cos(p.y * 1.25 - cos(p.x * 1.1 - t * 0.75) * 1.25 - t * 0.55);
          float w3 = sin((p.x + p.y) * 0.85 + cos(p.x * 0.9 - p.y * 0.7 + t * 0.8));
          float ridge = 1.0 - abs(w1 * 0.45 + w2 * 0.4 + w3 * 0.3);
          return pow(clamp(ridge, 0.0, 1.0), 4.0);
        }

        void main() {
          vec2 c = (vUv - 0.5) * 2.0;
          float d = length(c * vec2(0.85, 1.08));

          vec3 shallow = vec3(0.10, 0.72, 0.76);
          vec3 mid = vec3(0.05, 0.48, 0.59);
          vec3 deep = vec3(0.02, 0.24, 0.35);

          vec3 base = mix(shallow, mid, smoothstep(0.0, 0.72, d));
          base = mix(base, deep, smoothstep(0.55, 1.35, d));

          float t = uTime * mix(0.95, 0.38, uCalm);
          float c1 = causticLayer(vUv * 10.5, t);
          float c2 = causticLayer(vUv * 14.2 + vec2(3.1, -2.4), -t * 0.82);
          float caustics = clamp(c1 * 0.65 + c2 * 0.55, 0.0, 1.0);

          // Warm sunlight pool angled from top-right
          float beam = smoothstep(1.25, 0.08, length((vUv - vec2(0.68, 0.68)) * vec2(0.95, 1.2)));
          vec3 col = base
            + vec3(0.72, 0.99, 0.96) * caustics * (0.42 + beam * 0.28)
            + vec3(0.85, 0.98, 0.92) * beam * 0.14;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.65;
    scene.add(floor);

    // Translucent realistic water surface layer above the koi (waves + sun specular glints)
    const waterSurfaceUniforms = { uTime: { value: 0 }, uCalm: { value: 0 } };
    const waterSurfaceGeo = new THREE.PlaneGeometry(38, 28, 36, 26);
    const waterSurfaceMat = new THREE.ShaderMaterial({
      uniforms: waterSurfaceUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        uniform float uTime;
        uniform float uCalm;
        varying vec2 vUv;
        varying float vWave;
        void main() {
          vUv = uv;
          float t = uTime * mix(1.0, 0.38, uCalm);
          vec3 p = position;
          float wave = sin(p.x * 0.55 + t * 1.1) * cos(p.y * 0.65 - t * 0.85) * 0.045;
          wave += sin(p.x * 1.1 - p.y * 0.9 + t * 1.5) * 0.022;
          p.z += wave;
          vWave = wave;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uCalm;
        varying vec2 vUv;
        varying float vWave;
        void main() {
          float t = uTime * mix(1.0, 0.4, uCalm);
          float shimmer = sin(vUv.x * 28.0 + t * 1.8 + sin(vUv.y * 22.0 - t) * 1.4);
          float shimmer2 = cos(vUv.y * 26.0 - t * 1.5 + cos(vUv.x * 20.0 + t) * 1.3);
          float glint = pow(clamp(shimmer * shimmer2 * 0.5 + 0.5, 0.0, 1.0), 8.0);

          float sunZone = smoothstep(0.95, 0.05, length((vUv - vec2(0.68, 0.68)) * vec2(1.0, 1.25)));
          vec3 waterTint = vec3(0.32, 0.88, 0.95);
          vec3 specular = vec3(1.0, 0.99, 0.94) * glint * (0.28 + sunZone * 0.48);

          float alpha = 0.08 + clamp(vWave * 1.6, 0.0, 0.08) + glint * (0.14 + sunZone * 0.16);
          gl_FragColor = vec4(waterTint * 0.65 + specular, alpha);
        }
      `,
    });
    const waterSurface = new THREE.Mesh(waterSurfaceGeo, waterSurfaceMat);
    waterSurface.rotation.x = -Math.PI / 2;
    waterSurface.position.y = 0.0;
    waterSurface.renderOrder = 2;
    scene.add(waterSurface);

    // Smooth river pebbles on pond floor (plain meshes for max WebGL compatibility)
    const pebbleGeo = new THREE.DodecahedronGeometry(0.42, 1);
    const pebblePalette = [0x64748b, 0x475569, 0x94a3b8, 0x78716c, 0x0f766e];
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: pebblePalette[i % pebblePalette.length],
        roughness: 0.78,
        metalness: 0.05,
      });
      const p = new THREE.Mesh(pebbleGeo, mat);
      const sx = 0.55 + Math.random() * 1.35;
      const sz = 0.5 + Math.random() * 1.2;
      p.position.set((Math.random() - 0.5) * 24, -1.58, (Math.random() - 0.5) * 15);
      p.scale.set(sx, 0.24 + Math.random() * 0.14, sz);
      p.rotation.y = Math.random() * Math.PI * 2;
      scene.add(p);
    }

    // Floating lily pads & lotus blooms
    const lilies = [];
    function createLilyPad(radius, withLotus) {
      const g = new THREE.Group();
      const pad = new THREE.Mesh(
        new THREE.CircleGeometry(radius, 28, 0.2, Math.PI * 1.88),
        new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.62, side: THREE.DoubleSide })
      );
      pad.rotation.x = -Math.PI / 2;
      g.add(pad);

      if (withLotus) {
        const petalMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.4, side: THREE.DoubleSide });
        const flower = new THREE.Group();
        flower.position.y = 0.05;
        for (let i = 0; i < 8; i++) {
          const pGeo = new THREE.SphereGeometry(radius * 0.2, 8, 8);
          pGeo.scale(0.55, 0.26, 1.35);
          const petal = new THREE.Mesh(pGeo, petalMat);
          const a = (i / 8) * Math.PI * 2;
          petal.position.set(Math.cos(a) * radius * 0.22, 0.04, Math.sin(a) * radius * 0.22);
          petal.rotation.y = -a + Math.PI / 2;
          petal.rotation.x = -0.32;
          flower.add(petal);
        }
        flower.add(new THREE.Mesh(
          new THREE.SphereGeometry(radius * 0.14, 10, 8),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 })
        ));
        g.add(flower);
      }
      return g;
    }

    [
      { x: -8.6, z: -4.2, r: 1.05, lotus: true },
      { x: -7.1, z: -3.4, r: 0.65, lotus: false },
      { x: 8.8, z: -3.8, r: 1.15, lotus: true },
      { x: 7.4, z: -2.9, r: 0.72, lotus: false },
      { x: -8.2, z: 3.4, r: 0.88, lotus: false },
      { x: 8.4, z: 2.9, r: 0.82, lotus: false },
    ].forEach((p, idx) => {
      const pad = createLilyPad(p.r, p.lotus);
      pad.position.set(p.x, 0.03, p.z);
      pad.rotation.y = idx * 1.15;
      scene.add(pad);
      lilies.push({ mesh: pad, baseX: p.x, baseZ: p.z, phase: idx * 1.3 });
    });

    // Koi Fish Factory (GLB if loaded, procedural fallback always ready)
    function buildKoiMesh(varietyKey) {
      const glbGeo = getGlbKoiGeo(varietyKey);
      if (glbGeo) {
        const root = new THREE.Group();
        const glbMat = createGlbSwimMaterial(varietyKey);
        const fishMesh = new THREE.Mesh(glbGeo, glbMat);
        root.add(fishMesh);
        const shadow = new THREE.Mesh(
          new THREE.CircleGeometry(0.82, 16),
          new THREE.MeshBasicMaterial({ color: 0x022c37, transparent: true, opacity: 0.34, depthWrite: false })
        );
        shadow.scale.set(0.62, 1.35, 1);
        shadow.rotation.x = -Math.PI / 2;
        scene.add(shadow);
        return { root, isGLB: true, fishMesh, glbMat, shadow };
      }

      const v = VARIETIES[varietyKey] || VARIETIES.kohaku;
      const root = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        map: getKoiTexture(varietyKey),
        roughness: v.roughness,
        metalness: v.metalness,
      });
      const finMat = new THREE.MeshStandardMaterial({
        color: v.finHex,
        roughness: 0.35,
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide,
      });
      const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });

      const headGeo = new THREE.SphereGeometry(0.32, 14, 10);
      headGeo.scale(0.86, 0.58, 1.42);
      const head = new THREE.Mesh(headGeo, bodyMat);
      head.position.set(0, 0, 0.36);
      root.add(head);

      const eyeGeo = new THREE.SphereGeometry(0.05, 8, 8);
      const eL = new THREE.Mesh(eyeGeo, eyeMat); eL.position.set(0.22, 0.06, 0.62);
      const eR = new THREE.Mesh(eyeGeo, eyeMat); eR.position.set(-0.22, 0.06, 0.62);
      root.add(eL, eR);

      const pecGeo = new THREE.ShapeGeometry(
        new THREE.Shape().moveTo(0, 0).quadraticCurveTo(0.45, 0.22, 0.55, -0.28).quadraticCurveTo(0.22, -0.36, 0, -0.08)
      );
      const finL = new THREE.Group(); finL.position.set(0.24, -0.06, 0.4);
      const flm = new THREE.Mesh(pecGeo, finMat); flm.rotation.x = Math.PI / 2; finL.add(flm);
      const finR = new THREE.Group(); finR.position.set(-0.24, -0.06, 0.4);
      const frm = new THREE.Mesh(pecGeo, finMat); frm.rotation.x = Math.PI / 2; frm.scale.x = -1; finR.add(frm);
      root.add(finL, finR);

      const midPivot = new THREE.Group(); midPivot.position.set(0, 0, -0.02);
      const midGeo = new THREE.SphereGeometry(0.26, 12, 10);
      midGeo.scale(0.76, 0.54, 1.38);
      const mid = new THREE.Mesh(midGeo, bodyMat); mid.position.set(0, 0, -0.22);
      midPivot.add(mid);
      root.add(midPivot);

      const rearPivot = new THREE.Group(); rearPivot.position.set(0, 0, -0.46);
      const rearGeo = new THREE.SphereGeometry(0.175, 10, 8);
      rearGeo.scale(0.62, 0.5, 1.48);
      const rear = new THREE.Mesh(rearGeo, bodyMat); rear.position.set(0, 0, -0.2);
      rearPivot.add(rear);
      midPivot.add(rearPivot);

      const tailPivot = new THREE.Group(); tailPivot.position.set(0, 0, -0.42);
      const tailShape = new THREE.Shape()
        .moveTo(0, 0).quadraticCurveTo(0.34, 0.42, 0.1, 0.64)
        .quadraticCurveTo(0, 0.24, -0.1, 0.64).quadraticCurveTo(-0.34, 0.42, 0, 0);
      const tailMesh = new THREE.Mesh(new THREE.ShapeGeometry(tailShape), finMat);
      tailMesh.rotation.x = -Math.PI / 2;
      tailPivot.add(tailMesh);
      rearPivot.add(tailPivot);

      const shadow = new THREE.Mesh(
        new THREE.CircleGeometry(0.75, 16),
        new THREE.MeshBasicMaterial({ color: 0x022c37, transparent: true, opacity: 0.34, depthWrite: false })
      );
      shadow.scale.set(0.55, 1.45, 1);
      shadow.rotation.x = -Math.PI / 2;
      scene.add(shadow);

      return { root, isGLB: false, midPivot, rearPivot, tailPivot, finL, finR, shadow };
    }

    // State & simulation arrays
    const fishes = [];
    const ripples = [];
    const droplets = [];
    const MAX_FISH = 42;
    const rippleGeo = new THREE.RingGeometry(0.16, 0.22, 32);
    const dropletGeo = new THREE.SphereGeometry(0.065, 8, 8);
    const state = { calm: false, rain: false, vortex: false, vortexPos: new THREE.Vector3(0, 0, 0), hiddenUI: false };

    const fishCountEl = document.getElementById('fish-count');
    const updateFishCounter = () => {
      if (fishCountEl) fishCountEl.textContent = `${fishes.length} Koi`;
    };

    function spawnRipple(x, z, maxScale = 4.5, initialOpacity = 0.65) {
      if (ripples.length > 50) {
        const old = ripples.shift();
        scene.remove(old.mesh);
        old.mat.dispose();
      }
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: initialOpacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(rippleGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0.02, z);
      scene.add(mesh);
      ripples.push({ mesh, mat, age: 0, life: 2.0, maxScale, initialOpacity });
    }

    function spawnSplash(x, z) {
      spawnRipple(x, z, 5.2, 0.85);
      setTimeout(() => spawnRipple(x, z, 3.6, 0.6), 140);
      for (let i = 0; i < 14; i++) {
        const dm = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.92 });
        const m = new THREE.Mesh(dropletGeo, dm);
        m.position.set(x, 0.06, z);
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.2 + Math.random() * 2.3;
        m.scale.setScalar(0.6 + Math.random() * 0.8);
        scene.add(m);
        droplets.push({ mesh: m, mat: dm, vx: Math.cos(ang) * spd, vy: 2.5 + Math.random() * 2.4, vz: Math.sin(ang) * spd, age: 0, life: 0.9 });
      }
    }

    function spawnFish(varietyKey, x, z, fromDrop = false) {
      if (fishes.length >= MAX_FISH) {
        const oldest = fishes.shift();
        scene.remove(oldest.mesh.root);
        scene.remove(oldest.mesh.shadow);
      }
      const mesh = buildKoiMesh(varietyKey);
      const scale = 0.78 + Math.random() * 0.3;
      mesh.root.scale.setScalar(scale);
      const startY = fromDrop ? 2.4 : -0.5 - Math.random() * 0.5;
      const targetDepth = -0.42 - Math.random() * 0.6;
      const angle = Math.random() * Math.PI * 2;
      const baseSpeed = 1.25 + Math.random() * 0.85;
      mesh.root.position.set(x, startY, z);
      mesh.root.rotation.y = angle;
      scene.add(mesh.root);

      const f = {
        variety: varietyKey,
        mesh,
        pos: new THREE.Vector3(x, startY, z),
        vel: new THREE.Vector3(Math.sin(angle) * baseSpeed, 0, Math.cos(angle) * baseSpeed),
        targetDepth,
        baseSpeed,
        phase: Math.random() * Math.PI * 2,
        turnTimer: 1.5 + Math.random() * 3.5,
        dropping: fromDrop,
        vy: fromDrop ? -1.0 : 0,
        splashed: !fromDrop,
        scale,
      };
      fishes.push(f);
      updateFishCounter();
      return f;
    }

    ['kohaku', 'kohaku', 'kohaku', 'showa', 'showa', 'ogon', 'ogon', 'platinum', 'platinum'].forEach((v) => {
      spawnFish(v, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 8, false);
    });

    // Whirlpool visual
    const vortexGroup = new THREE.Group();
    const vRingMat = new THREE.MeshBasicMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.4 + i * 0.55, 0.48 + i * 0.55, 42, 1, i * 0.8, Math.PI * 1.45), vRingMat);
      r.rotation.x = -Math.PI / 2;
      r.position.y = 0.03 - i * 0.04;
      vortexGroup.add(r);
    }
    vortexGroup.visible = false;
    scene.add(vortexGroup);

    // Rain streaks
    const rainCount = 240;
    const rainGeo = new THREE.BufferGeometry();
    const rainPositions = new Float32Array(rainCount * 6);
    const rainSpeeds = new Float32Array(rainCount);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 26;
      const ry = Math.random() * 14;
      const rz = (Math.random() - 0.5) * 18;
      rainPositions[i * 6] = rx; rainPositions[i * 6 + 1] = ry; rainPositions[i * 6 + 2] = rz;
      rainPositions[i * 6 + 3] = rx - 0.1; rainPositions[i * 6 + 4] = ry - 0.65; rainPositions[i * 6 + 5] = rz + 0.08;
      rainSpeeds[i] = 14 + Math.random() * 6;
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainLines = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.42 }));
    rainLines.visible = false;
    scene.add(rainLines);

    // Drop target preview ring
    const dropMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.56, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
    );
    dropMarker.rotation.x = -Math.PI / 2;
    dropMarker.position.y = 0.04;
    dropMarker.visible = false;
    scene.add(dropMarker);

    // Pointer raycasting
    const raycaster = new THREE.Raycaster();
    const waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const pointerToWater = (clientX, clientY) => {
      const nx = (clientX / window.innerWidth) * 2 - 1;
      const ny = -(clientY / window.innerHeight) * 2 + 1;
      raycaster.setFromCamera({ x: nx, y: ny }, camera);
      const out = new THREE.Vector3();
      return raycaster.ray.intersectPlane(waterPlane, out) ? out : null;
    };

    let dragVariety = null;
    let dragPointerMoved = false;
    let dragStartX = 0;
    let dragStartY = 0;

    document.querySelectorAll('[data-koi-card]').forEach((card) => {
      card.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        dragVariety = card.dataset.koiCard;
        dragPointerMoved = false;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
      });
    });

    let touchingWater = false;
    let draggingVortex = false;
    let lastRipplePt = new THREE.Vector2(999, 999);

    canvas.addEventListener('pointerdown', (e) => {
      const pt = pointerToWater(e.clientX, e.clientY);
      if (!pt) return;
      if (state.vortex && pt.distanceTo(state.vortexPos) < 2.2) {
        draggingVortex = true;
        return;
      }
      touchingWater = true;
      spawnRipple(pt.x, pt.z, 3.6, 0.7);
      audio.playDroplet();
      lastRipplePt.set(pt.x, pt.z);
    });

    window.addEventListener('pointermove', (e) => {
      if (dragVariety) {
        if (Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY) > 10) dragPointerMoved = true;
        const pt = pointerToWater(e.clientX, e.clientY);
        if (pt && dragPointerMoved) {
          dropMarker.visible = true;
          dropMarker.position.set(pt.x, 0.04, pt.z);
        }
        return;
      }
      const pt = pointerToWater(e.clientX, e.clientY);
      if (!pt) return;
      if (draggingVortex) {
        state.vortexPos.set(
          THREE.MathUtils.clamp(pt.x, -POND_HALF_W + 1.5, POND_HALF_W - 1.5),
          0,
          THREE.MathUtils.clamp(pt.z, -POND_HALF_H + 1.2, POND_HALF_H - 1.2)
        );
        vortexGroup.position.set(state.vortexPos.x, 0, state.vortexPos.z);
        return;
      }
      if (touchingWater && lastRipplePt.distanceTo(new THREE.Vector2(pt.x, pt.z)) > 0.55) {
        spawnRipple(pt.x, pt.z, 2.8, 0.52);
        lastRipplePt.set(pt.x, pt.z);
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (dragVariety) {
        dropMarker.visible = false;
        const pt = pointerToWater(e.clientX, e.clientY);
        if (dragPointerMoved && pt) {
          spawnFish(
            dragVariety,
            THREE.MathUtils.clamp(pt.x, -POND_HALF_W + 1, POND_HALF_W - 1),
            THREE.MathUtils.clamp(pt.z, -POND_HALF_H + 1, POND_HALF_H - 1),
            true
          );
        } else {
          spawnFish(dragVariety, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 4.5, true);
        }
        dragVariety = null;
        dragPointerMoved = false;
      }
      touchingWater = false;
      draggingVortex = false;
    });

    // Buttons
    const setToggleStyle = (btn, active) => {
      if (!btn) return;
      btn.setAttribute('aria-pressed', String(active));
      btn.classList.toggle('bg-cyan-400/25', active);
      btn.classList.toggle('border-cyan-300/70', active);
      btn.classList.toggle('text-cyan-100', active);
    };

    const soundBtn = document.getElementById('btn-sound');
    soundBtn?.addEventListener('click', () => {
      const next = !audio.enabled;
      audio.setEnabled(next);
      setToggleStyle(soundBtn, next);
      soundBtn.querySelector('span').textContent = next ? 'Sound On' : 'Sound';
    });

    const rainBtn = document.getElementById('btn-rain');
    rainBtn?.addEventListener('click', () => {
      state.rain = !state.rain;
      rainLines.visible = state.rain;
      audio.setRain(state.rain);
      setToggleStyle(rainBtn, state.rain);
    });

    const vortexBtn = document.getElementById('btn-vortex');
    vortexBtn?.addEventListener('click', () => {
      state.vortex = !state.vortex;
      vortexGroup.visible = state.vortex;
      vortexGroup.position.set(state.vortexPos.x, 0, state.vortexPos.z);
      audio.setVortex(state.vortex);
      setToggleStyle(vortexBtn, state.vortex);
    });

    const calmBtn = document.getElementById('btn-calm');
    calmBtn?.addEventListener('click', () => {
      state.calm = !state.calm;
      floorUniforms.uCalm.value = state.calm ? 1 : 0;
      waterSurfaceUniforms.uCalm.value = state.calm ? 1 : 0;
      audio.setCalm(state.calm);
      setToggleStyle(calmBtn, state.calm);
    });

    document.getElementById('btn-clear')?.addEventListener('click', () => {
      while (fishes.length > 0) {
        const f = fishes.pop();
        scene.remove(f.mesh.root);
        scene.remove(f.mesh.shadow);
      }
      updateFishCounter();
    });

    const uiLayer = document.getElementById('ui-layer');
    const showUiBtn = document.getElementById('btn-show-ui');
    const setHiddenUI = (hidden) => {
      state.hiddenUI = hidden;
      uiLayer?.classList.toggle('opacity-0', hidden);
      uiLayer?.classList.toggle('pointer-events-none', hidden);
      showUiBtn?.classList.toggle('hidden', !hidden);
    };
    document.getElementById('btn-hide-ui')?.addEventListener('click', () => setHiddenUI(true));
    showUiBtn?.addEventListener('click', () => setHiddenUI(false));
    window.addEventListener('keydown', (e) => {
      if (e.key.toLowerCase() === 'h') setHiddenUI(!state.hiddenUI);
    });

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // Animation loop
    const clock = new THREE.Clock();
    let lastRainRipple = 0;
    let lastAmbientChime = 0;
    let paused = false;
    document.addEventListener('visibilitychange', () => {
      paused = document.hidden;
      if (!paused) clock.getDelta();
    });

    function animate() {
      requestAnimationFrame(animate);
      if (paused) return;

      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      const speedFactor = state.calm ? 0.55 : 1.0;

      floorUniforms.uTime.value = elapsed;
      waterSurfaceUniforms.uTime.value = elapsed;

      lilies.forEach((l) => {
        l.mesh.position.x = l.baseX + Math.sin(elapsed * 0.35 + l.phase) * 0.16;
        l.mesh.position.z = l.baseZ + Math.cos(elapsed * 0.3 + l.phase) * 0.12;
        l.mesh.rotation.y += dt * 0.03;
      });

      if (state.vortex) {
        vortexGroup.children.forEach((r, i) => { r.rotation.z -= dt * (1.8 + i * 0.35); });
      }

      if (state.rain) {
        const arr = rainGeo.attributes.position.array;
        for (let i = 0; i < rainCount; i++) {
          const idx = i * 6;
          const drop = rainSpeeds[i] * dt;
          arr[idx + 1] -= drop;
          arr[idx + 4] -= drop;
          if (arr[idx + 4] < 0) {
            const rx = (Math.random() - 0.5) * 26;
            const ry = 10 + Math.random() * 6;
            const rz = (Math.random() - 0.5) * 18;
            arr[idx] = rx; arr[idx + 1] = ry; arr[idx + 2] = rz;
            arr[idx + 3] = rx - 0.1; arr[idx + 4] = ry - 0.65; arr[idx + 5] = rz + 0.08;
          }
        }
        rainGeo.attributes.position.needsUpdate = true;
        if (elapsed - lastRainRipple > 0.14) {
          lastRainRipple = elapsed;
          spawnRipple((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 11, 2.2, 0.42);
        }
      }

      if (audio.enabled && elapsed - lastAmbientChime > (state.calm ? 4.2 : 6.0)) {
        lastAmbientChime = elapsed;
        audio.playDroplet();
      }

      for (let i = droplets.length - 1; i >= 0; i--) {
        const d = droplets[i];
        d.age += dt;
        d.vy -= 9.5 * dt;
        d.mesh.position.x += d.vx * dt;
        d.mesh.position.y += d.vy * dt;
        d.mesh.position.z += d.vz * dt;
        d.mat.opacity = Math.max(0, 1 - d.age / d.life);
        if (d.age >= d.life || d.mesh.position.y < -0.1) {
          scene.remove(d.mesh);
          d.mat.dispose();
          droplets.splice(i, 1);
        }
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        r.age += dt;
        const p = r.age / r.life;
        if (p >= 1) {
          scene.remove(r.mesh);
          r.mat.dispose();
          ripples.splice(i, 1);
        } else {
          const s = 1 + p * r.maxScale;
          r.mesh.scale.set(s, s, 1);
          r.mat.opacity = (1 - p) * r.initialOpacity;
        }
      }

      for (let i = 0; i < fishes.length; i++) {
        const f = fishes[i];
        if (f.dropping) {
          f.vy -= 11.5 * dt;
          f.pos.y += f.vy * dt;
          if (!f.splashed && f.pos.y <= 0.05) {
            f.splashed = true;
            spawnSplash(f.pos.x, f.pos.z);
            audio.playSplash();
          }
          if (f.pos.y <= f.targetDepth) {
            f.pos.y = f.targetDepth;
            f.dropping = false;
          }
        } else {
          f.pos.y += (f.targetDepth + Math.sin(elapsed * 1.1 + f.phase) * 0.06 - f.pos.y) * dt * 2.5;
        }

        f.turnTimer -= dt;
        if (f.turnTimer <= 0) {
          f.turnTimer = 1.6 + Math.random() * 3.2;
          const a = (Math.random() - 0.5) * 1.1;
          const c = Math.cos(a), s = Math.sin(a);
          const nvx = f.vel.x * c - f.vel.z * s;
          const nvz = f.vel.x * s + f.vel.z * c;
          f.vel.x = nvx; f.vel.z = nvz;
        }

        const marginX = POND_HALF_W - 1.6;
        const marginZ = POND_HALF_H - 1.2;
        if (f.pos.x > marginX) f.vel.x -= (f.pos.x - marginX) * 2.4 * dt;
        if (f.pos.x < -marginX) f.vel.x -= (f.pos.x + marginX) * 2.4 * dt;
        if (f.pos.z > marginZ) f.vel.z -= (f.pos.z - marginZ) * 2.4 * dt;
        if (f.pos.z < -marginZ) f.vel.z -= (f.pos.z + marginZ) * 2.4 * dt;

        for (let j = 0; j < fishes.length; j++) {
          if (i === j) continue;
          const o = fishes[j];
          const dx = f.pos.x - o.pos.x;
          const dz = f.pos.z - o.pos.z;
          const d2 = dx * dx + dz * dz;
          if (d2 > 0.0001 && d2 < 2.3) {
            const d = Math.sqrt(d2);
            const force = (1.5 - d) * 2.8 * dt;
            f.vel.x += (dx / d) * force;
            f.vel.z += (dz / d) * force;
          }
        }

        if (state.vortex) {
          const vx = state.vortexPos.x - f.pos.x;
          const vz = state.vortexPos.z - f.pos.z;
          const dist = Math.hypot(vx, vz);
          if (dist > 0.25 && dist < 5.5) {
            const pull = (1 - dist / 5.5) * 3.8 * dt;
            f.vel.x += (-vz / dist) * pull * 1.45 + (vx / dist) * pull * 0.45;
            f.vel.z += (vx / dist) * pull * 1.45 + (vz / dist) * pull * 0.45;
          }
        }

        const spd = Math.hypot(f.vel.x, f.vel.z);
        const targetSpd = f.baseSpeed * speedFactor * (state.vortex ? 1.15 : 1.0);
        if (spd > 0.01) {
          const ns = THREE.MathUtils.lerp(spd, targetSpd, dt * 1.6);
          f.vel.x = (f.vel.x / spd) * ns;
          f.vel.z = (f.vel.z / spd) * ns;
        }

        f.pos.x += f.vel.x * dt;
        f.pos.z += f.vel.z * dt;
        f.mesh.root.position.copy(f.pos);

        const targetYaw = Math.atan2(f.vel.x, f.vel.z);
        let diff = targetYaw - f.mesh.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        f.mesh.root.rotation.y += diff * Math.min(1, dt * 5.2);

        const freq = (4.8 + spd * 2.1) * speedFactor;
        const wave = Math.sin(elapsed * freq + f.phase);
        if (f.mesh.isGLB) {
          // Traveling S-wave GPU spine animation + gentle roll banking on turns
          const sw = f.mesh.glbMat.userData.swim;
          sw.uTime.value = elapsed;
          sw.uSwimSpeed.value = freq;
          sw.uPhase.value = f.phase;
          sw.uAmp.value = state.calm ? 0.18 : 0.25;
          f.mesh.fishMesh.rotation.z = THREE.MathUtils.clamp(-diff * 0.45, -0.22, 0.22);
          f.mesh.fishMesh.rotation.x = Math.sin(elapsed * 1.4 + f.phase) * 0.035;
        } else {
          f.mesh.midPivot.rotation.y = wave * 0.16;
          f.mesh.rearPivot.rotation.y = Math.sin(elapsed * freq + f.phase - 0.85) * 0.25;
          f.mesh.tailPivot.rotation.y = Math.sin(elapsed * freq + f.phase - 1.65) * 0.36;
          f.mesh.finL.rotation.y = Math.sin(elapsed * freq * 0.72 + f.phase) * 0.24;
          f.mesh.finR.rotation.y = -Math.sin(elapsed * freq * 0.72 + f.phase) * 0.24;
        }

        f.mesh.shadow.position.set(f.pos.x - 0.28, -1.56, f.pos.z + 0.18);
        f.mesh.shadow.rotation.z = -f.mesh.root.rotation.y;
        f.mesh.shadow.scale.setScalar(f.scale * (f.pos.y > 0 ? 0.75 : 1.0));
      }

      renderer.render(scene, camera);
    }

    animate();

    // Load custom GLB mesh safely (never blocks rendering)
    if (window.location.protocol === 'file:') {
      setModelStatus('Procedural (open via Live Server for GLB)', 'warn');
    } else if (!window.THREE.GLTFLoader) {
      setModelStatus('Procedural (GLTFLoader unavailable)', 'warn');
    } else {
      setModelStatus('Loading GLB...', 'warn');
      const loader = new THREE.GLTFLoader();
      loader.load(
        GLB_SLOTS.kohaku,
        (gltf) => {
          let firstMesh = null;
          gltf.scene.traverse((obj) => {
            if (obj.isMesh && !firstMesh) firstMesh = obj;
          });
          if (!firstMesh || !firstMesh.geometry) {
            setModelStatus('Procedural (GLB empty)', 'warn');
            return;
          }

          const geo = firstMesh.geometry.clone();
          geo.computeBoundingBox();
          const bb = geo.boundingBox;
          const center = new THREE.Vector3();
          bb.getCenter(center);
          geo.translate(-center.x, -center.y, -center.z);
          // Rotate 180° around Y so the snout faces +Z (matches our simulation heading)
          geo.rotateY(Math.PI);
          const size = new THREE.Vector3();
          bb.getSize(size);
          const s = 2.0 / Math.max(size.x, size.z, 0.001);
          geo.scale(s, s, s);
          geo.computeVertexNormals();
          loadedKoiBaseGeo = geo;

          for (let i = 0; i < fishes.length; i++) {
            const f = fishes[i];
            const oldRoot = f.mesh.root;
            const oldShadow = f.mesh.shadow;
            const nextMesh = buildKoiMesh(f.variety);
            nextMesh.root.position.copy(oldRoot.position);
            nextMesh.root.rotation.copy(oldRoot.rotation);
            nextMesh.root.scale.copy(oldRoot.scale);
            scene.remove(oldRoot);
            scene.remove(oldShadow);
            scene.add(nextMesh.root);
            f.mesh = nextMesh;
          }
          setModelStatus('GLB Active', 'ok');
        },
        undefined,
        (err) => {
          console.error('GLB load failed:', err);
          setModelStatus('Procedural (GLB failed)', 'error');
        }
      );
    }

    window.KOI_POND = {
      slots: GLB_SLOTS,
      spawnFish,
      setAssetSlot(name, url) {
        if (!(name in GLB_SLOTS)) return false;
        GLB_SLOTS[name] = url;
        return true;
      },
    };
  } catch (err) {
    console.error('Koi Pond initialization error:', err);
    setModelStatus(`Error: ${err.message}`, 'error');
    if (errEl) errEl.classList.remove('hidden');
  }
})();
