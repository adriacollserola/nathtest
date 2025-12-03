// Register GSAP's ScrollTrigger plugin
gsap.registerPlugin(ScrollTrigger);

// Loader management
;(function initLoader(){
    const loader = document.getElementById('loader');
    if (!loader) return;
    
    let modelsLoaded = 0;
    let totalModels = 0;
    let isHidden = false;
    
    function hideLoader() {
        if (isHidden) return;
        isHidden = true;
        loader.classList.add('hidden');
    }
    
    // Track model loading
    window.modelLoadTracker = {
        registerModel: function() {
            totalModels++;
        },
        modelLoaded: function() {
            modelsLoaded++;
            if (modelsLoaded >= totalModels && totalModels > 0) {
                setTimeout(hideLoader, 200);
            }
        },
        hideLoader: hideLoader
    };
    
    // Removed aggressive 2s fallback: loader now only hides when all registered models finish
    // (Still safety-hide if nothing registers.)
    
    // If no models on page, hide immediately
    setTimeout(() => {
        if (totalModels === 0) {
            hideLoader();
        }
    }, 300);
})();

// Simple dropdown toggle logic (initialize immediately so it works even if DOMContentLoaded already fired)
;(function initDropdown(){
    const dropdown = document.querySelector('.header-label.dropdown');
    if (!dropdown) return;
    const toggle = dropdown.querySelector('.dropdown-toggle');
    const menu = dropdown.querySelector('.dropdown-menu');
    if (!toggle || !menu) return;

    function closeMenu(){
        dropdown.classList.remove('open');
        dropdown.setAttribute('aria-expanded','false');
    }
    function openMenu(){
        dropdown.classList.add('open');
        dropdown.setAttribute('aria-expanded','true');
    }
    toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        if (dropdown.classList.contains('open')) closeMenu(); else openMenu();
    });
    
    // Use event delegation for close button to handle it reliably
    menu.addEventListener('click', (e) => {
        if (e.target.classList.contains('dropdown-close') || e.target.closest('.dropdown-close')) {
            e.preventDefault();
            e.stopPropagation();
            closeMenu();
        }
    });
    
    document.addEventListener('click', (e) => {
        if (!dropdown.contains(e.target)) closeMenu();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeMenu();
    });
})();

// --- Specimen 1 Background Scroll Effect (kitsune.glb and maneki.glb) ---
;(function initSpecimen1Background(){
    // Only run on specimen-1.html
    const bgCanvas = document.querySelector('#bg');
    if (!bgCanvas || !document.querySelector('.specimen-1')) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1000);
    // Responsive camera positioning for mobile
    const isMobile = window.innerWidth <= 768;
    camera.position.z = isMobile ? 28 : 20;

    const renderer = new THREE.WebGLRenderer({
        canvas: bgCanvas,
        alpha: true,
    });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMappingExposure = 1.15;

    // Environment
    // Environment removed: relying on lights only

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
    hemi.position.set(0, 50, 0);
    scene.add(hemi);
    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.1);
    directionalLight.position.set(5, 10, 7);
    scene.add(directionalLight);
    const fill1 = new THREE.PointLight(0xfff2e0, 0.35, 0, 2);
    fill1.position.set(-8, 4, 6);
    scene.add(fill1);
    const fill2 = new THREE.PointLight(0xe0f0ff, 0.25, 0, 2);
    fill2.position.set(8, -2, 4);
    scene.add(fill2);

    // Model URLs - responsive positioning
    const isMobileLayout = window.innerWidth <= 768;
    const modelUrls = [
        { url: 'kitsune.glb', x: isMobileLayout ? -6 : -10, y: 1 },
        { url: 'maneki neko.glb', x: isMobileLayout ? 6 : 8, y: 0 }
    ];
    
    // Register models with loader tracker
    if (window.modelLoadTracker) {
        modelUrls.forEach(() => window.modelLoadTracker.registerModel());
    }

    function collectMaterials(root) {
        const set = new Set();
        root.traverse((child) => {
            if (child.isMesh && child.material) {
                if (Array.isArray(child.material)) child.material.forEach((m) => m && set.add(m));
                else set.add(child.material);
            }
        });
        return Array.from(set);
    }

    function setContainerOpacity(container, opacity) {
        const mats = container.userData && container.userData.materials;
        if (mats && mats.length) {
            mats.forEach((m) => {
                m.transparent = true;
                m.opacity = opacity;
            });
        } else {
            container.traverse((child) => {
                if (child.isMesh && child.material) {
                    if (Array.isArray(child.material)) child.material.forEach((m) => { m.transparent = true; m.opacity = opacity; });
                    else { child.material.transparent = true; child.material.opacity = opacity; }
                }
            });
        }
    }

    const loadingManager = new THREE.LoadingManager();
    const loader = new THREE.GLTFLoader(loadingManager);

    // Enable Draco compression decoder for faster loading
    if (THREE.DRACOLoader) {
        const dracoLoader = new THREE.DRACOLoader();
        dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.4.3/');
        dracoLoader.setDecoderConfig({ type: 'js' });
        loader.setDRACOLoader(dracoLoader);
    }

    loadingManager.onLoad = () => {
        if (window.modelLoadTracker) {
            modelUrls.forEach(() => window.modelLoadTracker.modelLoaded());
        }
        scene.traverse((obj) => {
            if (!obj.isMesh) return;
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => {
                if (!m) return;
                if (m.envMapIntensity !== undefined) {
                    m.envMapIntensity = Math.max(m.envMapIntensity, 1.0);
                }
                if (m.emissive && m.emissiveIntensity !== undefined) {
                    m.emissiveIntensity = Math.max(m.emissiveIntensity, 0.05);
                }
                m.needsUpdate = true;
            });
        });

        try {
            const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            const modelContainers = scene.children.filter(c => c.userData && c.userData.url);
            modelContainers.forEach((c) => {
                const stConfig = {
                    trigger: '.specimen-1',
                    start: 'top 85%',
                    end: 'bottom 15%',
                    scrub: 1.2
                };

                if (!prefersReduced && window.gsap && window.ScrollTrigger) {
                    gsap.to(c.rotation, {
                        y: '+=2',
                        x: '+=0.3',
                        ease: 'none',
                        scrollTrigger: stConfig
                    });
                }

                const opacityProxy = { value: 0 };
                gsap.timeline({
                    scrollTrigger: {
                        ...stConfig,
                        onUpdate: () => {
                            const v = opacityProxy.value;
                            c.visible = v > 0.01;
                            setContainerOpacity(c, v);
                        }
                    }
                })
                .to(opacityProxy, { value: 1, ease: 'none', duration: 0.33 })
                .to(opacityProxy, { value: 1, ease: 'none', duration: 0.34 })
                .to(opacityProxy, { value: 0, ease: 'none', duration: 0.33 });
            });
        } catch (e) {
            console.warn('Scroll-driven animations failed:', e);
        }
    };

    loadingManager.onError = (url) => {
        console.error(`Error loading ${url}`);
    };

    modelUrls.forEach((item) => {
        loader.load(item.url, (gltf) => {
            const container = new THREE.Group();
            container.userData.url = item.url;
            const model = gltf.scene;
            container.add(model);

            container.position.set(item.x, item.y, 0);
            container.visible = false;

            const bbox = new THREE.Box3().setFromObject(model);
            const size = new THREE.Vector3();
            bbox.getSize(size);
            const maxDim = Math.max(size.x, size.y, size.z);
            // Responsive scaling for mobile
            const isMobileScale = window.innerWidth <= 768;
            const desiredSize = isMobileScale ? 6.0 : 8.5;
            let normalizeScale = 1.0;
            if (maxDim > 0.0001) normalizeScale = desiredSize / maxDim;

            const bboxCenter = new THREE.Vector3();
            bbox.getCenter(bboxCenter);
            model.position.sub(bboxCenter);

            const gridScale = normalizeScale * (isMobileScale ? 1.0 : 1.35);
            container.scale.setScalar(gridScale);

            container.userData.materials = collectMaterials(container);
            setContainerOpacity(container, 0);

            scene.add(container);
        });
    });

    function animate() {
        requestAnimationFrame(animate);
        renderer.render(scene, camera);
    }
    animate();

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
        // Update camera z position on resize for mobile
        const isMobileResize = window.innerWidth <= 768;
        camera.position.z = isMobileResize ? 28 : 20;
    });
})();

