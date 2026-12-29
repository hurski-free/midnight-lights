export const SCENE_VS_SRC = `
  precision mediump float;
  attribute vec3 aPos;
  attribute vec3 aNorm;
  attribute vec4 aCol;
  uniform mat4 uMvp;
  uniform float uPointSize;
  uniform float uDayFactor;
  uniform float uCloudCover;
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
    bool isWindow = (uPointSize < 0.5) && (lum > 0.45) && (aCol.a > 0.9);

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
        float clearSun = 1.0 - uCloudCover * 0.85;
        float shStrength = clamp(clearSun * 0.32 * smoothstep(0.02, 0.16, uSunDir.y), 0.0, 0.32);
        baseCol = vec3(1.0);
        alpha = 1.0 - shStrength;
      } else if (!isWindow) {
        vec3 n = normalize(aNorm);
        float ndotl = max(0.0, dot(n, normalize(uSunDir)));
        float sunElev = clamp(uSunDir.y, 0.0, 1.0);
        float sunDiff = mix(ndotl, 0.45 + ndotl * 0.25, uCloudCover * 0.78);
        float directLight = sunDiff * (0.42 + 0.92 * sunElev);
        float dayShade = mix(0.42, mix(2.45, 1.65, uCloudCover), directLight) * uDayFactor;
        float nightAmbient = mix(1.0, 0.28, uDayFactor);
        float groundAo = mix(0.76, 1.0, clamp(aPos.y / 4.5, 0.0, 1.0));
        vec3 warmSun = vec3(1.05, 0.99, 0.90) * directLight * uDayFactor * 0.09 * (1.0 - uCloudCover);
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
        vec3 nightWindow = (lum > 0.56) ? rawAlbedo : vec3(0.03, 0.05, 0.09);
        vec3 glassReflect = uBurstCol * glow * 0.32;
        baseCol = mix(nightWindow, dayGlass, smoothstep(0.32, 0.78, uDayFactor)) + glassReflect;
        vCol = vec4(baseCol, 1.0);
      } else if (aCol.a < 0.5 && aPos.y < 1.0) {
      vCol = vec4(baseCol, alpha);
    } else {
      vec3 albedoTint = mix(vec3(0.45), rawAlbedo * 2.4, 0.72);
      vec3 burstLight = uBurstCol * albedoTint * glow * 1.55;
      vCol = vec4(baseCol + burstLight, alpha);
    }
  }
`;

export const SCENE_FS_SRC = `
  precision mediump float;
  varying vec4 vCol;
  varying float vIsPoint;
  varying vec2 vWorldXZ;
  uniform vec3 uSkyCol;
  uniform float uCloudCover;
  void main() {
    if (vIsPoint > 0.5) {
      float dist = length(gl_PointCoord - vec2(0.5));
      if (dist > 0.5) discard;
      float isStar = step(740.0, length(vWorldXZ));
      if (isStar > 0.5) {
        float alpha = smoothstep(0.5, 0.34, dist) * vCol.a;
        gl_FragColor = vec4(vCol.rgb, alpha);
      } else {
        float glow = smoothstep(0.5, 0.0, dist);
        float core = clamp(1.0 - dist * 2.1, 0.0, 1.0);
        float alpha = clamp(vCol.a * (glow + core * 0.55), 0.0, 1.0);
        vec3 hotRgb = vCol.rgb * (0.75 + core * 0.65);
        gl_FragColor = vec4(hotRgb, alpha);
      }
    } else {
      float horizDist = length(vWorldXZ);
      float fogStart = mix(260.0, 180.0, smoothstep(0.65, 0.96, uCloudCover));
      float fogSpan = mix(380.0, 320.0, smoothstep(0.65, 0.96, uCloudCover));
      float fogFactor = clamp((horizDist - fogStart) / fogSpan, 0.0, 1.0);
      vec3 finalRgb = mix(vCol.rgb, uSkyCol, fogFactor);
      gl_FragColor = vec4(finalRgb, vCol.a);
    }
  }
`;

export const SKY_VS_SRC = `
  attribute vec2 aQuad;
  varying vec2 vNdc;
  void main() {
    vNdc = aQuad;
    gl_Position = vec4(aQuad, 0.999, 1.0);
  }
`;

