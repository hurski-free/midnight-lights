export const SCENE_VS_SRC = `
  precision mediump float;
  attribute vec3 aPos;
  attribute vec3 aNorm;
  attribute vec4 aCol;
  uniform mat4 uMvp;
  uniform float uPointSize;
  uniform float uDayFactor;
  uniform vec3 uSunDir;
  uniform vec3 uBurstPos;
  uniform vec3 uBurstCol;
  varying vec4 vCol;
  varying float vIsPoint;
  varying vec2 vWorldXZ;
  void main() {
    gl_Position = uMvp * vec4(aPos, 1.0);
    float dist = max(1.0, gl_Position.w);
    gl_PointSize = clamp(uPointSize * (55.0 / dist), 1.5, 14.0);
    vIsPoint = uPointSize;
    vWorldXZ = aPos.xz;

    vec3 worldPos = aPos;
    vec3 rawAlbedo = aCol.rgb;
    vec3 baseCol = rawAlbedo;
    float alpha = aCol.a;

    float lum = max(rawAlbedo.r, max(rawAlbedo.g, rawAlbedo.b));
    bool isWindow = (uPointSize < 0.5) && (alpha > 0.5) && (lum > 0.52);

    if (uPointSize < 0.5) {
      if (alpha < 0.5) {
        // Сдвигаются только вершины с aNorm.y > 0.5 (крыши и кроны), фундамент остаётся на месте
        float h = aNorm.x;
        if (aNorm.y > 0.5) {
          float sunY = max(0.26, uSunDir.y);
          float shadowLen = min(h * 1.05, (h / sunY) * 0.44);
          worldPos.xz -= normalize(uSunDir.xz + vec2(0.0001)) * shadowLen;
        }
        gl_Position = uMvp * vec4(worldPos, 1.0);
        float shStrength = clamp(uDayFactor * 0.32 * smoothstep(0.05, 0.28, uSunDir.y), 0.0, 0.32);
        baseCol = vec3(1.0);
        alpha = 1.0 - shStrength;
      } else if (!isWindow) {
        vec3 n = normalize(aNorm);
        float ndotl = max(0.0, dot(n, normalize(uSunDir)));
        float sunElev = clamp(uSunDir.y, 0.0, 1.0);
        float directLight = ndotl * (0.42 + 0.92 * sunElev);
        float dayShade = mix(0.42, 2.45, directLight) * uDayFactor;
        float nightAmbient = mix(1.0, 0.28, uDayFactor);
        float groundAo = mix(0.76, 1.0, clamp(aPos.y / 4.5, 0.0, 1.0));
        vec3 warmSun = vec3(1.05, 0.99, 0.90) * directLight * uDayFactor * 0.09;
        baseCol = (baseCol * (nightAmbient + dayShade) + warmSun) * groundAo;
      }
    }

    vec3 toBurst = uBurstPos - worldPos;
    float dBurst = length(toBurst);
    float falloff = pow(max(0.0, 1.0 - dBurst / 110.0), 1.4);
    float facing = 1.0;
    if (uPointSize < 0.5 && alpha > 0.5 && dBurst > 0.01) {
      facing = mix(0.12, 1.0, max(0.0, dot(normalize(aNorm), toBurst / dBurst)));
    }
    float duskBoost = smoothstep(0.96, 0.35, uDayFactor);
    float glow = falloff * facing * duskBoost * step(0.5, alpha);

    if (isWindow) {
      vec3 n = normalize(aNorm);
      float ndotl = max(0.0, dot(n, normalize(uSunDir)));
      vec3 dayGlass = vec3(0.14, 0.22, 0.32) + vec3(0.08, 0.11, 0.15) * ndotl;
      vec3 nightWindow = (lum > 0.75) ? rawAlbedo : vec3(0.03, 0.05, 0.09);
      vec3 glassReflect = uBurstCol * glow * 0.32;
      baseCol = mix(nightWindow, dayGlass, smoothstep(0.32, 0.78, uDayFactor)) + glassReflect;
      vCol = vec4(baseCol, 1.0);
    } else if (aCol.a < 0.5) {
      vCol = vec4(baseCol, alpha);
    } else {
      vec3 albedoTint = mix(vec3(0.45), rawAlbedo * 2.4, 0.72);
      vec3 burstLight = uBurstCol * albedoTint * glow * 1.55;
      vCol = vec4(baseCol + burstLight, 1.0);
    }
  }
`;

export const SCENE_FS_SRC = `
  precision mediump float;
  varying vec4 vCol;
  varying float vIsPoint;
  varying vec2 vWorldXZ;
  uniform vec3 uSkyCol;
  void main() {
    if (vIsPoint > 0.5) {
      vec2 c = gl_PointCoord - vec2(0.5);
      float r = dot(c, c);
      if (r > 0.25) discard;
      float soft = 1.0 - r * 3.6;
      gl_FragColor = vec4(vCol.rgb, vCol.a * soft);
    } else {
      float horizDist = length(vWorldXZ);
      float fogFactor = clamp((horizDist - 260.0) / 380.0, 0.0, 1.0);
      vec3 finalRgb = mix(vCol.rgb, uSkyCol, fogFactor);
      gl_FragColor = vec4(finalRgb, vCol.a);
    }
  }
`;