// --- Specimen 2 Background Scroll Effect (fruit-bowl.glb and utensil-drainer.glb) ---
;(function initSpecimen2Background(){
    // Only run on specimen-2.html
    const bgCanvas = document.querySelector('#bg');
    if (!bgCanvas || !document.querySelector('.specimen-2')) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1000);
    // Responsive camera positioning for mobile
    const isMobile = window.innerWidth <= 768;
    camera.position.z = isMobile ? 28 : 20;

    const renderer = new THREE.WebGLRenderer({
        canvas: bgCanvas,
        alpha: true,
    });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMappingExposure = 1.15;

    // Environment
    // Environment removed: relying on lights only

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
    hemi.position.set(0, 50, 0);
    scene.add(hemi);
    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.1);
    directionalLight.position.set(5, 10, 7);
    scene.add(directionalLight);
    const fill1 = new THREE.PointLight(0xfff2e0, 0.35, 0, 2);
    fill1.position.set(-8, 4, 6);
    scene.add(fill1);
    const fill2 = new THREE.PointLight(0xe0f0ff, 0.25, 0, 2);
    fill2.position.set(8, -2, 4);
    scene.add(fill2);

    // Model URLs - responsive positioning
    const isMobileLayout = window.innerWidth <= 768;
    const modelUrls = [
        { url: 'fruit-bowl.glb', x: isMobileLayout ? -6 : -10, y: 1 },
        { url: 'utensil-drainer.glb', x: isMobileLayout ? 6 : 8, y: 0 }
    ];

    // Register models with loader tracker
    if (window.modelLoadTracker) {
        modelUrls.forEach(() => window.modelLoadTracker.registerModel());
    }

    function collectMaterials(root) {
        const set = new Set();
        root.traverse((child) => {
            if (child.isMesh && child.material) {
                if (Array.isArray(child.material)) child.material.forEach((m) => m && set.add(m));
                else set.add(child.material);
            }
        });
        return Array.from(set);
    }

    function setContainerOpacity(container, opacity) {
        const mats = container.userData && container.userData.materials;
        if (mats && mats.length) {
            mats.forEach((m) => {
                m.transparent = true;
                m.opacity = opacity;
            });
        } else {
            container.traverse((child) => {
                if (child.isMesh && child.material) {
                    if (Array.isArray(child.material)) child.material.forEach((m) => { m.transparent = true; m.opacity = opacity; });
                    else { child.material.transparent = true; child.material.opacity = opacity; }
                }
            });
        }
    }

    const loadingManager = new THREE.LoadingManager();
    const loader = new THREE.GLTFLoader(loadingManager);
    
    // Enable Draco compression decoder for faster loading
    if (THREE.DRACOLoader) {
        const dracoLoader = new THREE.DRACOLoader();
        dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.4.3/');
        dracoLoader.setDecoderConfig({ type: 'js' });
        loader.setDRACOLoader(dracoLoader);
    }

    loadingManager.onLoad = () => {
        if (window.modelLoadTracker) {
            modelUrls.forEach(() => window.modelLoadTracker.modelLoaded());
        }
        scene.traverse((obj) => {
            if (!obj.isMesh) return;
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => {
                if (!m) return;
                if (m.envMapIntensity !== undefined) {
                    m.envMapIntensity = Math.max(m.envMapIntensity, 1.0);
                }
                if (m.emissive && m.emissiveIntensity !== undefined) {
                    m.emissiveIntensity = Math.max(m.emissiveIntensity, 0.05);
                }
                m.needsUpdate = true;
            });
        });

        try {
            const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            const modelContainers = scene.children.filter(c => c.userData && c.userData.url);
            modelContainers.forEach((c) => {
                const stConfig = {
                    trigger: '.specimen-2',
                    start: 'top 85%',
                    end: 'bottom 15%',
                    scrub: 1.2
                };

                if (!prefersReduced && window.gsap && window.ScrollTrigger) {
                    gsap.to(c.rotation, {
                        y: '+=2',
                        x: '+=0.3',
                        ease: 'none',
                        scrollTrigger: stConfig
                    });
                }

                const opacityProxy = { value: 0 };
                gsap.timeline({
                    scrollTrigger: {
                        ...stConfig,
                        onUpdate: () => {
                            const v = opacityProxy.value;
                            c.visible = v > 0.01;
                            setContainerOpacity(c, v);
                        }
                    }
                })
                .to(opacityProxy, { value: 1, ease: 'none', duration: 0.33 })
                .to(opacityProxy, { value: 1, ease: 'none', duration: 0.34 })
                .to(opacityProxy, { value: 0, ease: 'none', duration: 0.33 });
            });
        } catch (e) {
            console.warn('Scroll-driven animations failed:', e);
        }
    };

    loadingManager.onError = (url) => {
        console.error(`Error loading ${url}`);
    };

    modelUrls.forEach((item) => {
        loader.load(item.url, (gltf) => {
            const container = new THREE.Group();
            container.userData.url = item.url;
            const model = gltf.scene;
            container.add(model);

            container.position.set(item.x, item.y, 0);
            container.visible = false;

            const bbox = new THREE.Box3().setFromObject(model);
            const size = new THREE.Vector3();
            bbox.getSize(size);
            const maxDim = Math.max(size.x, size.y, size.z);
            // Responsive scaling for mobile
            const isMobileScale = window.innerWidth <= 768;
            const desiredSize = isMobileScale ? 8.0 : 8.5;
            let normalizeScale = 1.0;
            if (maxDim > 0.0001) normalizeScale = desiredSize / maxDim;

            const bboxCenter = new THREE.Vector3();
            bbox.getCenter(bboxCenter);
            model.position.sub(bboxCenter);

            const gridScale = normalizeScale * (isMobileScale ? 1.2 : 1.35);
            container.scale.setScalar(gridScale);

            container.userData.materials = collectMaterials(container);
            setContainerOpacity(container, 0);

            scene.add(container);
        });
    });

    function animate() {
        requestAnimationFrame(animate);
        renderer.render(scene, camera);
    }
    animate();

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
        // Update camera z position on resize for mobile
        const isMobileResize = window.innerWidth <= 768;
        camera.position.z = isMobileResize ? 28 : 20;
    });
})();

