import { ShaderLib, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from "three";
import { describe, expect, it } from "vitest";
import { surfaceMaterial } from "./surface";

describe("surfaceMaterial", () => {
  it("finds every place in three's shader that it adds to", () => {
    const { vertexShader, fragmentShader } = ShaderLib.standard;
    const shader = { uniforms: {}, vertexShader, fragmentShader } as WebGLProgramParametersWithUniforms;
    surfaceMaterial({ colors: ["#888888", "#777777", "#999999"], scale: 1, bump: 0, space: "piece" }).onBeforeCompile(shader, {} as WebGLRenderer);
    expect(shader.vertexShader).toContain("vSurfTone = grain.w;");
    for (const added of ["diffuseColor.rgb *= surf;", "roughnessFactor = mix(uSurfRough.x", "normal = surfPerturb("]) expect(shader.fragmentShader).toContain(added);
    // What lies in the dark takes less of the fog: the clear colour is kept from before the fog, and mixed in after it.
    const [before, fog, after] = ["vec3 surfClear = gl_FragColor.rgb;", "#include <fog_fragment>", "mix(surfClear, gl_FragColor.rgb"].map((s) => shader.fragmentShader.indexOf(s));
    expect(before).toBeGreaterThan(0);
    expect(fog).toBeGreaterThan(before!);
    expect(after).toBeGreaterThan(fog!);
  });
});
