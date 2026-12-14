import {
  DoubleSide, MeshBasicMaterial, NotEqualStencilFunc, PlaneGeometry,
  Vector2, type Vector3, Vector4,
} from 'three';
import { VIEW3D } from './lookData';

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

  constructor() {
    this.ring.onBeforeCompile = shader => {
      shader.uniforms.plinth = { value: this.center };
      shader.uniforms.turn = { value: this.direction };
      shader.uniforms.armed = this.armed;
      shader.vertexShader = 'uniform vec4 plinth; varying vec2 point;\n' + shader.vertexShader
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          point = position.xz * (plinth.w + .13);
          transformed = plinth.xyz + vec3(point.x, 0., point.y);`);
      shader.fragmentShader = 'uniform vec4 plinth; uniform vec2 turn; uniform float armed; varying vec2 point;\n' + shader.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float offset = length(point) - plinth.w;
          float aa = max(.001, fwidth(offset) * .55);
          float band = abs(offset);
          float width = .073 + armed * .016;
          float alpha = 1. - smoothstep(width-aa, width+aa, band);
          if (alpha <= 0.) discard;
          vec3 ink = vec3(.039, .018, .034);
          vec3 ivory = vec3(1., .88, .59);
          vec3 gold = vec3(1., .65, .14);
          vec3 paint = mix(diffuseColor.rgb, ink, smoothstep(width-.019-aa, width-.019+aa, band));
          paint = mix(paint, ivory, 1.-smoothstep(.011-aa, .011+aa, abs(offset - width + .031)));
          // Fold six sectors onto the same diamond. The circular band stays still.
          vec2 q = abs(mat2(turn.x, -turn.y, turn.y, turn.x) * point);
          if (q.x > q.y * .57735) q = mat2(.5, .8660254, -.8660254, .5) * q;
          float diamond = abs(q.x) + abs(q.y-plinth.w);
          paint = mix(paint, mix(gold, ivory, armed), 1.-smoothstep(.058-aa,.058+aa,diamond));
          diffuseColor = vec4(paint, alpha);`);
    };
    this.corners.onBeforeCompile = shader => {
      const { ringOuter, ringWidth } = VIEW3D.overlay;
      shader.uniforms.groundStroke = { value: new Vector2(ringOuter - ringWidth / 2, ringWidth) };
      shader.vertexShader = 'varying vec2 corner;\n' + shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ncorner = position.xz;');
      shader.fragmentShader = 'uniform vec2 groundStroke; varying vec2 corner;\n' + shader.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 q = abs(corner);
          float d = min(q.x, abs(q.x*.5 - q.y*.8660254));
          float radius = max(q.x / .8660254, q.y + .57735*q.x);
          float band = abs(radius - groundStroke.x) / groundStroke.y;
          float edge = max(d / .15, band * 2.);
          float aa = clamp(.45 * fwidth(edge), .025, .25);
          float fill = 1. - smoothstep(.68-aa,.68+aa,edge);
          diffuseColor.rgb = mix(vec3(.037,.02,.034), diffuseColor.rgb, fill);
          diffuseColor.a *= (.55 + .45*fill) * (1. - smoothstep(.92-aa,.92+aa,edge));`);
    };
  }

  select(color: number, moveMode: boolean): void {
    this.ring.color.setHex(color);
    this.armed.value = moveMode ? 1 : 0;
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
