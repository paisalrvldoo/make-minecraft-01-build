// glow.js: a compact bloom pass built from three full-screen quads — the scene is rendered to a
// target, its bright parts are isolated, blurred both ways at half resolution, and added back.
import * as THREE from '../vendor/three.module.min.js';

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const BRIGHT = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tScene;
  uniform float uThreshold;
  void main() {
    vec3 c = texture2D(tScene, vUv).rgb;
    float l = max(c.r, max(c.g, c.b));
    float k = smoothstep(uThreshold, uThreshold + 0.55, l);
    gl_FragColor = vec4(c * k, 1.0);
  }
`;

const BLUR = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tInput;
  uniform vec2 uDir;
  void main() {
    vec3 sum = texture2D(tInput, vUv).rgb * 0.227027;
    sum += texture2D(tInput, vUv + uDir * 1.3846).rgb * 0.316216;
    sum += texture2D(tInput, vUv - uDir * 1.3846).rgb * 0.316216;
    sum += texture2D(tInput, vUv + uDir * 3.2308).rgb * 0.070270;
    sum += texture2D(tInput, vUv - uDir * 3.2308).rgb * 0.070270;
    gl_FragColor = vec4(sum, 1.0);
  }
`;

const COMPOSITE = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tScene;
  uniform sampler2D tBloom;
  uniform float uStrength;
  void main() {
    vec3 base = texture2D(tScene, vUv).rgb;
    vec3 bloom = texture2D(tBloom, vUv).rgb;
    vec3 col = base + bloom * uStrength;
    // Keep the dusk palette intact: no shadow lift, a touch of contrast in the toe. The bloom is
    // only a hint, so block faces and the HUD stay crisp instead of hazing over.
    col = pow(max(col, 0.0), vec3(1.05));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

export class GlowComposer {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.enabled = true;
    const opts = { type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false };
    this.sceneTarget = new THREE.WebGLRenderTarget(2, 2, opts);
    this.brightTarget = new THREE.WebGLRenderTarget(2, 2, { ...opts, depthBuffer: false });
    this.blurTarget = new THREE.WebGLRenderTarget(2, 2, { ...opts, depthBuffer: false });

    this.quadScene = new THREE.Scene();
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);

    this.bright = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: BRIGHT,
      uniforms: { tScene: { value: this.sceneTarget.texture }, uThreshold: { value: 1.42 } },
      depthTest: false, depthWrite: false,
    });
    this.blur = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: BLUR,
      uniforms: { tInput: { value: this.brightTarget.texture }, uDir: { value: new THREE.Vector2() } },
      depthTest: false, depthWrite: false,
    });
    this.composite = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: COMPOSITE,
      uniforms: {
        tScene: { value: this.sceneTarget.texture },
        tBloom: { value: this.brightTarget.texture },
        uStrength: { value: 0.075 },
      },
      depthTest: false, depthWrite: false,
    });
    this.setSize();
  }

  setSize() {
    const size = this.renderer.getSize(new THREE.Vector2());
    const dpr = this.renderer.getPixelRatio();
    const w = Math.max(2, Math.floor(size.x * dpr));
    const h = Math.max(2, Math.floor(size.y * dpr));
    this.sceneTarget.setSize(w, h);
    this.brightTarget.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1));
    this.blurTarget.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1));
  }

  draw(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCamera);
  }

  render() {
    const r = this.renderer;
    if (!this.enabled) { r.setRenderTarget(null); r.render(this.scene, this.camera); return; }
    r.setRenderTarget(this.sceneTarget);
    r.render(this.scene, this.camera);

    this.draw(this.bright, this.brightTarget);

    const bw = this.brightTarget.width, bh = this.brightTarget.height;
    this.blur.uniforms.tInput.value = this.brightTarget.texture;
    this.blur.uniforms.uDir.value.set(1.0 / bw, 0);
    this.draw(this.blur, this.blurTarget);

    this.blur.uniforms.tInput.value = this.blurTarget.texture;
    this.blur.uniforms.uDir.value.set(0, 1.0 / bh);
    this.draw(this.blur, this.brightTarget);

    this.composite.uniforms.tBloom.value = this.brightTarget.texture;
    r.setRenderTarget(null);
    this.quad.material = this.composite;
    r.render(this.quadScene, this.quadCamera);
  }
}