// --- Specimen 1 Models ---

function setupSpecimenModel(canvasId, modelPath) {
    const canvas = document.querySelector(canvasId);
    if (!canvas) {
        console.error(`Canvas with id ${canvasId} not found.`);
        return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, canvas.clientWidth / canvas.clientHeight, 0.1, 1000);
    camera.position.z = 10;

    const renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        alpha: true,
    });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMappingExposure = 1.15;

    new THREE.EXRLoader()
        .setPath('./')
        .load('university_workshop_4k.exr', function (texture) {
            texture.mapping = THREE.EquirectangularReflectionMapping;
            scene.environment = texture;
        });

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
    hemi.position.set(0, 50, 0);
    scene.add(hemi);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.1);
    directionalLight.position.set(5, 10, 7);
    scene.add(directionalLight);

    const loader = new THREE.GLTFLoader();
    
    // Enable Draco compression decoder for faster loading
    if (THREE.DRACOLoader) {
        const dracoLoader = new THREE.DRACOLoader();
        dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.4.3/');
        dracoLoader.setDecoderConfig({ type: 'js' });
        loader.setDRACOLoader(dracoLoader);
    }
    
    if (window.modelLoadTracker) {
        window.modelLoadTracker.registerModel();
    }
    loader.load(modelPath, (gltf) => {
        const model = gltf.scene;
        const bbox = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        bbox.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z);
        const desiredSize = 5.0;
        let normalizeScale = 1.0;
        if (maxDim > 0.0001) normalizeScale = desiredSize / maxDim;

        const bboxCenter = new THREE.Vector3();
        bbox.getCenter(bboxCenter);
        model.position.sub(bboxCenter);
        model.scale.setScalar(normalizeScale);

        scene.add(model);
        
        if (window.modelLoadTracker) {
            window.modelLoadTracker.modelLoaded();
        }
    });

    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.target.set(0, 0, 0);

    function animate() {
        requestAnimationFrame(animate);
        controls.update();
        renderer.render(scene, camera);
    }

    animate();

    window.addEventListener('resize', () => {
        camera.aspect = canvas.clientWidth / canvas.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    });
}

setupSpecimenModel('#specimen-01-canvas-1', 'kitsune.glb');
// Update to actual file name 'maneki neko.glb'
setupSpecimenModel('#specimen-01-canvas-2', 'maneki neko.glb');

