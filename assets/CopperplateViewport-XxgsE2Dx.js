import{r as y,j as G}from"./react-vendor-sHwSIiHQ.js";import{g as R,C,h as ke,U as Ve,L as Ne,S as Ie,P as $e,W as Xe,A as Ye,O as Ze,X as Ue,Y as Je,Z as Ke,z as We,_ as Qe,V as le,y as et}from"./three-vendor-BszJfYGW.js";import{h as tt,n as ot}from"./index-CjrXqDWw.js";const it={obsidian:0,wood:1,brass:2,glass:3,ceramic:4,emissive:5,silhouette:6,burgundy:7,emerald:8,indigo:9},z={hatchDensity:56,lineWidth:.95,goldBrightness:1,outlineStrength:1.05,grainOpacity:.022,bloomThreshold:.72,bloomStrength:.42,bloomRadius:.55,vignetteStrength:.32,causticsIntensity:.38},U={sky:{bgDeep:"#070B1A",bgMid:"#0A0F24",bgLight:"#1B2350",shadowTint:"#0D1433"},sea:{bgDeep:"#030F15",bgMid:"#04141C",bgLight:"#0B3D44",shadowTint:"#062029"},nihilism:{bgDeep:"#05070F",bgMid:"#05070F",bgLight:"#0B0F20",shadowTint:"#070A14"}},nt=`
varying vec3 vNormalView;
varying vec3 vViewPos;
varying vec3 vWorldPos;
varying vec3 vNormalWorld;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPosition.xyz;
  vNormalWorld = normalize(mat3(modelMatrix) * normal);

  vec4 mvPosition = viewMatrix * worldPosition;
  vViewPos = -mvPosition.xyz;
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPosition;
}
`,at=`
uniform vec3 uBgDeep;
uniform vec3 uShadowTint;
uniform vec3 uGoldBase;
uniform vec3 uGoldLight;
uniform vec3 uGoldBright;
uniform vec3 uGoldAntique;
uniform float uHatchDensity;
uniform float uLineWidth;
uniform float uGoldBrightness;
uniform float uOutlineStrength;
uniform float uGrainOpacity;
uniform float uCausticsIntensity;
uniform float uToneBias;
uniform float uEmissiveBoost;
uniform float uHighlight;
uniform float uDimFactor;
uniform vec3 uSignalTint;
uniform float uTime;
uniform float uRole;
uniform float uOpacity;

varying vec3 vNormalView;
varying vec3 vViewPos;
varying vec3 vWorldPos;
varying vec3 vNormalWorld;
varying vec2 vUv;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float hatchPattern(vec2 coord, float angleRad, float freq, float widthScale) {
  float c = cos(angleRad);
  float s = sin(angleRad);
  float proj = coord.x * c + coord.y * s;
  float phase = abs(fract(proj / max(3.5, freq) - 0.5) - 0.5) * max(3.5, freq);
  float halfW = clamp(widthScale * 0.56, 0.2, 1.85);
  return 1.0 - smoothstep(halfW - 0.3, halfW + 0.45, phase);
}

float causticWaves(vec2 p, float t) {
  float w1 = sin(p.x * 2.1 + t * 0.85 + sin(p.y * 1.7 - t * 0.6));
  float w2 = cos(p.y * 2.4 - t * 0.75 + cos(p.x * 1.5 + t * 0.5));
  float ridge = 1.0 - abs(w1 + w2) * 0.5;
  return pow(clamp(ridge, 0.0, 1.0), 3.6);
}

void main() {
  vec3 N = normalize(vNormalWorld);
  vec3 V_world = normalize(cameraPosition - vWorldPos);
  vec3 V = normalize(vViewPos);
  vec3 Nv = normalize(vNormalView);

  // Studio museum lighting (overhead key + soft opposite rim fill)
  vec3 L1 = normalize(vec3(0.42, 0.86, 0.52));
  vec3 L2 = normalize(vec3(-0.6, 0.35, -0.5));
  vec3 H1 = normalize(L1 + V_world);

  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0) * 0.25;
  float spec = pow(max(dot(N, H1), 0.0), 28.0);
  float lum = clamp(diff1 * 0.74 + diff2 + 0.14 + uToneBias, 0.0, 1.0);

  // Fine copperplate screen-space hatches
  float spacing = clamp(420.0 / max(16.0, uHatchDensity), 4.0, 20.0);
  vec2 sc = gl_FragCoord.xy;
  float hNeg45 = hatchPattern(sc, -0.785398, spacing, uLineWidth);
  float hPos45 = hatchPattern(sc, 0.785398, spacing * 1.12, uLineWidth * 0.85);
  float hWood = hatchPattern(sc, -0.14, spacing * 0.95, uLineWidth * 0.72);

  // Crisp silhouette & crease contour detection
  float ndotv = clamp(abs(dot(Nv, V)), 0.0, 1.0);
  float fresnelExp = (uRole < 1.5) ? 4.4 : 2.6;
  float fresnel = pow(1.0 - ndotv, fresnelExp);
  float normalEdge = clamp(length(fwidth(N)) * 1.9, 0.0, 1.0);
  float contour = clamp(max(fresnel * 0.92, normalEdge * 0.82) * uOutlineStrength, 0.0, 1.0);

  vec3 col = uBgDeep;
  float alpha = uOpacity;

  int role = int(uRole + 0.5);

  if (role == 6) {
    // Silhouette: sleek pitch-dark matte figure with crisp etched antique-gold contour
    col = uBgDeep * 0.52;
    float edgeGlow = pow(1.0 - ndotv, 4.6) + normalEdge * 0.35;
    col = mix(col, uGoldLight * uGoldBrightness, clamp(edgeGlow * 0.92, 0.0, 1.0));
    col += uGoldBright * uHighlight * (0.12 + 0.42 * clamp(edgeGlow, 0.0, 1.0));
  } else if (role == 3) {
    // Glass: translucent dark crystal body + luminous Fresnel rim & specular glint
    float rim = clamp(pow(1.0 - ndotv, 1.9) * 1.25 + normalEdge * 0.4, 0.0, 1.0);
    float sheen = pow(max(dot(N, H1), 0.0), 42.0);
    col = mix(uShadowTint * 1.35, uGoldLight * uGoldBrightness, rim * 0.78);
    col += uGoldBright * sheen * 0.72;
    alpha = clamp(0.14 + rim * 0.62 + sheen * 0.35 + uHighlight * 0.25, 0.0, 0.88);
  } else if (role == 5) {
    // Emissive: controlled scientific light source (default gold, or custom uSignalTint)
    float core = clamp(0.32 + lum * 0.38, 0.0, 1.0);
    float boost = clamp(0.35 + uEmissiveBoost + uHighlight * 0.5, 0.0, 1.35);
    col = mix(uGoldAntique, uGoldLight, core) * uGoldBrightness;
    col = mix(col, uGoldBright, clamp(boost * 0.55, 0.0, 1.0)) * (0.75 + boost * 0.55);
    float customTint = clamp(length(uSignalTint - vec3(1.0)) * 3.0, 0.0, 1.0);
    vec3 tinted = uSignalTint * (0.45 + 0.42 * core + boost * 0.52);
    col = mix(col, tinted, customTint);
  } else if (role == 2) {
    // Brass: sculpted burnished antique brass hardware & bevel speculars
    vec3 brassDark = mix(uBgDeep, uGoldAntique, 0.22);
    vec3 brassMid = mix(uGoldAntique * 0.55, uGoldBase * 0.62, lum);
    float hatchMask = (1.0 - smoothstep(0.28, 0.68, lum)) * hNeg45 * 0.48;
    col = mix(brassDark, brassMid, smoothstep(0.12, 0.85, lum));
    col = mix(col, uGoldAntique * 0.42, hatchMask);
    col += uGoldBright * spec * 0.72 * uGoldBrightness;
    vec3 edgeCol = mix(uGoldLight, uGoldBright, clamp(uHighlight, 0.0, 1.0)) * uGoldBrightness;
    col = mix(col, edgeCol, contour * 0.82);
  } else if (role == 1) {
    // Wood: dark smoked walnut / mahogany lab furniture with fine woodcut lines
    vec3 woodDark = mix(uBgDeep, uGoldAntique, 0.06);
    vec3 woodLit = mix(uShadowTint, uGoldAntique * 0.20, lum * 0.72);
    float hatch = hWood * (0.22 + (1.0 - lum) * 0.28);
    col = mix(woodDark, woodLit, lum);
    col = mix(col, uGoldAntique * 0.24 * uGoldBrightness, hatch * 0.55);
    col += uGoldLight * spec * 0.14;
    col = mix(col, uGoldLight * 0.78 * uGoldBrightness, contour * 0.50);
  } else if (role == 4) {
    // Ceramic / Etched Plate: kymograph drum, meter face, stele, tally board
    vec3 slateBase = mix(uShadowTint * 1.15, uGoldBase * 0.24, lum * 0.85);
    float fineHatch = max(hNeg45 * 0.42, hPos45 * (1.0 - lum) * 0.32);
    col = mix(slateBase, uGoldLight * 0.46 * uGoldBrightness, fineHatch * 0.58);
    col = mix(col, uGoldLight * uGoldBrightness, contour * 0.85);
  } else if (role >= 7) {
    // Nocturnal velvet upholstery accents (7=burgundy, 8=emerald, 9=indigo)
    vec3 tint = role == 7
      ? vec3(0.085, 0.022, 0.032)
      : role == 8
        ? vec3(0.018, 0.068, 0.048)
        : vec3(0.022, 0.038, 0.092);
    col = mix(uBgDeep, tint, 0.48 + lum * 0.42);
    float hatch = max(hNeg45, hPos45 * 0.7) * (1.0 - lum * 0.55);
    col = mix(col, uGoldAntique * 0.38 * uGoldBrightness, hatch * 0.52);
    col = mix(col, uGoldLight * 0.78 * uGoldBrightness, contour * 0.72);
  } else {
    // Obsidian (default 0): deep nocturnal chassis/walls, quiet midtones & crisp rims
    vec3 bodyBase = mix(uBgDeep, uShadowTint * 1.08, lum * 0.62);
    float midBand = smoothstep(0.14, 0.42, lum) * (1.0 - smoothstep(0.62, 0.92, lum));
    float shadowBand = 1.0 - smoothstep(0.15, 0.45, lum);
    float lineMask = max(hNeg45 * (0.45 * midBand + 0.65 * shadowBand), hPos45 * shadowBand * 0.58);
    col = mix(bodyBase, uGoldAntique * 0.22 * uGoldBrightness, lineMask * 0.46);
    col += uGoldLight * spec * 0.12;
    vec3 edgeCol = mix(uGoldBase, uGoldLight, clamp(uHighlight, 0.0, 1.0)) * uGoldBrightness;
    col = mix(col, edgeCol, contour * 0.52);
  }

  // Sea-world top-down caustic veins (subtle golden-teal shimmer on stone/metal surfaces)
  if (uCausticsIntensity > 0.001 && role != 6 && role != 5) {
    float topMask = smoothstep(-0.15, 0.85, N.y);
    float cVal = causticWaves(vWorldPos.xz * 0.78 + vec2(vWorldPos.y * 0.18), uTime);
    col += mix(uGoldBase, vec3(0.28, 0.56, 0.55), 0.35) * cVal * uCausticsIntensity * topMask * 0.28;
  }

  // Controlled gold focus highlight when hovered/active
  if (role != 5 && role != 6) {
    float boost = clamp(uEmissiveBoost * 0.55 + uHighlight * 0.42, 0.0, 1.1);
    if (boost > 0.001) {
      col += uGoldBright * boost * (0.09 + 0.45 * contour);
    }
  }

  // Subtle film grain matching art-pack tokens.css
  float noise = (hash12(gl_FragCoord.xy + fract(uTime * 13.7)) - 0.5) * 2.0;
  col += noise * uGrainOpacity * 0.20;

  // Stage spotlight / background dimming control
  col *= clamp(uDimFactor, 0.18, 1.45);

  gl_FragColor = vec4(max(col, vec3(0.0)), alpha);
}
`;function mt(e){const t=U[e.world],r=e.role??"obsidian",n=r==="glass",m=r==="silhouette",i={...z,causticsIntensity:e.world==="sea"?z.causticsIntensity:0,...e.params??{}},l=new R({vertexShader:nt,fragmentShader:at,side:e.side??(n||m?ke:Ve),transparent:n||e.opacity!==void 0&&e.opacity<1,depthWrite:!n,uniforms:{uBgDeep:{value:new C(t.bgDeep)},uShadowTint:{value:new C(t.shadowTint)},uGoldBase:{value:new C("#D9A441")},uGoldLight:{value:new C("#E8C47A")},uGoldBright:{value:new C("#F2DCA8")},uGoldAntique:{value:new C("#9A7432")},uHatchDensity:{value:i.hatchDensity},uLineWidth:{value:i.lineWidth},uGoldBrightness:{value:i.goldBrightness},uOutlineStrength:{value:i.outlineStrength},uGrainOpacity:{value:i.grainOpacity},uCausticsIntensity:{value:e.world==="sea"?i.causticsIntensity:0},uToneBias:{value:e.toneBias??0},uEmissiveBoost:{value:e.emissiveBoost??(r==="emissive"?.35:0)},uHighlight:{value:0},uDimFactor:{value:1},uSignalTint:{value:new C("#FFFFFF")},uTime:{value:0},uRole:{value:it[r]},uOpacity:{value:e.opacity??1}}});return l.userData.isCopperplateShader=!0,l.userData.copperplateWorld=e.world,l.userData.copperplateRole=r,l}function ht(e){return new Ne({color:new C((e==null?void 0:e.color)??"#E8C47A"),transparent:((e==null?void 0:e.opacity)??1)<1,opacity:(e==null?void 0:e.opacity)??.65})}function ft(e,t){const r=t?1:0;e.traverse(n=>{const m=n.material;if(!m)return;const i=Array.isArray(m)?m:[m];for(const l of i)l instanceof R&&l.userData.isCopperplateShader&&l.uniforms.uHighlight&&(l.uniforms.uHighlight.value=r)})}function pt(e,t){e.traverse(r=>{const n=r.material;if(!n)return;const m=Array.isArray(n)?n:[n];for(const i of m)i instanceof R&&i.userData.isCopperplateShader&&i.uniforms.uEmissiveBoost&&(i.uniforms.uEmissiveBoost.value=t)})}function gt(e,t){const r=Math.max(.18,Math.min(1.45,t));e.traverse(n=>{const m=n.material;if(!m)return;const i=Array.isArray(m)?m:[m];for(const l of i)l instanceof R&&l.userData.isCopperplateShader&&l.uniforms.uDimFactor?l.uniforms.uDimFactor.value=r:l instanceof Ne&&(l.userData.baseOpacity===void 0&&(l.userData.baseOpacity=l.opacity),l.transparent=!0,l.opacity=Math.max(.05,l.userData.baseOpacity*Math.min(1.15,r)))})}function vt(e,t){e.traverse(r=>{const n=r.material;if(!n)return;const m=Array.isArray(n)?n:[n];for(const i of m)i instanceof R&&i.userData.isCopperplateShader&&i.uniforms.uSignalTint&&i.uniforms.uSignalTint.value.set(t)})}function Z(e,t,r,n){e.traverse(m=>{const i=m.material;if(!i)return;const l=Array.isArray(i)?i:[i];for(const A of l){if(!(A instanceof R)||!A.userData.isCopperplateShader)continue;const u=A.uniforms;if(n){const W=U[n];A.userData.copperplateWorld=n,u.uBgDeep&&u.uBgDeep.value.set(W.bgDeep),u.uShadowTint&&u.uShadowTint.value.set(W.shadowTint)}const q=A.userData.copperplateWorld??"sky";t.hatchDensity!==void 0&&u.uHatchDensity&&(u.uHatchDensity.value=t.hatchDensity),t.lineWidth!==void 0&&u.uLineWidth&&(u.uLineWidth.value=t.lineWidth),t.goldBrightness!==void 0&&u.uGoldBrightness&&(u.uGoldBrightness.value=t.goldBrightness),t.outlineStrength!==void 0&&u.uOutlineStrength&&(u.uOutlineStrength.value=t.outlineStrength),t.grainOpacity!==void 0&&u.uGrainOpacity&&(u.uGrainOpacity.value=t.grainOpacity),t.causticsIntensity!==void 0&&u.uCausticsIntensity&&(u.uCausticsIntensity.value=q==="sea"?t.causticsIntensity:0),r!==void 0&&u.uTime&&(u.uTime.value=r)}})}const rt={gold:{border:"border-[#D9A441]/80",label:"text-[#F2DCA8]",sub:"text-[#E8C47A]",stem:"bg-[#D9A441]/75",dot:"bg-[#F5C76A] shadow-[0_0_8px_rgba(245,199,106,0.8)]"},cyan:{border:"border-[#9DE2DC]/80",label:"text-[#9DE2DC]",sub:"text-[#C6EFEC]",stem:"bg-[#9DE2DC]/75",dot:"bg-[#9DE2DC] shadow-[0_0_8px_rgba(157,226,220,0.8)]"},crimson:{border:"border-[#E0635A]/85",label:"text-[#F6B5B0]",sub:"text-[#E0635A]",stem:"bg-[#E0635A]/80",dot:"bg-[#E0635A] shadow-[0_0_10px_rgba(224,99,90,0.85)]"},muted:{border:"border-[#64748B]/70",label:"text-[#CBD5E1]",sub:"text-[#94A3B8]",stem:"bg-[#64748B]/65",dot:"bg-[#94A3B8]"}};function st(e){var r;let t=e;for(;t;){if(typeof((r=t.userData)==null?void 0:r.partId)=="string"&&t.userData.partId.length>0)return t.userData.partId;t=t.parent}return null}function xt({world:e,params:t,cameraPosition:r=[4.6,3.1,5.4],cameraTarget:n=[0,.3,0],cameraResetNonce:m=0,annotations:i,renderTrigger:l,ariaLabel:A,className:u="",testId:q="copperplate-viewport",setupScene:W,onFpsSample:ce,onWebGLUnavailable:ue}){const de=y.useRef(null),J=y.useRef(null),K=y.useRef(null),Q=y.useRef(null),N=y.useRef(null),F=y.useRef(null),ee=y.useRef(new Map),me=y.useRef(i??[]),te=y.useRef(!1),j=y.useRef({...z,...t??{}}),oe=y.useRef(e),k=y.useRef(ce),P=y.useRef(ue);me.current=i??[],k.current=ce,P.current=ue;const he=tt(),ie=he.supported||he.reason==="reduced_motion"&&ot();y.useEffect(()=>{var Me,Te,Re;if(!ie){(Me=P.current)==null||Me.call(P);return}const s=de.current;if(!s)return;const D=U[e],f=new Ie;f.background=new C(D.bgMid),J.current=f;let p=Math.max(300,s.clientWidth||800),w=Math.max(240,s.clientHeight||560);const B=new $e(42,p/w,.1,120);B.position.set(r[0],r[1],r[2]);let c;try{c=new Xe({antialias:!0,powerPreference:"high-performance",alpha:!1})}catch{(Te=P.current)==null||Te.call(P);return}c.setPixelRatio(Math.min(window.devicePixelRatio||1,2)),c.setSize(p,w),c.toneMapping=Ye,c.toneMappingExposure=1.05,c.domElement.className="block h-full w-full outline-none",c.domElement.setAttribute("aria-label",A),c.domElement.setAttribute("data-testid",`${q}-canvas`),s.innerHTML="",s.appendChild(c.domElement);const h=new Ze(B,c.domElement);h.enableDamping=!0,h.dampingFactor=.06,h.minDistance=1.8,h.maxDistance=16,h.maxPolarAngle=Math.PI*.88,h.target.set(n[0],n[1],n[2]),h.update();const v=new Ue(c);v.setPixelRatio(Math.min(window.devicePixelRatio||1,2)),v.setSize(p,w),Q.current=v;const M=new le,L=()=>{const o=me.current;if(!o||o.length===0)return;const a=p<420?Math.min(p*.44,108):132,d=p<420?156:148,g=w-58;for(const x of o){const b=ee.current.get(x.id);if(!b)continue;if(x.visible===!1){b.style.opacity="0";continue}if(M.set(x.worldPos[0],x.worldPos[1],x.worldPos[2]),M.project(B),M.z>1||M.z<-1){b.style.opacity="0";continue}const Y=(M.x*.5+.5)*p,se=(-M.y*.5+.5)*w,qe=Math.min(p-a,Math.max(a,Y)),je=Math.min(g,Math.max(d,se));b.style.transform=`translate3d(${qe.toFixed(1)}px, ${je.toFixed(1)}px, 0) translate(-50%, -100%)`,b.style.opacity="1"}};F.current=L;const H=!!((Re=window.matchMedia)!=null&&Re.call(window,"(prefers-reduced-motion: reduce)").matches);let S=null;const we=()=>{S=null};h.addEventListener("start",we);const be=(o,a)=>{if(H){B.position.set(o[0],o[1],o[2]),h.target.set(a[0],a[1],a[2]),h.update(),v.render(),L();return}S={pos:new le(o[0],o[1],o[2]),target:new le(a[0],a[1],a[2])}};N.current=be;const He=new Je(f,B),V=j.current,ne=new Ke(new We(p,w),V.bloomStrength,V.bloomRadius,V.bloomThreshold);K.current=ne;const Oe=new Qe;v.addPass(He),v.addPass(ne),v.addPass(Oe);const E=W({scene:f,camera:B,controls:h,flyTo:be,requestRender:()=>{X||(Z(f,j.current,void 0,oe.current),v.render(),L())}});Z(f,V,0,e);const Be=new et,ae=new We;let O=null,Ee=null;const _e=(o,a)=>{const d=c.domElement.getBoundingClientRect();ae.x=(o-d.left)/d.width*2-1,ae.y=-((a-d.top)/d.height)*2+1},De=(o,a)=>{_e(o,a),Be.setFromCamera(ae,B);const d=Be.intersectObjects(f.children,!0);for(const g of d){const x=st(g.object);if(x)return x}return null},Ge=o=>{var d;const a=De(o.clientX,o.clientY);c.domElement.style.cursor=a?"pointer":"grab",a!==Ee&&(Ee=a,(d=E.onHoverPart)==null||d.call(E,a),v.render())},Pe=o=>{O={x:o.clientX,y:o.clientY}},Se=o=>{var g;if(!O)return;const a=Math.hypot(o.clientX-O.x,o.clientY-O.y);if(O=null,a>=6)return;const d=De(o.clientX,o.clientY);d&&((g=E.onClickPart)==null||g.call(E,d),v.render())},Ce=o=>{var a;o.preventDefault(),(a=P.current)==null||a.call(P)};c.domElement.addEventListener("pointermove",Ge),c.domElement.addEventListener("pointerdown",Pe),c.domElement.addEventListener("pointerup",Se),c.domElement.addEventListener("webglcontextlost",Ce);const Ae=new ResizeObserver(()=>{p=Math.max(300,s.clientWidth),w=Math.max(240,s.clientHeight),B.aspect=p/w,B.updateProjectionMatrix(),c.setSize(p,w),v.setSize(p,w),ne.resolution.set(p,w),v.render(),L()});Ae.observe(s);let _=0,T=performance.now();const ze=T;let I=0,$=T,X=!1;const re=o=>{var g,x;if(X)return;const a=Math.min(.1,(o-T)/1e3),d=(o-ze)/1e3;if(T=o,!H){if(S){const b=1-Math.exp(-5.5*a);B.position.lerp(S.pos,b),h.target.lerp(S.target,b),B.position.distanceTo(S.pos)<.025&&h.target.distanceTo(S.target)<.02&&(B.position.copy(S.pos),h.target.copy(S.target),S=null)}(g=E.update)==null||g.call(E,a,d)}if(Z(f,j.current,d,oe.current),h.update(),v.render(),L(),I+=1,o-$>=500){const b=Math.round(I*1e3/(o-$));(x=k.current)==null||x.call(k,b),I=0,$=o}!H&&!document.hidden&&(_=requestAnimationFrame(re))};H?(h.addEventListener("change",()=>{v.render(),L()}),v.render(),L()):_=requestAnimationFrame(re);const Le=()=>{!H&&!document.hidden&&!X&&(cancelAnimationFrame(_),T=performance.now(),$=T,I=0,_=requestAnimationFrame(re))};return document.addEventListener("visibilitychange",Le),()=>{var o;X=!0,cancelAnimationFrame(_),document.removeEventListener("visibilitychange",Le),Ae.disconnect(),c.domElement.removeEventListener("pointermove",Ge),c.domElement.removeEventListener("pointerdown",Pe),c.domElement.removeEventListener("pointerup",Se),c.domElement.removeEventListener("webglcontextlost",Ce),h.removeEventListener("start",we),(o=E.dispose)==null||o.call(E),h.dispose(),f.traverse(a=>{var x,b,Y;const d=a;(b=(x=d.geometry)==null?void 0:x.dispose)==null||b.call(x);const g=d.material;Array.isArray(g)?g.forEach(se=>se.dispose()):(Y=g==null?void 0:g.dispose)==null||Y.call(g)}),v.dispose(),c.dispose(),c.forceContextLoss(),c.domElement.remove(),J.current=null,K.current=null,Q.current=null,N.current=null,F.current=null,te.current=!1}},[ie,W]);const fe=r[0],pe=r[1],ge=r[2],ve=n[0],xe=n[1],ye=n[2];if(y.useEffect(()=>{var s;if(!te.current){te.current=!0;return}(s=N.current)==null||s.call(N,[fe,pe,ge],[ve,xe,ye])},[fe,pe,ge,ve,xe,ye,m]),y.useEffect(()=>{var p,w;const s={...z,...t??{}};j.current=s,oe.current=e;const D=J.current;D&&(D.background=new C(U[e].bgMid),Z(D,s,void 0,e));const f=K.current;f&&(f.threshold=s.bloomThreshold,f.strength=s.bloomStrength,f.radius=s.bloomRadius),(p=Q.current)==null||p.render(),(w=F.current)==null||w.call(F)},[e,t,l,i]),!ie)return null;const Fe=(t==null?void 0:t.vignetteStrength)??z.vignetteStrength;return G.jsxs("div",{"data-testid":q,className:`relative h-full w-full overflow-hidden rounded-[var(--radius-card)] ${u}`,children:[G.jsx("div",{ref:de,className:"h-full w-full"}),i&&i.length>0&&G.jsx("div",{className:"pointer-events-none absolute inset-0 z-10 overflow-hidden","aria-hidden":"true",children:i.map(s=>{const D=rt[s.tone??"gold"];return G.jsxs("div",{"data-testid":`spatial-pin-${s.id}`,ref:f=>{f?ee.current.set(s.id,f):ee.current.delete(s.id)},style:{opacity:0,transition:"opacity 180ms ease",willChange:"transform, opacity"},className:"pointer-events-none absolute left-0 top-0 flex flex-col items-center",children:[G.jsxs("div",{className:`max-w-[180px] rounded-[var(--radius-tag)] border bg-[#070B1A]/90 px-2.5 py-1 text-center shadow-lg sm:max-w-[235px] ${D.border}`,children:[G.jsx("div",{className:`text-[14px] font-medium leading-tight ${D.label}`,children:s.label}),s.sublabel&&G.jsx("div",{className:`mt-0.5 text-[14px] leading-tight opacity-90 ${D.sub}`,children:s.sublabel})]}),G.jsx("div",{className:`h-3.5 w-px ${D.stem}`}),G.jsx("div",{className:`h-[7px] w-[7px] rounded-full ring-2 ring-[#070B1A]/85 ${D.dot}`})]},s.id)})}),G.jsx("div",{"aria-hidden":"true",className:"pointer-events-none absolute inset-0",style:{background:`radial-gradient(circle at 50% 48%, transparent 52%, rgba(3, 6, 16, ${Fe}) 100%)`}}),G.jsx("div",{className:"wallpaper-grain-overlay","aria-hidden":"true"})]})}export{z as C,ht as a,xt as b,mt as c,vt as d,gt as e,pt as f,ft as s};
