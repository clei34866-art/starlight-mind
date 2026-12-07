import{r as h,j as L}from"./react-vendor-sHwSIiHQ.js";import{W as D,S as N,P as U,f as V,g as _,h as q,M as j,T as H,i as J,B as K,b as f,d as O,e as Q}from"./three-vendor-BszJfYGW.js";const X=`
attribute float aSeed;
attribute float aSize;
uniform float uProgress;
uniform float uTime;
varying float vMorph;
varying float vTwinkle;
varying float vAboveWater;

void main() {
  vec3 p = position;
  // Subtle buoyant upward drift as camera dives or water flows
  p.y += sin(uTime * 1.4 + aSeed * 6.2831) * 0.45 + uProgress * 4.2 * (0.4 + aSeed);
  p.x += cos(uTime * 0.8 + aSeed * 12.56) * 0.25 * uProgress;

  vAboveWater = smoothstep(-1.5, 2.2, p.y);
  vMorph = clamp(uProgress * 1.15 - vAboveWater * 0.25, 0.0, 1.0);
  vTwinkle = 0.65 + 0.35 * sin(uTime * 3.2 + aSeed * 19.0);

  vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = aSize * (280.0 / max(2.0, -mvPos.z));
  gl_Position = projectionMatrix * mvPos;
}
`,Y=`
varying float vMorph;
varying float vTwinkle;
varying float vAboveWater;

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float r = length(uv);
  if (r > 1.0) discard;

  // 4-point star distance in Sky vs hollow bubble ring in Sea
  float starShape = pow(max(0.0, 1.0 - abs(uv.x) * 4.5) * max(0.0, 1.0 - abs(uv.y) * 1.1), 1.4)
                  + pow(max(0.0, 1.0 - abs(uv.y) * 4.5) * max(0.0, 1.0 - abs(uv.x) * 1.1), 1.4)
                  + exp(-r * r * 14.0) * 0.9;
  starShape = clamp(starShape, 0.0, 1.0);

  float bubbleRim = exp(-pow((r - 0.62) * 5.2, 2.0));
  float highlight = exp(-pow(length(uv - vec2(-0.28, -0.3)) * 5.5, 2.0));
  float bubbleShape = clamp(bubbleRim * 0.85 + highlight * 0.95 + (1.0 - r) * 0.12, 0.0, 1.0);

  float mask = mix(starShape, bubbleShape, vMorph);
  vec3 skyCol = vec3(0.95, 0.84, 0.56);
  vec3 seaCol = vec3(0.68, 0.94, 0.92);
  vec3 col = mix(skyCol, seaCol, vMorph);

  float alpha = mask * vTwinkle * (1.0 - smoothstep(0.88, 1.0, r));
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;function ee({progressRef:w,direction:g,onWebGLUnavailable:x}){const b=h.useRef(null),r=h.useRef(x);return r.current=x,h.useEffect(()=>{var R;const s=b.current;if(!s)return;let e;try{e=new D({antialias:!0,alpha:!0,powerPreference:"high-performance"});const t=e.getContext();if(!t||t.isContextLost())throw e.dispose(),new Error("WebGL context lost")}catch{(R=r.current)==null||R.call(r);return}const M=Math.max(300,s.clientWidth||window.innerWidth),S=Math.max(240,s.clientHeight||window.innerHeight);e.setPixelRatio(Math.min(window.devicePixelRatio||1,2)),e.setSize(M,S),e.setClearColor(0,0),e.domElement.className="block h-full w-full pointer-events-none",e.domElement.setAttribute("data-testid","dive-transition-3d-canvas"),s.appendChild(e.domElement);const l=new N,v=new U(54,M/S,.1,120),P=new V(28,72),c=new _({transparent:!0,depthWrite:!1,side:q,uniforms:{uTime:{value:0},uProgress:{value:0}},vertexShader:`
        varying vec2 vUv;
        uniform float uTime;
        void main() {
          vUv = uv;
          vec3 pos = position;
          float d = length(pos.xy);
          pos.z += sin(d * 0.7 - uTime * 2.5) * 0.18;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,fragmentShader:`
        varying vec2 vUv;
        uniform float uTime;
        void main() {
          vec2 c = vUv * 2.0 - 1.0;
          float d = length(c);
          float ripple = 0.5 + 0.5 * sin(d * 24.0 - uTime * 3.0);
          float edge = 1.0 - smoothstep(0.65, 1.0, d);
          vec3 col = mix(vec3(0.08, 0.34, 0.38), vec3(0.85, 0.65, 0.25), ripple * 0.35 + (1.0 - d) * 0.2);
          gl_FragColor = vec4(col, edge * 0.42);
        }
      `}),y=new j(P,c);y.rotation.x=-Math.PI/2,l.add(y);const T=new H(11.5,.045,8,96),A=new J({color:15254650,transparent:!0,opacity:.65}),C=new j(T,A);C.rotation.x=Math.PI/2,l.add(C);const m=180,u=new Float32Array(m*3),E=new Float32Array(m),k=new Float32Array(m);let W=g==="dive"?202612:122026;const n=()=>(W=W*1664525+1013904223>>>0)/4294967296;for(let t=0;t<m;t+=1){const a=1.6+n()*14,o=n()*Math.PI*2;u[t*3]=Math.cos(o)*a,u[t*3+1]=-18+n()*36,u[t*3+2]=Math.sin(o)*a-4,E[t]=n(),k[t]=.9+n()*1.9}const i=new K;i.setAttribute("position",new f(u,3)),i.setAttribute("aSeed",new f(E,1)),i.setAttribute("aSize",new f(k,1));const d=new _({transparent:!0,depthWrite:!1,blending:O,uniforms:{uProgress:{value:0},uTime:{value:0}},vertexShader:X,fragmentShader:Y}),B=new Q(i,d);l.add(B);const F=t=>{var a;t.preventDefault(),(a=r.current)==null||a.call(r)};e.domElement.addEventListener("webglcontextlost",F);let p=0;const I=performance.now();let z=!1;const G=t=>{if(z)return;const a=(t-I)/1e3,o=Math.max(0,Math.min(1,w.current));v.position.set(Math.sin(o*Math.PI)*.9,14-o*28,9.2-Math.sin(o*Math.PI)*2.2),v.lookAt(0,(1-o*2)*3,-3),c.uniforms.uTime.value=a,c.uniforms.uProgress.value=o,d.uniforms.uTime.value=a,d.uniforms.uProgress.value=o,e.render(l,v),p=requestAnimationFrame(G)};return p=requestAnimationFrame(G),()=>{z=!0,cancelAnimationFrame(p),e.domElement.removeEventListener("webglcontextlost",F),P.dispose(),c.dispose(),T.dispose(),A.dispose(),i.dispose(),d.dispose(),e.dispose(),e.domElement.parentNode===s&&s.removeChild(e.domElement)}},[g,w]),L.jsx("div",{ref:b,className:"pointer-events-none absolute inset-0 h-full w-full"})}export{ee as default};