// --- Specimen 3 Background Scroll Effect (cupid models) ---
;(function initSpecimen3Background(){
    // Only run on specimen-3.html
    const bgCanvas = document.querySelector('#bg');
    if (!bgCanvas || !document.querySelector('.specimen-3')) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1000);
    // Responsive camera positioning for mobile
    const isMobile = window.innerWidth <= 768;
    camera.position.z = isMobile ? 28 : 20;

    const renderer = new THREE.WebGLRenderer({
        canvas: bgCanvas,
        alpha: true,
    });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMappingExposure = 1.15;

    // Environment
    // Environment removed: relying on lights only

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
    hemi.position.set(0, 50, 0);
    scene.add(hemi);
    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.1);
    directionalLight.position.set(5, 10, 7);
    scene.add(directionalLight);
    const fill1 = new THREE.PointLight(0xfff2e0, 0.35, 0, 2);
    fill1.position.set(-8, 4, 6);
    scene.add(fill1);
    const fill2 = new THREE.PointLight(0xe0f0ff, 0.25, 0, 2);
    fill2.position.set(8, -2, 4);
    scene.add(fill2);

    // Model URLs - two cupid models - responsive positioning
    const isMobileLayout = window.innerWidth <= 768;
    const modelUrls = [
        { url: 'cupido.glb', x: isMobileLayout ? -6 : -10, y: 1 },
        { url: 'cupid with tattoos.glb', x: isMobileLayout ? 6 : 8, y: 0 }
    ];
    
    // Register models with loader tracker
    if (window.modelLoadTracker) {
        modelUrls.forEach(() => window.modelLoadTracker.registerModel());
    }

    function collectMaterials(root) {
        const set = new Set();
        root.traverse((child) => {
            if (child.isMesh && child.material) {
                if (Array.isArray(child.material)) child.material.forEach((m) => m && set.add(m));
                else set.add(child.material);
            }
        });
        return Array.from(set);
    }

    function setContainerOpacity(container, opacity) {
        const mats = container.userData && container.userData.materials;
        if (mats && mats.length) {
            mats.forEach((m) => {
                m.transparent = true;
                m.opacity = opacity;
            });
        } else {
            container.traverse((child) => {
                if (child.isMesh && child.material) {
                    if (Array.isArray(child.material)) child.material.forEach((m) => { m.transparent = true; m.opacity = opacity; });
                    else { child.material.transparent = true; child.material.opacity = opacity; }
                }
            });
        }
    }

    const loadingManager = new THREE.LoadingManager();
    const loader = new THREE.GLTFLoader(loadingManager);
    
    // Enable Draco compression decoder for faster loading
    if (THREE.DRACOLoader) {
        const dracoLoader = new THREE.DRACOLoader();
        dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.4.3/');
        dracoLoader.setDecoderConfig({ type: 'js' });
        loader.setDRACOLoader(dracoLoader);
    }

    loadingManager.onLoad = () => {
        if (window.modelLoadTracker) {
            modelUrls.forEach(() => window.modelLoadTracker.modelLoaded());
        }

        scene.traverse((obj) => {
            if (!obj.isMesh) return;
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => {
                if (!m) return;
                if (m.envMapIntensity !== undefined) {
                    m.envMapIntensity = Math.max(m.envMapIntensity, 1.0);
                }
                if (m.emissive && m.emissiveIntensity !== undefined) {
                    m.emissiveIntensity = Math.max(m.emissiveIntensity, 0.05);
                }
                m.needsUpdate = true;
            });
        });

        try {
            const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            const modelContainers = scene.children.filter(c => c.userData && c.userData.url);
            modelContainers.forEach((c) => {
                const stConfig = {
                    trigger: '.specimen-3',
                    start: 'top 85%',
                    end: 'bottom 15%',
                    scrub: 1.2
                };

                if (!prefersReduced && window.gsap && window.ScrollTrigger) {
                    gsap.to(c.rotation, {
                        y: '+=2',
                        x: '+=0.3',
                        ease: 'none',
                        scrollTrigger: stConfig
                    });
                }

                const opacityProxy = { value: 0 };
                gsap.timeline({
                    scrollTrigger: {
                        ...stConfig,
                        onUpdate: () => {
                            const v = opacityProxy.value;
                            c.visible = v > 0.01;
                            setContainerOpacity(c, v);
                        }
                    }
                })
                .to(opacityProxy, { value: 1, ease: 'none', duration: 0.33 })
                .to(opacityProxy, { value: 1, ease: 'none', duration: 0.34 })
                .to(opacityProxy, { value: 0, ease: 'none', duration: 0.33 });
            });
        } catch (e) {
            console.warn('Scroll-driven animations failed:', e);
        }
    };

    loadingManager.onError = (url) => {
        console.error(`Error loading ${url}`);
    };

    modelUrls.forEach((item) => {
        loader.load(item.url, (gltf) => {
            const container = new THREE.Group();
            container.userData.url = item.url;
            const model = gltf.scene;
            container.add(model);

            container.position.set(item.x, item.y, 0);
            container.visible = false;

            const bbox = new THREE.Box3().setFromObject(model);
            const size = new THREE.Vector3();
            bbox.getSize(size);
            const maxDim = Math.max(size.x, size.y, size.z);
            // Responsive scaling for mobile
            const isMobileScale = window.innerWidth <= 768;
            const desiredSize = isMobileScale ? 8.0 : 8.5;
            let normalizeScale = 1.0;
            if (maxDim > 0.0001) normalizeScale = desiredSize / maxDim;

            const bboxCenter = new THREE.Vector3();
            bbox.getCenter(bboxCenter);
            model.position.sub(bboxCenter);

            const gridScale = normalizeScale * (isMobileScale ? 1.2 : 1.35);
            container.scale.setScalar(gridScale);

            container.userData.materials = collectMaterials(container);
            setContainerOpacity(container, 0);

            scene.add(container);
        });
    });

    function animate() {
        requestAnimationFrame(animate);
        renderer.render(scene, camera);
    }
    animate();

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
        // Update camera z position on resize for mobile
        const isMobileResize = window.innerWidth <= 768;
        camera.position.z = isMobileResize ? 28 : 20;
    });
})();