export const SKY_FS_SRC = `
  precision mediump float;
  varying vec2 vNdc;
  uniform vec3 uCamRight;
  uniform vec3 uCamUp;
  uniform vec3 uCamFwd;
  uniform float uTanHalfFov;
  uniform float uAspect;
  uniform float uTime;
  uniform float uDayFactor;
  uniform float uCloudCover;
  uniform float uIsStorm;
  uniform vec2 uCloudDrift;
  uniform vec2 uWindDir;
  uniform vec3 uSunDir;
  uniform vec3 uSkyCol;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.05 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(
      uCamFwd +
      uCamRight * (vNdc.x * uAspect * uTanHalfFov) +
      uCamUp * (vNdc.y * uTanHalfFov)
    );
    float elev = dir.y + 0.055;
    float up = clamp(elev, 0.0, 1.0);
    vec3 zenith = uSkyCol * mix(0.62, 0.78, uDayFactor);
    vec3 horizon = mix(uSkyCol, vec3(0.72, 0.82, 0.94), uDayFactor * 0.42 * (1.0 - uCloudCover * 0.7));
    float dusk = smoothstep(0.45, 0.05, uSunDir.y) * uDayFactor * (1.0 - uCloudCover * 0.8);
    horizon += vec3(0.32, 0.14, 0.04) * dusk * pow(1.0 - up, 2.4);
    vec3 col = mix(horizon, zenith, pow(up, 0.65));

    vec3 sDir = normalize(uSunDir);
    float sunAmt = clamp(dot(dir, sDir), -1.0, 1.0);
    float sunAng = acos(sunAmt);
    float sunCore = smoothstep(0.023, 0.014, sunAng);
    float sunGlow = exp(-sunAng * 18.0) * 0.22 + exp(-sunAng * 65.0) * 0.38;
    float sunVis = smoothstep(-0.05, 0.03, sDir.y) * (1.0 - uCloudCover * 0.68) * smoothstep(-0.05, 0.01, elev);
    vec3 sunCol = mix(vec3(1.0, 0.56, 0.18), vec3(1.0, 0.97, 0.86), smoothstep(0.04, 0.32, sDir.y));
    col += sunCol * (sunGlow + sunCore * 1.15) * sunVis;

    vec2 skyUv = dir.xz / (max(0.02, elev) + 0.20);
    vec2 drift = uCloudDrift;
    vec2 wDir = normalize(uWindDir + vec2(0.0001));
    vec2 wPerp = vec2(-wDir.y, wDir.x);
    float horizonFade = smoothstep(-0.03, 0.11, elev);

    // 1. Высокие редкие перистые облака, вытянутые вдоль ветра (видны в ясную погоду)
    vec2 cirrusUv = vec2(dot(skyUv, wDir) * 0.42, dot(skyUv, wPerp) * 2.6);
    float cStreak = fbm(cirrusUv * 1.25 - vec2(length(drift) * 0.45, 0.0));
    float cWisps = fbm(cirrusUv * 3.4 - vec2(length(drift) * 0.75, 0.0) + vec2(5.2, 1.8));
    float cirrusMask = smoothstep(0.54, 0.78, cStreak * 0.68 + cWisps * 0.32) * horizonFade * (1.0 - uCloudCover * 0.75);
    vec3 cirrusCol = mix(vec3(0.15, 0.20, 0.31), vec3(0.98, 0.99, 1.0), uDayFactor);
    col = mix(col, cirrusCol, cirrusMask * mix(0.30, 0.56, uDayFactor));

    // 2. Кучевые облака, летящие по ветру с карты (крайне редкие при ясно, плотные при облачно)
    float shape = fbm(skyUv * 0.88 - drift);
    float puffs = fbm(skyUv * 2.45 - drift * 1.22 + vec2(3.1, 7.4));
    float detail = noise(skyUv * 6.5 - drift * 1.65);
    float frontGrad = clamp(0.5 + dot(normalize(dir.xz + vec2(0.0001)), wDir) * 0.32, 0.0, 1.0);
    float localCover = clamp(uCloudCover * mix(0.78, 1.32, frontGrad), 0.0, 1.0);

    float raw = shape * 0.64 + puffs * 0.26 + detail * 0.10;
    float edge = mix(0.67, 0.24, smoothstep(0.12, 0.85, localCover));
    float alpha = smoothstep(edge, edge + 0.13, raw) * horizonFade;

    float nightFactor = smoothstep(0.42, 0.04, uDayFactor);
    if (nightFactor > 0.01 && dir.y > 0.03) {
      float az = atan(dir.z, dir.x);
      float el = asin(clamp(dir.y, 0.0, 1.0));
      vec2 starGridUv = vec2(az * 26.0, el * 44.0);
      vec2 cell = floor(starGridUv);
      vec2 f = fract(starGridUv) - 0.5;
      float rnd = hash(cell);
      if (rnd > 0.915) {
        vec2 offset = (vec2(hash(cell + 13.7), hash(cell + 29.3)) - 0.5) * 0.62;
        float d = length(f - offset);
        float size = mix(0.055, 0.115, (rnd - 0.915) / 0.085);
        float core = smoothstep(size, size * 0.15, d);
        float twinkle = 0.72 + 0.28 * sin(uTime * 2.4 + rnd * 90.0);
        float cloudHide = 1.0 - clamp(alpha * 1.15 + cirrusMask * 0.45, 0.0, 1.0);
        vec3 starTint = mix(vec3(0.78, 0.88, 1.0), vec3(1.0, 0.93, 0.80), fract(rnd * 37.0));
        col += starTint * core * twinkle * nightFactor * cloudHide * smoothstep(0.03, 0.22, dir.y) * 1.15;
      }
    }

    float sunRim = pow(max(0.0, dot(dir, normalize(uSunDir))), 4.0);
    float topLight = smoothstep(0.26, 0.74, puffs * 0.7 + shape * 0.3) * (1.0 - localCover * 0.45);
    vec3 cDark = mix(vec3(0.06, 0.08, 0.14), mix(vec3(0.52, 0.60, 0.72), vec3(0.26, 0.30, 0.38), localCover), uDayFactor);
    vec3 cBright = mix(vec3(0.20, 0.24, 0.35), vec3(1.0, 0.99, 0.97), uDayFactor);
    vec3 cloudCol = mix(cDark, cBright, clamp(topLight + sunRim * 0.35 * uDayFactor, 0.0, 1.0));

    vec3 stormDark = mix(vec3(0.03, 0.035, 0.05), vec3(0.11, 0.12, 0.15), uDayFactor);
    vec3 stormMid = mix(vec3(0.07, 0.08, 0.11), vec3(0.21, 0.23, 0.27), uDayFactor);
    vec3 stormCol = mix(stormDark, stormMid, topLight * 0.65);
    cloudCol = mix(cloudCol, stormCol, uIsStorm);

    col = mix(col, cloudCol, alpha * 0.96);

    col = mix(uSkyCol, col, smoothstep(-0.06, 0.03, elev));
    gl_FragColor = vec4(col, 1.0);
  }
`;
