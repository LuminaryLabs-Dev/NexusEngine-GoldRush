import * as T from "three";
import { random } from "../kits/frontier/models.js";
let atlas;
// Tileable material samples. Compute the octave stack once, filter the texture in hardware.
function grain() {
  if (atlas) return atlas;
  const w = 256,
    r = random(57),
    data = new Uint8Array(w * w * 4);
  let values = Float32Array.from({ length: w * w }, () => r());
  const fade = (t) => t * t * (3 - 2 * t);
  function sample(x, y, step) {
    const i = Math.floor(x / step) * step,
      j = Math.floor(y / step) * step,
      a = (i + step) % w,
      b = (j + step) % w,
      u = fade((x - i) / step),
      v = fade((y - j) / step);
    return (
      (values[j * w + i] * (1 - u) + values[j * w + a] * u) * (1 - v) +
      (values[b * w + i] * (1 - u) + values[b * w + a] * u) * v
    );
  }
  for (let y = 0; y < w; y++)
    for (let x = 0; x < w; x++) {
      const k = (x + w * y) * 4,
        f =
          0.32 * sample(x, y, 32) +
          0.25 * sample(x, y, 16) +
          0.2 * sample(x, y, 8) +
          0.11 * sample(x, y, 4) +
          0.07 * sample(x, y, 2) +
          0.05 * r();
      data[k] = Math.min(255, Math.max(0, Math.floor(127 + 410 * (f - 0.5))));
      data[k + 1] = Math.floor(255 * (0.47 * r() + 0.53 * sample(x, y, 2)));
      data[k + 2] = Math.floor(
        127 + 122 * Math.sin(y * 0.6872234 + 5 * f + 2.1 * sample(x, y, 16)),
      );
      data[k + 3] = 255;
    }
  atlas = new T.DataTexture(data, w, w);
  atlas.generateMipmaps = true;
  atlas.minFilter = T.LinearMipmapLinearFilter;
  atlas.magFilter = T.LinearFilter;
  atlas.wrapS = atlas.wrapT = T.RepeatWrapping;
  atlas.needsUpdate = true;
  return atlas;
}
export function patina(material, kind = "wood") {
  const stone = kind === "rock" || kind === "ground";
  material.customProgramCacheKey = () => "mercy-" + kind;
  material.onBeforeCompile = (s) => {
    s.uniforms.strikeGrain = { value: grain() };
    s.vertexShader =
      "varying vec3 localP; varying vec3 localN;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlocalP=position; localN=normal;",
      );
    s.fragmentShader =
      "varying vec3 localP; varying vec3 localN; uniform sampler2D strikeGrain;\n" +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
  vec3 cut=abs(localN);
  vec2 grainUV=cut.y>.68?localP.xz:vec2((cut.x>cut.z?localP.z:localP.x),localP.y);
  vec3 worn=texture2D(strikeGrain,grainUV*vec2(${stone ? ".46,.49" : kind === "cloth" ? "3.3,3.9" : ".35,1.35"})).rgb;
  vec3 fine=texture2D(strikeGrain,grainUV*${stone ? "2.72" : "2.25"}+vec2(.06*worn.x,.015*worn.y)).rgb;
  float goldMask=${stone ? "0.0" : "step(.70,diffuseColor.r)*step(.29,diffuseColor.g)*step(diffuseColor.b,.35)*step(diffuseColor.g,.86)"};
  diffuseColor.rgb*=max(.32,${stone ? ".48+.56*worn.r+.37*fine.r+.24*fine.g" : " .64+.36*worn.r+.12*worn.b+.14*fine.g+.11*fine.r"});
  ${kind === "rock" ? "float fissure=abs(fract(localP.y*1.56+worn.r*.4+fine.r*.15)-.49);diffuseColor.rgb*=.62+.38*smoothstep(.006,.09,fissure);diffuseColor.rgb+=vec3(.14,.075,.029)*smoothstep(.76,.9,worn.r)*smoothstep(.6,.86,fine.r);" : ""}
  `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "#include <roughnessmap_fragment>\nroughnessFactor=mix(clamp(roughnessFactor+.25*(worn.r-.5),.18,1.),.2+.15*fine.r,goldMask);",
        )
        .replace(
          "#include <metalnessmap_fragment>",
          "#include <metalnessmap_fragment>\nmetalnessFactor=max(metalnessFactor,.74*goldMask);",
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
 normal=normalize(normal+(vec3(worn.x,fine.y,fine.x)-.5)*${stone ? ".34" : kind === "cloth" ? ".065" : ".105"});`,
        )
        .replace(
          "#include <opaque_fragment>",
          `vec3 mirror=reflect(-normalize(vViewPosition),normal);
 float band=pow(max(0.,1.-abs(mirror.y-.28)),9.);
 vec3 dusk=mix(vec3(.14,.072,.018),vec3(.78,.89,1.),smoothstep(-.2,.38,mirror.y));
 vec3 glint=dusk+vec3(2.8,1.9,.77)*band+vec3(4.8)*pow(max(0.,dot(mirror,normalize(vec3(-.25,.35,1.)))),28.);
 outgoingLight+=goldMask*glint*vec3(1.,.64,.146);
 ${kind === "rock" ? "outgoingLight+=dusk*.035*smoothstep(.52,.68,worn.r)*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);" : ""}
 #include <opaque_fragment>`,
        );
  };
  return material;
}

// Integrate scattering through a slanted cylinder of airborne dust along the view ray.
export function lightColumn(radius, length, color, strength, slope = 0.32) {
  const geo = new T.CylinderGeometry(radius, radius, length, 16, 1, false);
  const mat = new T.ShaderMaterial({
    transparent: true,
    side: T.FrontSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      t: { value: 0 },
      rad: { value: radius },
      h: { value: length },
      tint: { value: new T.Color(color) },
      gain: { value: strength },
    },
    vertexShader: `varying vec3 p;varying vec3 origin; void main(){p=position;origin=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 p;varying vec3 origin;uniform float t,rad,h,gain;uniform vec3 tint;
 void main(){vec3 rd=normalize(p-origin);float span=min(h,2.*rad/max(.05,length(rd.xz)));float sum=0.;
 for(int i=0;i<6;i++){
 vec3 q=p+rd*(float(i)+.5)*span/6.;
 float f=clamp(1.-dot(q.xz,q.xz)/(rad*rad),0.,1.);
 float fade=clamp(1.-abs(q.y)*2./h,0.,1.);
 sum+=f*f*fade*(.8+.18*sin(4.*q.x+t+sin(2.*q.z))+.05*cos(q.y*9.+t));}
 gl_FragColor=vec4(tint,gain*sum/6.);}`,
  });
  const beam = new T.Mesh(geo, mat);
  beam.rotation.z = slope;
  return beam;
}
export function daylight(scene) {
  const rays = [];
  for (let i = 0; i < 6; i++) {
    const beam = lightColumn(2.8 + (i % 3) * 1.24, 42, 0xffc572, 0.115, -0.55);
    beam.position.set(-10 + i * 5.7, 8, -(i % 3) * 12);
    beam.rotation.x = -0.47;
    rays.push(beam);
    scene.add(beam);
  }
  return (time, storm, quality) => {
    for (const [i, m] of rays.entries()) {
      m.visible = quality > 0 || i % 3 === 1;
      m.material.uniforms.t.value = time * 0.31;
      m.material.uniforms.gain.value =
        (0.122 + 0.025 * Math.sin(time * 0.27 + i)) * (1 - storm * 0.84);
    }
  };
}
