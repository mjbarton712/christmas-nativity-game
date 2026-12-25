import * as THREE from 'three';
import { BloomEffect, EffectComposer, EffectPass, HueSaturationEffect, RenderPass, TiltShiftEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect, BrightnessContrastEffect } from 'postprocessing';
import { U } from '../world/materials';

/** Renderer, post effects and a resolution that adapts to the device. */
export class Engine {
  renderer: THREE.WebGLRenderer;
  camera = new THREE.PerspectiveCamera(38, 1, 0.1, 900);
  low = matchMedia('(pointer: coarse)').matches;
  private composer: EffectComposer;
  private pass: RenderPass;
  private bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.92, luminanceSmoothing: 0.25, intensity: 0.95, radius: 0.72 });
  private tilt = new TiltShiftEffect({ focusArea: 0.78, feather: 0.34, offset: -0.06, kernelSize: 1 });
  private ratio = Math.min(devicePixelRatio, 2);
  private slow = 0; private fast = 0; private frames = 0;
  tier = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: false });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
    if (this.low) this.ratio = Math.min(this.ratio, 1.5);
    this.composer = new EffectComposer(this.renderer, { frameBufferType: THREE.HalfFloatType, multisampling: this.low ? 2 : 4 });
    this.pass = new RenderPass(new THREE.Scene(), this.camera);
    this.composer.addPass(this.pass);
    this.composer.addPass(new EffectPass(this.camera, this.tilt));
    this.composer.addPass(new EffectPass(this.camera, this.bloom, new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), new HueSaturationEffect({ saturation: 0.08 }), new BrightnessContrastEffect({ brightness: 0.015, contrast: 0.06 }), new VignetteEffect({ offset: 0.28, darkness: 0.62 })));
    addEventListener('resize', () => this.resize());
    this.resize();
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setPixelRatio(this.ratio * this.tier);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  focus(offset: number, area: number) { this.tilt.offset = offset; this.tilt.focusArea = area; }
  setBloom(v: number) { this.bloom.intensity = v; }

  render(scene: THREE.Scene, dt: number) {
    this.pass.mainScene = scene;
    this.renderer.toneMappingExposure = 1;
    this.composer.render(dt);
  }
  /** Drops resolution when frames are slow and restores it when there is room. */
  adapt(dt: number) {
    if (++this.frames < 60 || dt > 0.2) return;
    if (dt > 0.024) { this.slow++; this.fast = 0; } else { this.slow = Math.max(0, this.slow - 0.5); this.fast++; }
    if (this.slow > 45 && this.tier > 0.45) { this.tier -= 0.15; this.slow = 0; this.resize(); }
    else if (this.fast > 900 && this.tier < 1) { this.tier = Math.min(1, this.tier + 0.1); this.fast = 0; this.resize(); }
  }
  tick(dt: number) { U.time.value += dt; }

  /** One clean frame as an image, for the keepsake card. */
  capture(scene: THREE.Scene): HTMLCanvasElement {
    this.composer.render(0);
    void scene;
    const c = document.createElement('canvas'), s = this.renderer.domElement;
    c.width = s.width; c.height = s.height;
    c.getContext('2d')!.drawImage(s, 0, 0);
    return c;
  }
}
