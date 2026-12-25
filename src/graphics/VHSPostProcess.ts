import * as THREE from 'three';

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D tDiffuse;
  uniform float uTime;
  uniform float uIntensity;
  uniform float uGlitch;
  uniform float uStatic;
  uniform float uRedPulse;
  uniform float uCctvMode;
  uniform float uExposure;
  uniform vec2 uResolution;

  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec3 rrtAndOdtFit(vec3 v) {
    vec3 a = v * (v + 0.0245786) - 0.000090537;
    vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
    return a / b;
  }

  vec3 acesFilmic(vec3 color, float exposure) {
    const mat3 ACESInputMat = mat3(
      vec3(0.59719, 0.07600, 0.02840),
      vec3(0.35458, 0.90834, 0.13383),
      vec3(0.04823, 0.01566, 0.83777)
    );
    const mat3 ACESOutputMat = mat3(
      vec3( 1.60475, -0.10208, -0.00327),
      vec3(-0.53108,  1.10813, -0.07276),
      vec3(-0.07367, -0.00605,  1.07602)
    );
    color *= exposure / 0.6;
    color = ACESInputMat * color;
    color = rrtAndOdtFit(color);
    color = ACESOutputMat * color;
    return clamp(color, 0.0, 1.0);
  }

  vec3 linearToSrgb(vec3 c) {
    return mix(
      pow(max(c, vec3(0.0)), vec3(0.41666)) * 1.055 - vec3(0.055),
      c * 12.92,
      vec3(lessThanEqual(c, vec3(0.0031308)))
    );
  }

  void main() {
    vec2 uv = vUv;
    float fx = clamp(uIntensity, 0.0, 1.0);

    vec2 centered = uv - 0.5;
    float r2 = dot(centered, centered);
    uv = 0.5 + centered * (1.0 + r2 * 0.06 * fx);

    float lineBand = floor(uv.y * 210.0);
    float bandNoise = hash12(vec2(lineBand, floor(uTime * 22.0)));
    float trackingWave = sin(uv.y * 44.0 - uTime * 6.5) * 0.00055 * fx;
    float glitchShift = 0.0;
    if (uGlitch > 0.01) {
      glitchShift = (bandNoise - 0.5) * 0.055 * uGlitch;
      if (bandNoise > 0.84) glitchShift *= 2.3;
    } else if (bandNoise > 0.997 && fx > 0.2) {
      glitchShift = (bandNoise - 0.997) * 2.0 * fx;
    }

    vec2 sampleUv = clamp(vec2(uv.x + trackingWave + glitchShift, uv.y), 0.001, 0.999);

    // Subtle crisp chromatic aberration
    float ca = (0.0012 + r2 * 0.0042) * fx + uGlitch * 0.008;
    float r = texture2D(tDiffuse, clamp(sampleUv + vec2(ca, 0.0), 0.001, 0.999)).r;
    float g = texture2D(tDiffuse, sampleUv).g;
    float b = texture2D(tDiffuse, clamp(sampleUv - vec2(ca, 0.0), 0.001, 0.999)).b;
    // Match exact ACESFilmic tone mapping + sRGB output color space of direct native render!
    vec3 col = linearToSrgb(acesFilmic(vec3(r, g, b), uExposure));

    // Subtle CRT scanlines & film grain (scales cleanly with VHS slider!)
    float scan = sin(uv.y * uResolution.y * 1.1) * 0.5 + 0.5;
    col *= 1.0 - (0.11 * fx * scan);

    float grain = hash12(uv * uResolution * 0.5 + vec2(fract(uTime * 17.3) * 100.0, fract(uTime * 9.7) * 100.0)) - 0.5;
    col += grain * (0.065 * fx + 0.14 * uGlitch);

    if (uCctvMode > 0.5) {
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      float boosted = min(1.0, pow(max(0.0, luma), 0.72) * 1.32 + 0.06);
      col = vec3(col.r * 0.2 + boosted * 0.46, col.g * 0.25 + boosted * 0.82, col.b * 0.22 + boosted * 0.58);
      float cScan = sin(uv.y * 320.0) * 0.5 + 0.5;
      col *= 1.0 - 0.16 * cScan;
    }

    if (uStatic > 0.001) {
      float snow = hash12(floor(uv * vec2(320.0, 200.0)) + vec2(floor(uTime * 60.0), floor(uTime * 37.0)));
      col = mix(col, vec3(snow * 0.85, snow * 0.88, snow * 0.95), clamp(uStatic, 0.0, 0.95));
    }

    float vig = smoothstep(0.96, 0.28, length(centered * vec2(1.16, 1.02)));
    col *= mix(1.0, 0.58 + 0.42 * vig, fx * 0.65 + (uCctvMode > 0.5 ? 0.35 : 0.0));

    if (uRedPulse > 0.001) {
      float edge = smoothstep(0.3, 0.78, length(centered));
      col += vec3(0.45, 0.03, 0.02) * edge * uRedPulse;
    }

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

export class VHSPostProcess {
  private target: THREE.WebGLRenderTarget;
  private orthoCamera: THREE.OrthographicCamera;
  private quadScene: THREE.Scene;
  private material: THREE.ShaderMaterial;
  public lastSceneCalls = 0;
  public lastSceneTriangles = 0;

  constructor(width: number, height: number) {
    this.target = new THREE.WebGLRenderTarget(Math.max(1, width), Math.max(1, height), {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat
    });
    this.orthoCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadScene = new THREE.Scene();

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: this.target.texture },
        uTime: { value: 0 },
        uIntensity: { value: 0.25 },
        uGlitch: { value: 0 },
        uStatic: { value: 0 },
        uRedPulse: { value: 0 },
        uCctvMode: { value: 0 },
        uExposure: { value: 1.08 },
        uResolution: { value: new THREE.Vector2(width, height) }
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      depthWrite: false,
      depthTest: false
    });
    this.quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material));
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    this.target.setSize(w, h);
    this.material.uniforms.uResolution.value.set(w, h);
  }

  setIntensity(v: number): void {
    this.material.uniforms.uIntensity.value = THREE.MathUtils.clamp(v, 0, 1);
  }
  setGlitch(v: number): void {
    this.material.uniforms.uGlitch.value = THREE.MathUtils.clamp(v, 0, 1);
  }
  setStatic(v: number): void {
    this.material.uniforms.uStatic.value = THREE.MathUtils.clamp(v, 0, 1);
  }
  setRedPulse(v: number): void {
    this.material.uniforms.uRedPulse.value = THREE.MathUtils.clamp(v, 0, 1);
  }
  setCctvMode(on: boolean): void {
    this.material.uniforms.uCctvMode.value = on ? 1.0 : 0.0;
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, elapsed: number): void {
    const u = this.material.uniforms;
    u.uExposure.value = renderer.toneMappingExposure;
    // Direct native single-pass render when VHS slider is 0% and no CCTV/horror FX are active;
    // otherwise runs accurate HDR-tonemapped VHS/CCTV post-processing!
    const needsFxPass =
      u.uIntensity.value > 0.01 ||
      u.uCctvMode.value > 0.5 ||
      u.uGlitch.value > 0.02 ||
      u.uStatic.value > 0.02 ||
      u.uRedPulse.value > 0.02;
    if (!needsFxPass) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      this.lastSceneCalls = renderer.info.render.calls;
      this.lastSceneTriangles = renderer.info.render.triangles;
      return;
    }
    u.uTime.value = elapsed;
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, camera);
    this.lastSceneCalls = renderer.info.render.calls;
    this.lastSceneTriangles = renderer.info.render.triangles;
    renderer.setRenderTarget(null);
    renderer.render(this.quadScene, this.orthoCamera);
  }

  /**
   * Pre-compiles the linear RenderTarget shader variants + VHS/CCTV quad shader ONCE during load
   * so opening CCTV or triggering a horror glitch mid-game NEVER causes a D3D11 compilation freeze!
   */
  warmup(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    const prevTarget = renderer.getRenderTarget();
    const prevCctv = this.material.uniforms.uCctvMode.value;
    this.material.uniforms.uCctvMode.value = 1.0;
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.quadScene, this.orthoCamera);
    this.material.uniforms.uCctvMode.value = prevCctv;
    renderer.setRenderTarget(prevTarget);
  }

  dispose(): void {
    this.target.dispose();
    this.material.dispose();
  }
}
