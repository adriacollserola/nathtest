// Background morph using Three.js
// Loads an array of images and smoothly morphs between them using a shader displacement

(function () {
    if (typeof THREE === 'undefined') return console.warn('Three.js not found for background morph');
    if (typeof gsap === 'undefined') return console.warn('GSAP not found for background morph');

    const imageFiles = [
        '11_1_2025 3.png',
        '11_1_2025.png',
        '11_2_2025 2.png',
        '11_2_2025 3.png',
        '11_2_2025 4.png',
        '11_2_2025 5.png',
        '11_2_2025.png',
        'Tiger1 1.png',
        'Tsukumogami.png'
    ];

    const canvas = document.getElementById('bg-morph');
    if (!canvas) return; // nothing to do

    const renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    // plane covering clipspace
    const geometry = new THREE.PlaneBufferGeometry(2, 2);

    // basic noise function in shader (2D)
    const fragmentShader = `
    precision highp float;
    uniform sampler2D uTex1;
    uniform sampler2D uTex2;
    uniform float uMix;
    uniform float uTime;
    uniform vec2 uResolution;

    // 2D Random
    float rand(vec2 co){
        return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
    }

    // Simple 2D noise
    float noise(vec2 p){
        vec2 i = floor(p);
        vec2 f = fract(p);
        float a = rand(i);
        float b = rand(i + vec2(1.0, 0.0));
        float c = rand(i + vec2(0.0, 1.0));
        float d = rand(i + vec2(1.0, 1.0));
        vec2 u = f*f*(3.0-2.0*f);
        return mix(a, b, u.x) + (c - a)* u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
    }

    void main(){
        vec2 uv = gl_FragCoord.xy / uResolution.xy;
        // correct aspect
        uv = uv;

        float t = uTime * 0.2;
        // displacement based on layered noise
        float n = noise(uv * 10.0 + t);
        float n2 = noise(uv * 20.0 - t * 0.5);
        float disp = (n * 0.6 + n2 * 0.4) * 0.08;

        vec2 uv1 = uv + vec2(disp * sin(uMix * 3.1415), disp * cos(uMix * 3.1415));
        vec2 uv2 = uv - vec2(disp * cos(uMix * 3.1415), disp * sin(uMix * 3.1415));

        vec4 c1 = texture2D(uTex1, uv1);
        vec4 c2 = texture2D(uTex2, uv2);

        vec4 color = mix(c1, c2, smoothstep(0.0, 1.0, uMix));
        // subtle vibrance
        color.rgb = pow(color.rgb, vec3(1.05));

        gl_FragColor = color;
    }
    `;

    const vertexShader = `
    precision highp float;
    attribute vec3 position;
    varying vec2 vUv;
    void main(){
        vUv = position.xy * 0.5 + 0.5;
        gl_Position = vec4(position, 1.0);
    }
    `;

    const loader = new THREE.TextureLoader();
    const textures = [];
    let loaded = 0;

    imageFiles.forEach((f, i) => {
        loader.load(f, (tex) => {
            tex.minFilter = THREE.LinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.generateMipmaps = false;
            textures[i] = tex;
            loaded++;
            console.log('Loaded background image:', f);
            if (loaded === imageFiles.length) init();
        }, undefined, (err) => {
            console.warn('Failed to load', f, err);
            // still push a placeholder to keep indices consistent
            const placeholder = new THREE.Texture();
            textures[i] = placeholder;
            loaded++;
            if (loaded === imageFiles.length) init();
        });
    });

    let material, mesh;
    let iA = 0, iB = 1;
    let mixVal = 0;

    function init() {
        material = new THREE.ShaderMaterial({
            uniforms: {
                uTex1: { value: textures[iA] },
                uTex2: { value: textures[iB] },
                uMix: { value: 0 },
                uTime: { value: 0 },
                uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) }
            },
            vertexShader: vertexShader,
            fragmentShader: fragmentShader,
            transparent: true
        });

        mesh = new THREE.Mesh(geometry, material);
        scene.add(mesh);

        console.log('Background morph initialized. Textures:', textures.length);

        onResize();
        animate();
        startCycle();
    }

    function startCycle() {
        // cycle through textures every 4.5s with a 1s morph
        setInterval(() => {
            const next = (iB + 1) % textures.length;
            // set next texture as uTex2 and animate uMix from 0->1
            material.uniforms.uTex1.value = textures[iB];
            material.uniforms.uTex2.value = textures[next];
            material.needsUpdate = true;
            gsap.fromTo(material.uniforms.uMix, { value: 0 }, { value: 1, duration: 1.0, ease: 'power2.inOut', onComplete: () => {
                // after morph, rotate indices so next becomes primary
                iA = iB;
                iB = next;
                material.uniforms.uTex1.value = textures[iA];
                material.uniforms.uMix.value = 0;
                material.needsUpdate = true;
            }});
        }, 4500);
    }

    function animate() {
        requestAnimationFrame(animate);
        if (material) material.uniforms.uTime.value += 0.016;
        renderer.render(scene, camera);
    }

    function onResize() {
        const rect = document.querySelector('.main-section').getBoundingClientRect();
        const w = Math.max(16, Math.floor(rect.width));
        const h = Math.max(16, Math.floor(rect.height));
        renderer.setSize(w, h);
        if (material) material.uniforms.uResolution.value.set(w, h);
    }

    window.addEventListener('resize', onResize);

})();
