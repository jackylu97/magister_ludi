import {
  Color, DoubleSide, MeshBasicMaterial, NotEqualStencilFunc, PlaneGeometry,
  Vector2, type Vector3, Vector4,
} from 'three';
import { contrastRatio, mixColor, VIEW3D } from './lookData';

/** Keep the field exact. Shade only trim that would disappear against it. */
export function plinthAccent(field: number, trim: number): number {
  const min = VIEW3D.units.plinthMinContrast;
  if (contrastRatio(field, trim) >= min) return trim;
  // Keep dark trim dark and light trim light if that side has enough range.
  const dark = contrastRatio(trim, 0) < contrastRatio(field, 0);
  let target = dark ? 0 : 0xffffff;
  if (contrastRatio(field, target) < min) target = dark ? 0xffffff : 0;
  for (let step = 1; step <= 16; step++) {
    const candidate = mixColor(trim, target, step / 16);
    if (contrastRatio(field, candidate) >= min) return candidate;
  }
  return target;
}

/** Ignore pixels covered by a unit. Like the other orders, stay legible over scenery. */
function mark(color: number): MeshBasicMaterial {
  return new MeshBasicMaterial({
    color, side: DoubleSide, transparent: true, depthTest: false, depthWrite: false,
    stencilWrite: true, stencilRef: 1, stencilFunc: NotEqualStencilFunc,
    stencilFuncMask: 1, stencilWriteMask: 0, forceSinglePass: true,
  });
}

/** One small quad per wrap. Only its position and the diamond direction change in motion. */
export class SelectionMarks {
  readonly plane = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  readonly ring = mark(VIEW3D.overlay.selectionColor);
  readonly corners = mark(VIEW3D.overlay.hoverColor);
  private readonly center = new Vector4();
  private readonly direction = new Vector2(1, 0);
  private readonly armed = { value: 0 };
  private readonly accent = { value: new Color() };
  private field?: number;
  private trim?: number;

  constructor() {
    this.ring.onBeforeCompile = shader => {
      shader.uniforms.plinth = { value: this.center };
      shader.uniforms.turn = { value: this.direction };
      shader.uniforms.armed = this.armed;
      shader.uniforms.accent = this.accent;
      shader.vertexShader = 'uniform vec4 plinth; varying vec2 point;\n' + shader.vertexShader
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          point = position.xz * (plinth.w + .13);
          transformed = plinth.xyz + vec3(point.x, 0., point.y);`);
      shader.fragmentShader = 'uniform vec4 plinth; uniform vec2 turn; uniform float armed; uniform vec3 accent; varying vec2 point;\n' + shader.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float offset = length(point) - plinth.w;
          float aa = max(.001, fwidth(offset) * .55);
          float band = abs(offset);
          float width = .073 + armed * .016;
          float alpha = 1. - smoothstep(width-aa, width+aa, band);
          if (alpha <= 0.) discard;
          vec3 ink = vec3(.039, .018, .034);
          vec3 ivory = vec3(1., .88, .59);
          vec3 paint = mix(diffuseColor.rgb, ink, smoothstep(width-.019-aa, width-.019+aa, band));
          paint = mix(paint, ivory, 1.-smoothstep(.011-aa, .011+aa, abs(offset - width + .031)));
          // Fold six sectors onto the same diamond. The circular band stays still.
          vec2 q = abs(mat2(turn.x, -turn.y, turn.y, turn.x) * point);
          if (q.x > q.y * .57735) q = mat2(.5, .8660254, -.8660254, .5) * q;
          float diamond = abs(q.x) + abs(q.y-plinth.w);
          float size = .061 + armed * .014;
          paint = mix(paint, accent, 1.-smoothstep(size-aa,size+aa,diamond));
          diffuseColor = vec4(paint, alpha);`);
    };
    this.corners.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec2 corner;\n' + shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ncorner = position.xz;');
      shader.fragmentShader = 'varying vec2 corner;\n' + shader.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          // Fold the hex onto its nearest vertex. Across each side, the light
          // tapers to a faint hairline so movement borders stay readable.
          vec2 q = abs(corner);
          float radius = max(q.x, .5*q.x + .8660254*q.y) / .8660254;
          float aa = .63 * max(.001, length(vec2(dFdx(radius), dFdy(radius))));
          if (q.x > .57735027*q.y) q = abs(mat2(.5, .8660254, -.8660254, .5) * q);
          float taper = 1. - smoothstep(.012, .39, q.x);
          float inset = .922 - (q.y + .57735 * length(vec2(q.x, .04)));
          float edge = abs(inset) - (.002 + .016*taper);
          float stroke = (1. - smoothstep(-aa, aa, edge)) * (.1 + .9*taper);
          float shadow = .51 * (1. - smoothstep(.001, .018+aa, edge)) * taper;
          float wash = .67 * taper * smoothstep(-.014, .03, inset) * (1. - smoothstep(.012, .155, inset))
                     + .047 * (1. - smoothstep(.74, .935, radius));

          // Composite the warm wash, shadow and ivory in one pass. The
          // material expects straight alpha for blending with the board.
          vec4 paint = vec4(vec3(1., .78, .35) * wash, wash);
          paint = mix(paint, vec4(.058, .022, .027, 1.), shadow);
          paint = mix(paint, vec4(diffuseColor.rgb, 1.), stroke);
          if (paint.a < .003) discard;
          diffuseColor = vec4(paint.rgb / paint.a, paint.a);`);
    };
  }

  select(color: number, moveMode: boolean, trim = VIEW3D.palette.goldLeaf): void {
    this.armed.value = moveMode ? 1 : 0;
    if (color === this.field && trim === this.trim) return;
    this.field = color;
    this.trim = trim;
    this.ring.color.setHex(color);
    this.accent.value.setHex(plinthAccent(color, trim));
  }

  place(position: Vector3 | undefined, radius: number, seconds: number): void {
    this.ring.visible = !!position;
    if (!position) return;
    this.center.set(position.x, position.y + .015, position.z, radius);
    const period = VIEW3D.units.plinthTurnSeconds;
    const angle = period > 0 ? 2 * Math.PI * seconds / period : 0;
    this.direction.set(Math.cos(angle), Math.sin(angle));
  }

  dispose(): void {
    this.plane.dispose();
    this.ring.dispose();
    this.corners.dispose();
  }
}
