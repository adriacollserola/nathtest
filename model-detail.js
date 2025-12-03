// Shared dropdown + Three.js viewer for model detail pages
(function(){
  // Dropdown logic removed here to avoid conflict; handled globally in main.js

  // Model viewer
  const root = document.querySelector('main.model-detail') || document.querySelector('.scroll-container');
  if (!root || !window.THREE) return;
  const modelFile = root.getAttribute('data-model');
  const canvas = document.getElementById('detail-canvas');
  if (!canvas || !modelFile) return;

  const renderer = new THREE.WebGLRenderer({ 
    canvas, 
    alpha: true, 
    antialias: true,
    powerPreference: "high-performance",
    precision: "highp",
    logarithmicDepthBuffer: true
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio * 2, 3));
  const scene = new THREE.Scene();
  scene.background = null; // Transparent background
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
  camera.position.set(0, 0.8, 8);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const dir = new THREE.DirectionalLight(0xffffff, 1.0); 
  dir.position.set(5,10,7); 
  scene.add(dir);
  
  const dir2 = new THREE.DirectionalLight(0xffffff, 0.5);
  dir2.position.set(-5, 5, -5);
  scene.add(dir2);
  
  const fill = new THREE.PointLight(0xffffff, 0.4, 0, 2);
  fill.position.set(0, -3, 5);
  scene.add(fill);

  // No environment map; relying on lights for shading

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enablePan = true; // Enable panning for dragging
  controls.enableDamping = true; 
  controls.autoRotate = false; // Disable auto-rotate for manual control
  controls.autoRotateSpeed = 0.6;

  const loader = new THREE.GLTFLoader();
  
  // Enable Draco compression decoder for faster loading
  if (THREE.DRACOLoader) {
    const dracoLoader = new THREE.DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.4.3/');
    dracoLoader.setDecoderConfig({ type: 'js' });
    loader.setDRACOLoader(dracoLoader);
  }
  
  // Register model with loader tracker
  if (window.modelLoadTracker) {
    window.modelLoadTracker.registerModel();
  }
  
  loader.load(modelFile, (gltf) => {
    const model = gltf.scene; 
    scene.add(model);
    
    // Notify loader that model is loaded
    if (window.modelLoadTracker) {
      window.modelLoadTracker.modelLoaded();
    }
    const bbox = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3(); bbox.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const center = new THREE.Vector3(); bbox.getCenter(center);
    
    // Center the model at origin
    model.position.set(
      -center.x,
      -center.y,
      -center.z
    );
    const isMobile = window.innerWidth <= 768;
    // Mobile: use same scaling approach as desktop for consistency
    const baseScale = isMobile ? 4.0 / maxDim : 5.2 / maxDim;
    model.scale.setScalar(baseScale);
    model.userData.maxDim = maxDim;
    model.userData.baseScale = baseScale;

    // Improve material and texture quality
    const maxAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 8;
    model.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        const mtl = obj.material;
        if (Array.isArray(mtl)) {
          mtl.forEach(setupMaterial);
        } else {
          setupMaterial(mtl);
        }
      }
    });

    function setupMaterial(m) {
      if (m.map) { m.map.anisotropy = maxAniso; m.map.encoding = THREE.sRGBEncoding; }
      if (m.emissiveMap) { m.emissiveMap.anisotropy = maxAniso; }
      if (m.normalMap) { m.normalMap.anisotropy = maxAniso; }
      if (m.roughnessMap) { m.roughnessMap.anisotropy = maxAniso; }
      if (m.metalnessMap) { m.metalnessMap.anisotropy = maxAniso; }
      if (typeof m.envMapIntensity === 'number') m.envMapIntensity = 1.2;
      if (typeof m.roughness === 'number') m.roughness = Math.min(0.95, Math.max(0.1, m.roughness));
      if (typeof m.metalness === 'number') m.metalness = Math.min(0.9, Math.max(0.0, m.metalness));
    }
    
    // Position camera to look at center
    controls.target.set(0, 0, 0);
    
    const isMobileView = window.innerWidth <= 768;
    if (isMobileView) {
      // Mobile: camera further back for full view, slightly elevated
      camera.position.set(0, 5, -10);
      model.rotation.set(-0.2, 1, 0);
    } else {
      // Desktop: original positioning
      camera.position.set(0, 1, -10);
      model.rotation.set(-0.5, -1, 0);
    }
    
    controls.update();
    
    // Expose scene globally for scroll interaction
    window.modelScene = scene;
  });

  // Create cursor tooltip (desktop only)
  if (window.innerWidth > 768) {
    const tooltip = document.createElement('div');
    tooltip.textContent = 'EXPLORE THE MODEL';
    tooltip.style.cssText = `
      position: fixed;
      pointer-events: none;
      font-family: 'Tex Gyre Heroes', sans-serif;
      font-size: 16px;
      font-weight: bold;
      letter-spacing: 2px;
      color: white;
      background: rgba(251, 49, 49, 0.9);
      padding: 8px 16px;
      border-radius: 4px;
      z-index: 1000;
      opacity: 0;
      transition: opacity 0.3s ease;
      transform: translate(-50%, -120%);
    `;
    document.body.appendChild(tooltip);

    // Mouse tracking on canvas
    canvas.addEventListener('mouseenter', () => {
      tooltip.style.opacity = '1';
    });

    canvas.addEventListener('mouseleave', () => {
      tooltip.style.opacity = '0';
    });

    canvas.addEventListener('mousemove', (e) => {
      tooltip.style.left = e.clientX + 'px';
      tooltip.style.top = e.clientY + 'px';
    });
  }

  function resize(){
    const wrap = root.querySelector('.model-detail__canvas-wrap') || root.querySelector('.canvas-wrap');
    if (!wrap) return;
    let w = wrap.clientWidth;
    let h = wrap.clientHeight;
    // Mobile: read actual wrap dimensions (now static block at top)
    if (window.innerWidth <= 768) {
      w = wrap.clientWidth || window.innerWidth;
      h = wrap.clientHeight || Math.min(window.innerWidth * 0.8, 500);
    }
    renderer.setSize(w, h, true);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio * 2, 3));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  setTimeout(resize, 100);

  (function animate(){ requestAnimationFrame(animate); controls.update(); renderer.render(scene, camera); })();
})();
