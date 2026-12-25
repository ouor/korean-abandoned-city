import * as THREE from 'three';
import { G } from './glsl.js';
export class Post { constructor(r, s, c) { this.r = r; this.s = s; this.c = c; this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { t: { value: null } }, vertexShader: 'out vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'in vec2 u; uniform sampler2D t; out vec4 o; void main(){ vec3 c=texture(t,u).rgb*1.6; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);}' })); this.q.frustumCulled = false; }
  resize(w, h) { this.r.setSize(w, h, false); this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(w, h, { count: 2, type: THREE.HalfFloatType, samples: 4 }); }
  setQuality() {} cut() {}
  render() { G.uCam.value.copy(this.c.position); this.r.setRenderTarget(this.rt); this.r.render(this.s, this.c); this.r.setRenderTarget(null); this.q.material.uniforms.t.value = this.rt.textures[0]; this.r.render(this.q, this.c); } }