// --- Smooth scroll effects for .main-section ---
// Create subtle parallax/transforms tied to vertical scroll
;(function initMainSectionScrollEffects(){
    // Wait for DOM and GSAP to be ready
    function init() {
        try {
            // Respect reduced motion
            const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (prefersReduced || !window.gsap || !window.ScrollTrigger) return;

            // Parallax background morph container (moves slower than scroll)
            if (document.querySelector('.main-section') && document.getElementById('morph-container')) {
                gsap.to('#morph-container', {
                    yPercent: -10,
                    ease: 'none',
                    scrollTrigger: {
                        trigger: '.main-section',
                        start: 'top top',
                        end: 'bottom top',
                        scrub: 1
                    }
                });
            }

            // Gentle lift of the title as you scroll
            if (document.querySelector('.title-section')) {
                gsap.to('.title-section', {
                    y: -60,
                    ease: 'none',
                    scrollTrigger: {
                        trigger: '.main-section',
                        start: 'top bottom',
                        end: 'bottom top',
                        scrub: 1
                    }
                });
            }

            // Split text animation for section-description
            if (document.querySelector('.section-description')) {
                const descText = document.querySelector('.section-description p');
                if (descText) {
                    // Split text into words
                    const text = descText.textContent;
                    const words = text.split(' ');
                    descText.innerHTML = words.map(word => `<span class="word">${word}</span>`).join(' ');
                    
                    // Animate words in immediately on page load
                    gsap.from('.section-description .word', {
                        opacity: 0,
                        y: 20,
                        rotationX: -90,
                        transformOrigin: 'top center',
                        duration: 0.8,
                        stagger: 0.03,
                        ease: 'back.out(1.7)',
                        delay: 0.3
                    });
                    
                    // Slight parallax on scroll
                    gsap.to('.section-description', {
                        y: -40,
                        ease: 'none',
                        scrollTrigger: {
                            trigger: '.main-section',
                            start: 'top bottom',
                            end: 'bottom top',
                            scrub: 1
                        }
                    });
                }
            }

            // Optional: nudge the bottom specimen description
            if (document.querySelector('.specimen-description')) {
                gsap.fromTo('.specimen-description', { y: 20, opacity: 0.95 }, {
                    y: -30,
                    opacity: 1,
                    ease: 'none',
                    scrollTrigger: {
                        trigger: '.main-section',
                        start: 'top bottom',
                        end: 'bottom top',
                        scrub: 1
                    }
                });
            }
        } catch (e) {
            console.warn('Main section scroll effects could not be initialized:', e);
        }
    }
    
    // Run when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();

// --- Pieces Carousel: Horizontal scrolling 3D models ---
;(function initPiecesCarousel() {
    const carouselContainer = document.querySelector('.pieces-carousel');
    // Only run on specimen-1.html
    if (!carouselContainer || !document.querySelector('.specimen-container-1')) {
        return;
    }

    // Progress bar element inside the carousel
    const progressBarEl = carouselContainer.querySelector('.carousel-progress-bar');

    // Create wrapper for all model cards
    const cardsWrapper = document.createElement('div');
    cardsWrapper.className = 'carousel-cards-wrapper';
    carouselContainer.appendChild(cardsWrapper);

    // All 8 models for carousel with metadata
    const carouselModels = [
        { 
            file: 'kaeru.glb', 
            name: 'Kaeru',
            slug: 'frog',
            description: 'Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo.'
        },
        { 
            file: 'hariko.glb', 
            name: 'Hariko',
            slug: 'iger1',
            description: 'Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla.'
        },
        { 
            file: 'kitsune.glb', 
            name: 'Kitsune',
            slug: 'kitsune',
            description: 'Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim.'
        },
        { 
            file: 'konosu.glb', 
            name: 'Konosu',
            slug: 'knosu',
            description: 'Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium.'
        },
        { 
            file: 'maneki neko.glb', 
            name: 'Maneki-neko',
            slug: 'maneki',
            description: 'Totam rem aperiam, eaque ipsa quae ab illo inventore veritatis et quasi architecto beatae vitae.'
        },
        { 
            file: 'harico.glb', 
            name: 'Harico Tiger',
            slug: 'tiger2',
            description: 'Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit, sed quia consequuntur.'
        },
        { 
            file: 'byakoo.glb', 
            name: 'Byakko',
            slug: 'tigre3',
            description: 'Neque porro quisquam est, qui dolorem ipsum quia dolor sit amet, consectetur, adipisci velit.'
        }
    ];

    const carouselLoader = new THREE.GLTFLoader();
    
    // Enable Draco compression decoder for faster loading
    if (THREE.DRACOLoader) {
        const dracoLoader = new THREE.DRACOLoader();
        dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.4.3/');
        dracoLoader.setDecoderConfig({ type: 'js' });
        carouselLoader.setDRACOLoader(dracoLoader);
    }
    
    const modelCards = [];

    if (window.modelLoadTracker) {
        carouselModels.forEach(() => window.modelLoadTracker.registerModel());
    }

    // Create each model card with its own canvas and info
    carouselModels.forEach((modelData, index) => {
        // Create card container
        const modelCard = document.createElement('div');
        modelCard.className = 'model-card';
        modelCard.dataset.index = index;

        // Create canvas wrapper with overlay
        const canvasWrapper = document.createElement('div');
        canvasWrapper.className = 'model-card-canvas-wrapper';
        
        // Create canvas for this model
        const canvas = document.createElement('canvas');
        canvas.className = 'model-card-canvas';
        canvas.style.backgroundColor = 'transparent';
        canvasWrapper.appendChild(canvas);
        
        // Create hover overlay
        const overlay = document.createElement('div');
        overlay.className = 'model-card-overlay';
        overlay.innerHTML = `<span class="overlay-text">${modelData.name.toUpperCase()}</span>`;
        canvasWrapper.appendChild(overlay);
        
        modelCard.appendChild(canvasWrapper);

        // Create info section
        const infoDiv = document.createElement('div');
        infoDiv.className = 'model-card-info';
        infoDiv.innerHTML = `
            <h3 class="model-card-title">${modelData.name}</h3>
            <p class="model-card-description">${modelData.description}</p>
        `;
        modelCard.appendChild(infoDiv);

        cardsWrapper.appendChild(modelCard);
        
        // Setup Three.js scene for this model
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000);
        camera.position.set(0, 0, 10);

        const renderer = new THREE.WebGLRenderer({
            canvas: canvas,
            alpha: true,
            antialias: true
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        // Dynamic responsive sizing - match actual canvas dimensions
        function updateRendererSize() {
            const width = canvas.clientWidth || 550;
            const height = canvas.clientHeight || 550;
            renderer.setSize(width, height);
        }
        updateRendererSize();
        window.addEventListener('resize', updateRendererSize);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.outputEncoding = THREE.sRGBEncoding;
        renderer.toneMappingExposure = 1.15;
        renderer.setClearColor(0x5b5b5b, 0);

        // No environment map; keep lights

        // Lighting - more robust setup
        const ambLight = new THREE.AmbientLight(0xffffff, 1.0);
        scene.add(ambLight);
        const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
        dirLight.position.set(5, 10, 7);
        scene.add(dirLight);
        const fillLight = new THREE.DirectionalLight(0xffffff, 0.5);
        fillLight.position.set(-5, 0, -5);
        scene.add(fillLight);

        // Store for animation
        const cardData = {
            element: modelCard,
            renderer: renderer,
            camera: camera,
            scene: scene,
            model: null
        };

        // Load model
        carouselLoader.load(
            modelData.file, 
            (gltf) => {
                const model = gltf.scene;

                // Normalize model size - make bigger and center
                const bbox = new THREE.Box3().setFromObject(model);
                const size = new THREE.Vector3();
                bbox.getSize(size);
                const maxDim = Math.max(size.x, size.y, size.z);
                const isMobile = window.innerWidth <= 768;
                const scale = maxDim > 0 ? (isMobile ? 6.5 : 6.0) / maxDim : 1.0;

                // Center the model at origin
                const bboxCenter = new THREE.Vector3();
                bbox.getCenter(bboxCenter);
                model.position.set(
                    -bboxCenter.x * scale,
                    -bboxCenter.y * scale,
                    -bboxCenter.z * scale
                );
                model.scale.setScalar(scale);

                scene.add(model);
                cardData.model = model;
                
                // Notify loader tracker
                if (window.modelLoadTracker) {
                    window.modelLoadTracker.modelLoaded();
                }
            },
            (progress) => {
                // Optional: track loading progress
            },
            (error) => {
                console.error(`Error loading ${modelData.file}:`, error);
            }
        );

        // Click to navigate
        modelCard.addEventListener('click', () => {
            window.location.href = `model-${modelData.slug}.html`;
        });

        modelCards.push(cardData);
    });

    // Start animation immediately (don't wait for models to load)
    function animateAllModels() {
        requestAnimationFrame(animateAllModels);
        
        modelCards.forEach(cardData => {
            if (cardData.model) {
                cardData.model.rotation.y += 0.008;
            }
            cardData.renderer.render(cardData.scene, cardData.camera);
        });
    }
    animateAllModels();

    // Wait for all cards to be added to DOM before measuring
    setTimeout(() => {
        // Calculate wrapper width based on cards
        const isMobile = window.innerWidth <= 768;
        if (isMobile) {
            // Mobile: read actual card widths from CSS flex calculation
            const firstCard = cardsWrapper.querySelector('.model-card');
            if (firstCard) {
                const cardWidth = firstCard.offsetWidth;
                const gap = 20;
                const padding = 48;
                const totalCards = cardsWrapper.children.length;
                const totalWidth = (cardWidth * totalCards) + (gap * (totalCards - 1)) + padding;
                cardsWrapper.style.minWidth = `${totalWidth}px`;
            }
        } else {
            // Desktop: fixed card sizes
            const totalCards = cardsWrapper.children.length;
            const cardWidth = 550;
            const gap = 60;
            const padding = 120;
            const totalWidth = (cardWidth * totalCards) + (gap * (totalCards - 1)) + padding;
            cardsWrapper.style.minWidth = `${totalWidth}px`;
        }

        // Horizontal scroll hijack - vertical scroll moves carousel horizontally
        if (window.gsap && window.ScrollTrigger) {
            const getMaxScroll = () => {
                return Math.max(0, cardsWrapper.scrollWidth - carouselContainer.offsetWidth);
            };

            const maxScroll = getMaxScroll();

            gsap.to(cardsWrapper, {
                x: -maxScroll,
                ease: 'none',
                scrollTrigger: {
                    id: 'carousel-scroll',
                    trigger: '.pieces-carousel',
                    start: 'top top',
                    end: `+=${maxScroll * 2}`,
                    scrub: 1,
                    pin: true,
                    anticipatePin: 1,
                    onUpdate: (self) => {
                        if (progressBarEl) {
                            progressBarEl.style.width = (self.progress * 100) + '%';
                        }
                    },
                    invalidateOnRefresh: true
                }
            });
        }
    }, 200);

    // Handle resize
    window.addEventListener('resize', () => {
        // Recalculate wrapper width
        const isMobile = window.innerWidth <= 768;
        if (isMobile) {
            const firstCard = cardsWrapper.querySelector('.model-card');
            if (firstCard) {
                const cardWidth = firstCard.offsetWidth;
                const gap = 20;
                const padding = 48;
                const totalCards = cardsWrapper.children.length;
                const totalWidth = (cardWidth * totalCards) + (gap * (totalCards - 1)) + padding;
                cardsWrapper.style.minWidth = `${totalWidth}px`;
            }
        } else {
            const totalCards = cardsWrapper.children.length;
            const totalWidth = (550 * totalCards) + (60 * (totalCards - 1)) + 120;
            cardsWrapper.style.minWidth = `${totalWidth}px`;
        }
        
        // Update renderer sizes
        modelCards.forEach(cardData => {
            const canvas = cardData.renderer.domElement;
            const width = canvas.clientWidth || 550;
            const height = canvas.clientHeight || 550;
            cardData.renderer.setSize(width, height);
        });
        
        if (window.ScrollTrigger) {
            window.ScrollTrigger.refresh();
        }
    });
})();

// --- Specimen 2 Carousel: Ceramic Models ---
;(function initSpecimen2Carousel() {
    const carouselContainer = document.querySelector('.pieces-carousel');
    // Only run on specimen-2.html
    if (!carouselContainer || !document.querySelector('.specimen-container-2')) {
        return;
    }

    // Progress bar element inside the carousel
    const progressBarEl = carouselContainer.querySelector('.carousel-progress-bar');

    // Create wrapper for all model cards
    const cardsWrapper = document.createElement('div');
    cardsWrapper.className = 'carousel-cards-wrapper';
    carouselContainer.appendChild(cardsWrapper);

    // Models for the Specimen 2 carousel
    const carouselModels = [
        { 
            file: 'candle-holder.glb', 
            name: 'Candle Holder',
            slug: 'candle-holder',
            description: 'A handcrafted ceramic candle holder.'
        },
        { 
            file: 'fruit-bowl.glb', 
            name: 'Fruit Bowl',
            slug: 'fruit-bowl',
            description: 'A unique bowl for holding fruit.'
        },
        { 
            file: 'utensil-drainer.glb', 
            name: 'Utensil Drainer',
            slug: 'utensil-drainer',
            description: 'A practical ceramic to hold and dry utensils.'
        },
        { 
            file: 'star-plate.glb', 
            name: 'Star Plate',
            slug: 'star-plate',
            description: 'An expressive plate with a star motif.'
        }
    ];

    const carouselLoader = new THREE.GLTFLoader();
    
    // Enable Draco compression decoder for faster loading
    if (THREE.DRACOLoader) {
        const dracoLoader = new THREE.DRACOLoader();
        dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.4.3/');
        dracoLoader.setDecoderConfig({ type: 'js' });
        carouselLoader.setDRACOLoader(dracoLoader);
    }
    
    const modelCards = [];

    if (window.modelLoadTracker) {
        carouselModels.forEach(() => window.modelLoadTracker.registerModel());
    }

    // Create each model card with its own canvas and info
    carouselModels.forEach((modelData, index) => {
        // Create card container
        const modelCard = document.createElement('div');
        modelCard.className = 'model-card';
        modelCard.dataset.index = index;

        // Create canvas wrapper with overlay
        const canvasWrapper = document.createElement('div');
        canvasWrapper.className = 'model-card-canvas-wrapper';
        
        // Create canvas for this model
        const canvas = document.createElement('canvas');
        canvas.className = 'model-card-canvas';
        canvas.style.backgroundColor = 'transparent';
        canvasWrapper.appendChild(canvas);
        
        // Create hover overlay
        const overlay = document.createElement('div');
        overlay.className = 'model-card-overlay';
        overlay.innerHTML = `<span class="overlay-text">${modelData.name.toUpperCase()}</span>`;
        canvasWrapper.appendChild(overlay);
        
        modelCard.appendChild(canvasWrapper);

        // Create info section
        const infoDiv = document.createElement('div');
        infoDiv.className = 'model-card-info';
        infoDiv.innerHTML = `
            <h3 class="model-card-title">${modelData.name}</h3>
            <p class="model-card-description">${modelData.description}</p>
        `;
        modelCard.appendChild(infoDiv);

        cardsWrapper.appendChild(modelCard);
        
        // Setup Three.js scene for this model
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000);
        camera.position.set(0, 0, 10);

        const renderer = new THREE.WebGLRenderer({
            canvas: canvas,
            alpha: true,
            antialias: true
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        function updateRendererSize() {
            const width = canvas.clientWidth || 550;
            const height = canvas.clientHeight || 550;
            renderer.setSize(width, height);
        }
        updateRendererSize();
        window.addEventListener('resize', updateRendererSize);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.outputEncoding = THREE.sRGBEncoding;
        renderer.toneMappingExposure = 1.15;
        renderer.setClearColor(0x5b5b5b, 0);

        // No environment map; keep lights

        // Lighting
        const ambLight = new THREE.AmbientLight(0xffffff, 1.0);
        scene.add(ambLight);
        const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
        dirLight.position.set(5, 10, 7);
        scene.add(dirLight);
        const fillLight = new THREE.DirectionalLight(0xffffff, 0.5);
        fillLight.position.set(-5, 0, -5);
        scene.add(fillLight);

        const cardData = {
            element: modelCard,
            renderer: renderer,
            camera: camera,
            scene: scene,
            model: null
        };

        // Load model
        carouselLoader.load(
            modelData.file, 
            (gltf) => {
                const model = gltf.scene;
                const bbox = new THREE.Box3().setFromObject(model);
                const size = new THREE.Vector3();
                bbox.getSize(size);
                const maxDim = Math.max(size.x, size.y, size.z);
                const isMobile = window.innerWidth <= 768;
                const scale = maxDim > 0 ? (isMobile ? 6.5 : 6.0) / maxDim : 1.0;
                const bboxCenter = new THREE.Vector3();
                bbox.getCenter(bboxCenter);
                model.position.set(-bboxCenter.x * scale, -bboxCenter.y * scale, -bboxCenter.z * scale);
                model.scale.setScalar(scale);
                scene.add(model);
                cardData.model = model;
                if (window.modelLoadTracker) {
                    window.modelLoadTracker.modelLoaded();
                }
            }
        );

        // Click to navigate to model detail page
        modelCard.addEventListener('click', () => {
            window.location.href = `model-${modelData.slug}.html`;
        });

        modelCards.push(cardData);
    });

    function animateAllModels() {
        requestAnimationFrame(animateAllModels);
        modelCards.forEach(cardData => {
            if (cardData.model) {
                cardData.model.rotation.y += 0.008;
            }
            cardData.renderer.render(cardData.scene, cardData.camera);
        });
    }
    animateAllModels();

    setTimeout(() => {
        // Calculate wrapper width
        const isMobile = window.innerWidth <= 768;
        if (isMobile) {
            const firstCard = cardsWrapper.querySelector('.model-card');
            if (firstCard) {
                const cardWidth = firstCard.offsetWidth;
                const gap = 20;
                const padding = 48;
                const totalCards = cardsWrapper.children.length;
                const totalWidth = (cardWidth * totalCards) + (gap * (totalCards - 1)) + padding;
                cardsWrapper.style.minWidth = `${totalWidth}px`;
            }
        } else {
            const totalCards = cardsWrapper.children.length;
            const totalWidth = (550 * totalCards) + (60 * (totalCards - 1)) + 120;
            cardsWrapper.style.minWidth = `${totalWidth}px`;
        }

        if (window.gsap && window.ScrollTrigger) {
            const getMaxScroll = () => Math.max(0, cardsWrapper.scrollWidth - carouselContainer.offsetWidth);
            const maxScroll = getMaxScroll();

            gsap.to(cardsWrapper, {
                x: -maxScroll,
                ease: 'none',
                scrollTrigger: {
                    id: 'carousel-scroll-specimen2',
                    trigger: '.pieces-carousel',
                    start: 'top top',
                    end: `+=${maxScroll * 2}`,
                    scrub: 1,
                    pin: true,
                    anticipatePin: 1,
                    onUpdate: (self) => {
                        if (progressBarEl) {
                            progressBarEl.style.width = (self.progress * 100) + '%';
                        }
                    },
                    invalidateOnRefresh: true
                }
            });
        }
    }, 200);

    window.addEventListener('resize', () => {
        // Recalculate wrapper width
        const isMobile = window.innerWidth <= 768;
        if (isMobile) {
            const firstCard = cardsWrapper.querySelector('.model-card');
            if (firstCard) {
                const cardWidth = firstCard.offsetWidth;
                const gap = 20;
                const padding = 48;
                const totalCards = cardsWrapper.children.length;
                const totalWidth = (cardWidth * totalCards) + (gap * (totalCards - 1)) + padding;
                cardsWrapper.style.minWidth = `${totalWidth}px`;
            }
        } else {
            const totalCards = cardsWrapper.children.length;
            const totalWidth = (550 * totalCards) + (60 * (totalCards - 1)) + 120;
            cardsWrapper.style.minWidth = `${totalWidth}px`;
        }
        
        // Update renderer sizes
        modelCards.forEach(cardData => {
            const canvas = cardData.renderer.domElement;
            const width = canvas.clientWidth || 550;
            const height = canvas.clientHeight || 550;
            cardData.renderer.setSize(width, height);
        });
        
        if (window.ScrollTrigger) {
            window.ScrollTrigger.refresh();
        }
    });
})();

// --- Specimen 3 Carousel: Cupid Models ---
;(function initSpecimen3Carousel() {
    const carouselContainer = document.querySelector('.pieces-carousel');
    if (!carouselContainer || !document.querySelector('.specimen-container-3')) {
        return;
    }

    const progressBarEl = carouselContainer.querySelector('.carousel-progress-bar');
    const cardsWrapper = document.createElement('div');
    cardsWrapper.className = 'carousel-cards-wrapper';
    carouselContainer.appendChild(cardsWrapper);

    const carouselModels = [
        { file: 'cupido.glb', name: 'Cupido', slug: 'cupido', description: 'Classic cupid embodying innocence.' },
        { file: 'tattooed-cupid.glb', name: 'Tattooed Cupid', slug: 'cupidtatoo', description: 'Contemporary cupid with rebellious edge.' }
    ];

    const carouselLoader = new THREE.GLTFLoader();
    
    // Enable Draco compression decoder for faster loading
    if (THREE.DRACOLoader) {
        const dracoLoader = new THREE.DRACOLoader();
        dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.4.3/');
        dracoLoader.setDecoderConfig({ type: 'js' });
        carouselLoader.setDRACOLoader(dracoLoader);
    }
    
    const modelCards = [];
    
    if (window.modelLoadTracker) {
        carouselModels.forEach(() => window.modelLoadTracker.registerModel());
    }

    carouselModels.forEach((modelData) => {
        const modelCard = document.createElement('div');
        modelCard.className = 'model-card';
        
        const canvasWrapper = document.createElement('div');
        canvasWrapper.className = 'model-card-canvas-wrapper';
        
        const canvas = document.createElement('canvas');
        canvas.className = 'model-card-canvas';
        canvasWrapper.appendChild(canvas);
        
        const overlay = document.createElement('div');
        overlay.className = 'model-card-overlay';
        const overlayText = document.createElement('div');
        overlayText.className = 'overlay-text';
        overlayText.textContent = modelData.name;
        overlay.appendChild(overlayText);
        canvasWrapper.appendChild(overlay);
        
        modelCard.appendChild(canvasWrapper);
        cardsWrapper.appendChild(modelCard);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000);
        camera.position.z = 8;

        const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        function updateRendererSize() {
            const width = canvas.clientWidth || 550;
            const height = canvas.clientHeight || 550;
            renderer.setSize(width, height);
        }
        updateRendererSize();
        window.addEventListener('resize', updateRendererSize);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.outputEncoding = THREE.sRGBEncoding;
        renderer.toneMappingExposure = 1.15;
        renderer.setClearColor(0x5b5b5b, 0);

        // No environment map; keep lights

        const ambLight = new THREE.AmbientLight(0xffffff, 1.0);
        scene.add(ambLight);
        const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
        dirLight.position.set(5, 10, 7);
        scene.add(dirLight);
        const fillLight = new THREE.DirectionalLight(0xffffff, 0.5);
        fillLight.position.set(-5, 0, -5);
        scene.add(fillLight);

        const cardData = { element: modelCard, renderer, camera, scene, model: null };

        carouselLoader.load(
            modelData.file, 
            (gltf) => {
                const model = gltf.scene;
                const bbox = new THREE.Box3().setFromObject(model);
                const size = new THREE.Vector3();
                bbox.getSize(size);
                const maxDim = Math.max(size.x, size.y, size.z);
                const isMobile = window.innerWidth <= 768;
                const scale = maxDim > 0 ? (isMobile ? 6.5 : 6.0) / maxDim : 1.0;
                const bboxCenter = new THREE.Vector3();
                bbox.getCenter(bboxCenter);
                model.position.set(-bboxCenter.x * scale, -bboxCenter.y * scale, -bboxCenter.z * scale);
                model.scale.setScalar(scale);
                scene.add(model);
                cardData.model = model;
                if (window.modelLoadTracker) window.modelLoadTracker.modelLoaded();
            },
            (progress) => {},
            (error) => console.error(`Error loading ${modelData.file}:`, error)
        );

        modelCard.addEventListener('click', () => window.location.href = `model-${modelData.slug}.html`);
        modelCards.push(cardData);
    });

    function animateAllModels() {
        requestAnimationFrame(animateAllModels);
        modelCards.forEach(cardData => {
            if (cardData.model) cardData.model.rotation.y += 0.008;
            cardData.renderer.render(cardData.scene, cardData.camera);
        });
    }
    animateAllModels();

    setTimeout(() => {
        // Calculate wrapper width
        const isMobile = window.innerWidth <= 768;
        if (isMobile) {
            const firstCard = cardsWrapper.querySelector('.model-card');
            if (firstCard) {
                const cardWidth = firstCard.offsetWidth;
                const gap = 20;
                const padding = 48;
                const totalCards = cardsWrapper.children.length;
                const totalWidth = (cardWidth * totalCards) + (gap * (totalCards - 1)) + padding;
                cardsWrapper.style.minWidth = `${totalWidth}px`;
            }
        } else {
            const totalCards = cardsWrapper.children.length;
            const totalWidth = (550 * totalCards) + (60 * (totalCards - 1)) + 120;
            cardsWrapper.style.minWidth = `${totalWidth}px`;
        }

        if (window.gsap && window.ScrollTrigger) {
            const getMaxScroll = () => Math.max(0, cardsWrapper.scrollWidth - carouselContainer.offsetWidth);
            const maxScroll = getMaxScroll();
            gsap.to(cardsWrapper, {
                x: -maxScroll,
                ease: 'none',
                scrollTrigger: {
                    id: 'carousel-scroll-specimen3',
                    trigger: '.pieces-carousel',
                    start: 'top top',
                    end: `+=${maxScroll * 2}`,
                    scrub: 1,
                    pin: true,
                    anticipatePin: 1,
                    onUpdate: (self) => { if (progressBarEl) progressBarEl.style.width = (self.progress * 100) + '%'; },
                    invalidateOnRefresh: true
                }
            });
        }
    }, 200);

    window.addEventListener('resize', () => {
        // Recalculate wrapper width
        const isMobile = window.innerWidth <= 768;
        if (isMobile) {
            const firstCard = cardsWrapper.querySelector('.model-card');
            if (firstCard) {
                const cardWidth = firstCard.offsetWidth;
                const gap = 20;
                const padding = 48;
                const totalCards = cardsWrapper.children.length;
                const totalWidth = (cardWidth * totalCards) + (gap * (totalCards - 1)) + padding;
                cardsWrapper.style.minWidth = `${totalWidth}px`;
            }
        } else {
            const totalCards = cardsWrapper.children.length;
            const totalWidth = (550 * totalCards) + (60 * (totalCards - 1)) + 120;
            cardsWrapper.style.minWidth = `${totalWidth}px`;
        }
        
        // Update renderer sizes
        modelCards.forEach(cardData => {
            const canvas = cardData.renderer.domElement;
            const width = canvas.clientWidth || 550;
            const height = canvas.clientHeight || 550;
            cardData.renderer.setSize(width, height);
        });
        
        if (window.ScrollTrigger) {
            window.ScrollTrigger.refresh();
        }
    });
})();
