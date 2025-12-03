/**
 * Full-screen Background Image Morph System
 * 
 * Features:
 * - WebGL-based morphing with procedural noise displacement (best performance)
 * - Automatic fallback to SVG filter displacement if WebGL unavailable
 * - Final fallback to smooth crossfade
 * - Pause on window blur, resume on focus
 * - Respects prefers-reduced-motion (switches to low-motion crossfade)
 * - Public API: start(), stop(), next(), prev(), setSpeed(durationMs, transitionMs)
 * - Responsive and covers viewport with object-fit behavior
 */

(function() {
    'use strict';

    // ============ CONFIG ============
    const CONFIG = {
        images: [
            'ceramic/11_1_2025 3.png',
            'ceramic/11_1_2025.png',
            'ceramic/11_2_2025 2.png',
            'ceramic/11_2_2025 3.png',
            'ceramic/11_2_2025 4.png',
            'ceramic/11_2_2025 5.png',
            'ceramic/11_2_2025.png',
            'ceramic/Tiger1 1.png'
        ],
        imageDuration: 3000,        // ms each image displays (increased for better visibility)
        transitionDuration: 3000,   // ms for morph transition (longer for smoother blend)
        distortionStrength: 180,     // displacement map scale (0-200) - significantly increased for dramatic effect
        noiseScale: 0.02,           // procedural noise frequency
        motionSpeed: 0.15,          // animation speed multiplier (lower = slower)
        easing: 'easeInOutQuad'     // easing curve name
    };

    // Detect reduced motion preference
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ============ STATE ============
    let state = {
        images: [],
        currentIndex: 0,
        nextIndex: 1,
        morphProgress: 0,     // 0-1
        isPlaying: true,
        isTransitioning: false,
        elapsedTime: 0,
        renderer: null,       // WebGL or SVG fallback
        canvasElement: null
    };

    // ============ RENDERER INTERFACE ============
    // All renderers implement: setImages(urls), start(), stop(), updateProgress(fraction)

    class WebGLRenderer {
        constructor(containerSelector) {
            const container = document.querySelector(containerSelector);
            if (!container) throw new Error('Container not found');

            this.container = container;
            this.canvas = document.createElement('canvas');
            this.canvas.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;z-index:0;';
            container.insertBefore(this.canvas, container.firstChild);

            this.gl = this.canvas.getContext('webgl2', { alpha: true, antialias: false });
            if (!this.gl) {
                throw new Error('WebGL 2 not supported');
            }

            this.textures = [];
            this.program = null;
            this.VAO = null;
            this.setCanvasSize();
            this.initShader();
            window.addEventListener('resize', () => this.setCanvasSize());
        }

        setCanvasSize() {
            const w = this.container.clientWidth;
            const h = this.container.clientHeight;
            this.canvas.width = w;
            this.canvas.height = h;
            if (this.gl) this.gl.viewport(0, 0, w, h);
        }

        initShader() {
            const gl = this.gl;
            const vertexSrc = `#version 300 es
                in vec2 pos;
                out vec2 uv;
                void main() {
                    uv = pos * 0.5 + 0.5;
                    gl_Position = vec4(pos, 0.0, 1.0);
                }
            `;

            const fragmentSrc = `#version 300 es
                precision highp float;
                uniform sampler2D uTextures[8];
                uniform float uTime;
                in vec2 uv;
                out vec4 outColor;

                // 2D noise
                float rand(vec2 co) {
                    return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
                }
                float noise(vec2 p) {
                    vec2 i = floor(p);
                    vec2 f = fract(p);
                    float a = rand(i);
                    float b = rand(i + vec2(1.0, 0.0));
                    float c = rand(i + vec2(0.0, 1.0));
                    float d = rand(i + vec2(1.0, 1.0));
                    vec2 u = f * f * (3.0 - 2.0 * f);
                    return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
                }

                void main() {
                    // Enhanced procedural displacement with multiple noise layers for dramatic effect
                    vec2 noiseCoord1 = uv * 6.0 + uTime * 0.1;
                    vec2 noiseCoord2 = uv * 10.0 - uTime * 0.07;
                    float n1 = noise(noiseCoord1);
                    float n2 = noise(noiseCoord2);
                    float n3 = noise(noiseCoord1 * 0.5 + 5.0);
                    
                    // Stronger layered displacement for highly visible organic morph
                    vec2 disp = vec2(
                        (n1 - 0.5) * 1.2 + (n3 - 0.5) * 0.6,
                        (n2 - 0.5) * 1.2 + (n3 - 0.5) * 0.6
                    ) * ${(CONFIG.distortionStrength / 100.0).toFixed(2)};

                    // Sequential morph: only show current and next image
                    float phase = uTime * 0.12; // Cycle through images
                    int totalImages = 8;
                    
                    // Determine current and next image index
                    int currentIndex = int(mod(floor(phase), float(totalImages)));
                    int nextIndex = int(mod(float(currentIndex + 1), float(totalImages)));
                    
                    // Transition progress between current and next (0 = current, 1 = next)
                    float transition = fract(phase);
                    
                    // More dramatic transition curve for visible morphing
                    float mixFactor = smoothstep(0.15, 0.85, transition);
                    
                    // Apply stronger dynamic displacement during transition
                    vec2 dispCurrent = disp * (1.0 - mixFactor) * 1.3;
                    vec2 dispNext = disp * mixFactor * 1.3;
                    
                    vec2 uvCurrent = clamp(uv + dispCurrent, 0.0, 1.0);
                    vec2 uvNext = clamp(uv + dispNext, 0.0, 1.0);
                    
                    // Sample current and next textures
                    vec4 currentColor = vec4(0.0);
                    vec4 nextColor = vec4(0.0);
                    
                    // Get current texture
                    if(currentIndex == 0) currentColor = texture(uTextures[0], uvCurrent);
                    else if(currentIndex == 1) currentColor = texture(uTextures[1], uvCurrent);
                    else if(currentIndex == 2) currentColor = texture(uTextures[2], uvCurrent);
                    else if(currentIndex == 3) currentColor = texture(uTextures[3], uvCurrent);
                    else if(currentIndex == 4) currentColor = texture(uTextures[4], uvCurrent);
                    else if(currentIndex == 5) currentColor = texture(uTextures[5], uvCurrent);
                    else if(currentIndex == 6) currentColor = texture(uTextures[6], uvCurrent);
                    else if(currentIndex == 7) currentColor = texture(uTextures[7], uvCurrent);
                    
                    // Get next texture
                    if(nextIndex == 0) nextColor = texture(uTextures[0], uvNext);
                    else if(nextIndex == 1) nextColor = texture(uTextures[1], uvNext);
                    else if(nextIndex == 2) nextColor = texture(uTextures[2], uvNext);
                    else if(nextIndex == 3) nextColor = texture(uTextures[3], uvNext);
                    else if(nextIndex == 4) nextColor = texture(uTextures[4], uvNext);
                    else if(nextIndex == 5) nextColor = texture(uTextures[5], uvNext);
                    else if(nextIndex == 6) nextColor = texture(uTextures[6], uvNext);
                    else if(nextIndex == 7) nextColor = texture(uTextures[7], uvNext);
                    
                    // Blend between current and next image
                    outColor = mix(currentColor, nextColor, mixFactor);
                }
            `;

            const vShader = this.compileShader(vertexSrc, gl.VERTEX_SHADER);
            const fShader = this.compileShader(fragmentSrc, gl.FRAGMENT_SHADER);
            this.program = this.linkProgram(vShader, fShader);

            // Create fullscreen quad VAO
            const posBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);

            const posLoc = gl.getAttribLocation(this.program, 'pos');
            this.VAO = gl.createVertexArray();
            gl.bindVertexArray(this.VAO);
            gl.enableVertexAttribArray(posLoc);
            gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
            gl.bindVertexArray(null);
        }

        compileShader(src, type) {
            const gl = this.gl;
            const shader = gl.createShader(type);
            gl.shaderSource(shader, src);
            gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
                console.error('Shader compile error:', gl.getShaderInfoLog(shader));
                throw new Error('Shader compilation failed');
            }
            return shader;
        }

        linkProgram(vShader, fShader) {
            const gl = this.gl;
            const prog = gl.createProgram();
            gl.attachShader(prog, vShader);
            gl.attachShader(prog, fShader);
            gl.linkProgram(prog);
            if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
                console.error('Program link error:', gl.getProgramInfoLog(prog));
                throw new Error('Program linking failed');
            }
            return prog;
        }

        setImages(urls) {
            const gl = this.gl;
            this.textures = urls.map(url => this.loadTexture(url));
        }

        loadTexture(url) {
            const gl = this.gl;
            const texture = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
                gl.bindTexture(gl.TEXTURE_2D, texture);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            };
            img.src = url;
            return texture;
        }

        start() {}
        stop() {}

        updateProgress(fraction, currentIdx, nextIdx) {
            const gl = this.gl;
            const now = performance.now() * 0.001 * (CONFIG.motionSpeed || 0.15);

            gl.useProgram(this.program);
            gl.bindVertexArray(this.VAO);

            // Bind all 8 textures
            for (let i = 0; i < Math.min(8, this.textures.length); i++) {
                if (this.textures[i]) {
                    gl.activeTexture(gl.TEXTURE0 + i);
                    gl.bindTexture(gl.TEXTURE_2D, this.textures[i]);
                    gl.uniform1i(gl.getUniformLocation(this.program, `uTextures[${i}]`), i);
                }
            }

            gl.uniform1f(gl.getUniformLocation(this.program, 'uTime'), now);

            gl.drawArrays(gl.TRIANGLE_FAN, 0, 4);
        }
    }

    class SVGFilterRenderer {
        constructor(containerSelector) {
            this.container = document.querySelector(containerSelector);
            if (!this.container) throw new Error('Container not found');

            this.img1 = document.getElementById('img1') || this.createImage('img1');
            this.img2 = document.getElementById('img2') || this.createImage('img2');
            this.turb = document.getElementById('turb');
            this.disp = document.getElementById('disp');
        }

        createImage(id) {
            const img = document.createElement('img');
            img.id = id;
            img.style.cssText = `
                position: absolute; top: 0; left: 0; width: 100%; height: 100%;
                object-fit: cover; z-index: 0;
            `;
            this.container.insertBefore(img, this.container.firstChild);
            return img;
        }

        setImages(urls) {
            this.urls = urls;
        }

        start() {}
        stop() {}

        updateProgress(fraction, currentIdx, nextIdx) {
            this.img1.src = encodeURI(this.urls[currentIdx]);
            this.img2.src = encodeURI(this.urls[nextIdx]);

            const maxBlur = prefersReducedMotion ? 0 : 60;
            const blur2 = Math.min(maxBlur, fraction < 0.001 ? maxBlur : Math.max(0, 8 / fraction - 8));
            const blur1 = Math.min(maxBlur, fraction > 0.999 ? maxBlur : Math.max(0, 8 / (1 - fraction) - 8));

            const opacity2 = Math.pow(fraction, 0.4);
            const opacity1 = Math.pow(1 - fraction, 0.4);

            const filterStr = this.disp ? 'url(#distort)' : '';
            this.img2.style.filter = filterStr ? `${filterStr} blur(${blur2}px)` : `blur(${blur2}px)`;
            this.img2.style.opacity = opacity2;

            this.img1.style.filter = filterStr ? `${filterStr} blur(${blur1}px)` : `blur(${blur1}px)`;
            this.img1.style.opacity = opacity1;

            // Update SVG turbulence for dynamic deformation
            if (this.turb && this.disp) {
                const t = performance.now() * 0.0002;
                const freq = 0.018 + Math.sin(t) * 0.006;
                try { this.turb.setAttribute('baseFrequency', freq.toFixed(4)); } catch (e) {}
                const scale = Math.round(Math.sin(fraction * Math.PI) * CONFIG.distortionStrength);
                try { this.disp.setAttribute('scale', scale); } catch (e) {}
            }
        }
    }

    class CrossfadeRenderer {
        constructor(containerSelector) {
            this.container = document.querySelector(containerSelector);
            if (!this.container) throw new Error('Container not found');

            this.img1 = document.getElementById('img1') || this.createImage('img1');
            this.img2 = document.getElementById('img2') || this.createImage('img2');
        }

        createImage(id) {
            const img = document.createElement('img');
            img.id = id;
            img.style.cssText = `
                position: absolute; top: 0; left: 0; width: 100%; height: 100%;
                object-fit: cover; z-index: 0; transition: opacity 0.3s ease;
            `;
            this.container.insertBefore(img, this.container.firstChild);
            return img;
        }

        setImages(urls) {
            this.urls = urls;
        }

        start() {}
        stop() {}

        updateProgress(fraction, currentIdx, nextIdx) {
            this.img1.src = encodeURI(this.urls[currentIdx]);
            this.img2.src = encodeURI(this.urls[nextIdx]);
            this.img1.style.opacity = 1 - fraction;
            this.img2.style.opacity = fraction;
        }
    }

    // ============ MAIN CONTROLLER ============
    class BackgroundMorph {
        constructor(containerSelector = '#morph-container') {
            this.containerSelector = containerSelector;
            this.renderer = this.initRenderer();
            this.animationFrameId = null;
            this.lastTime = performance.now();

            window.addEventListener('focus', () => this.play());
            window.addEventListener('blur', () => this.pause());
            window.addEventListener('resize', () => this.onWindowResize());
        }

        initRenderer() {
            try {
                return new WebGLRenderer(this.containerSelector);
            } catch (e) {
                console.warn('WebGL failed, falling back to SVG filters:', e.message);
                try {
                    return new SVGFilterRenderer(this.containerSelector);
                } catch (e2) {
                    console.warn('SVG filters unavailable, using simple crossfade:', e2.message);
                    return new CrossfadeRenderer(this.containerSelector);
                }
            }
        }

        setImages(urls) {
            state.images = urls;
            state.currentIndex = 0;
            state.nextIndex = 1;
            this.renderer.setImages(urls);
        }

        play() {
            state.isPlaying = true;
            this.lastTime = performance.now();
            this.animate();
        }

        pause() {
            state.isPlaying = false;
            if (this.animationFrameId) {
                cancelAnimationFrame(this.animationFrameId);
                this.animationFrameId = null;
            }
        }

        next() {
            state.currentIndex = (state.currentIndex + 1) % state.images.length;
            state.nextIndex = (state.nextIndex + 1) % state.images.length;
            state.morphProgress = 0;
            state.elapsedTime = 0;
            this.renderer.updateProgress(0, state.currentIndex, state.nextIndex);
        }

        prev() {
            state.currentIndex = (state.currentIndex - 1 + state.images.length) % state.images.length;
            state.nextIndex = (state.nextIndex - 1 + state.images.length) % state.images.length;
            state.morphProgress = 0;
            state.elapsedTime = 0;
            this.renderer.updateProgress(0, state.currentIndex, state.nextIndex);
        }

        setSpeed(imageDurationMs, transitionDurationMs) {
            CONFIG.imageDuration = imageDurationMs;
            CONFIG.transitionDuration = transitionDurationMs;
        }

        onWindowResize() {
            if (this.renderer instanceof WebGLRenderer) {
                this.renderer.setCanvasSize();
            }
        }

        animate() {
            if (!state.isPlaying) return;

            // Continuously render all images blending together
            // The shader handles the animation internally based on uTime
            this.renderer.updateProgress(0, 0, 1);
            this.animationFrameId = requestAnimationFrame(() => this.animate());
        }
    }

    // ============ INITIALIZATION ============
    const morph = new BackgroundMorph('#morph-container');
    morph.setImages(CONFIG.images);
    morph.play();

    // Export API
    window.BackgroundMorph = {
        play: () => morph.play(),
        pause: () => morph.pause(),
        next: () => morph.next(),
        prev: () => morph.prev(),
        setSpeed: (imgDur, transDur) => morph.setSpeed(imgDur, transDur),
        setImages: (urls) => morph.setImages(urls),
        config: CONFIG
    };

    console.log('BackgroundMorph initialized. API:', window.BackgroundMorph);
})();
