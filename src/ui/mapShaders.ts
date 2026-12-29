export const MAP_VS_SRC = `
  attribute vec2 aPos;
  void main() {
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

export const MAP_BAKE_FS_SRC = `
  precision mediump float;
  uniform vec2 uRes;
  uniform float uWaterLevel;
  uniform vec2 uMountain;
  uniform vec3 uBiome;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  vec2 wrapCoord(vec2 p, float periodX) {
    return vec2(mod(p.x, periodX), p.y);
  }

  float cyclicNoise(vec2 p, float periodX) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    vec2 i00 = wrapCoord(i, periodX);
    vec2 i10 = wrapCoord(i + vec2(1.0, 0.0), periodX);
    vec2 i01 = wrapCoord(i + vec2(0.0, 1.0), periodX);
    vec2 i11 = wrapCoord(i + vec2(1.0, 1.0), periodX);
    return mix(
      mix(hash(i00), hash(i10), u.x),
      mix(hash(i01), hash(i11), u.x),
      u.y
    );
  }

  float cyclicFbm(vec2 p, float periodX) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * cyclicNoise(p, periodX);
      p *= 2.0;
      periodX *= 2.0;
      a *= 0.5;
    }
    return v;
  }

  float getElevation(vec2 uv) {
    vec2 p = vec2(uv.x * 6.0, uv.y * 3.2 + 1.4);
    float continents = cyclicFbm(p, 6.0);
    float poleDist = min(uv.y, 1.0 - uv.y);
    float polarShelf = smoothstep(0.11, 0.02, poleDist) * 0.34;
    float ridge = 1.0 - abs(cyclicNoise(p * 2.0 + vec2(2.0, 3.1), 12.0) * 2.0 - 1.0);
    ridge = pow(ridge, uMountain.x) * uMountain.y * smoothstep(uWaterLevel, uWaterLevel + 0.24, continents);
    float lakeNoise = cyclicNoise(vec2(uv.x * 16.0 + 2.0, uv.y * 9.0 + 4.1), 16.0);
    float smallLakes = smoothstep(0.84, 0.93, lakeNoise) * smoothstep(uWaterLevel + 0.02, uWaterLevel + 0.16, continents) * 0.16;
    return continents + polarShelf + ridge - smallLakes;
  }

  float getRiverMask(vec2 uv, float h) {
    if (h <= uWaterLevel || h > uWaterLevel + 0.30) return 0.0;
    float poleDist = min(uv.y, 1.0 - uv.y);
    if (poleDist < 0.13) return 0.0;

    vec2 pos = uv;
    float eps = 0.004;
    bool reachedSea = false;
    float stepsToSea = 0.0;

    for (int i = 0; i < 16; i++) {
      float c = getElevation(pos);
      if (c <= uWaterLevel) {
        reachedSea = true;
        break;
      }
      float gx = getElevation(pos + vec2(eps, 0.0)) - c;
      float gy = getElevation(pos + vec2(0.0, eps)) - c;
      vec2 grad = vec2(gx, gy);
      float gLen = length(grad);
      if (gLen < 0.0001) break;
      pos -= (grad / gLen) * 0.0085;
      pos.x = fract(pos.x);
      stepsToSea += 1.0;
    }

    if (!reachedSea) return 0.0;

    vec2 warp = vec2(
      cyclicFbm(vec2(uv.x * 9.0, uv.y * 5.0), 9.0) - 0.5,
      cyclicFbm(vec2(uv.x * 9.0 + 3.0, uv.y * 5.0 + 1.8), 9.0) - 0.5
    ) * 0.09;
    vec2 rp = vec2((uv.x + warp.x) * 6.0, (uv.y + warp.y) * 3.5 + 0.7);

    float mainField = cyclicNoise(rp, 6.0) - 0.5;
    float tribField = cyclicNoise(rp * 1.8 + vec2(1.0, 4.2), 10.8) - 0.5;
    float tribActive = smoothstep(0.0, 0.015, mainField) * smoothstep(2.0, 7.0, stepsToSea);
    float confluenceBoost = smoothstep(0.05, -0.05, tribField) * 0.0028;

    float sourceTaper = smoothstep(uWaterLevel + 0.30, uWaterLevel + 0.16, h);
    float mouthFactor = smoothstep(14.0, 0.0, stepsToSea);
    float mainHalfW = (mix(0.0008, 0.0085, mouthFactor) + confluenceBoost) * sourceTaper;
    float tribHalfW = mix(0.0006, 0.0042, mouthFactor) * sourceTaper;

    float mainRiver = smoothstep(mainHalfW, mainHalfW * 0.2, abs(mainField));
    float tribRiver = smoothstep(tribHalfW, tribHalfW * 0.2, abs(tribField)) * tribActive;

    return max(mainRiver, tribRiver) * smoothstep(0.13, 0.19, poleDist) * sourceTaper;
  }

  void main() {
    vec2 uv = vec2(gl_FragCoord.x / uRes.x, gl_FragCoord.y / uRes.y);
    float eps = 0.0022;
    float h = getElevation(uv);
    float hx = getElevation(uv + vec2(eps, 0.0));
    float hy = getElevation(uv + vec2(0.0, eps));

    vec3 normal = normalize(vec3((h - hx) * 16.0, (h - hy) * 16.0, 1.0));
    vec3 sunDir = normalize(vec3(-0.6, -0.5, 0.62));
    float shade = clamp(dot(normal, sunDir) * 0.5 + 0.65, 0.48, 1.22);

    vec3 color;
    float waterLevel = uWaterLevel;
    if (h < waterLevel) {
      float depth = clamp((waterLevel - h) / 0.28, 0.0, 1.0);
      vec3 shallow = vec3(0.11, 0.30, 0.46);
      vec3 deep = vec3(0.04, 0.11, 0.23);
      color = mix(shallow, deep, depth);
      float foam = smoothstep(waterLevel - 0.012, waterLevel, h) * 0.13;
      color += vec3(foam);
    } else {
      float alt = clamp((h - waterLevel) / 0.48, 0.0, 1.0);
      float poleDist = min(uv.y, 1.0 - uv.y);
      float detail = cyclicFbm(vec2(uv.x * 24.0, uv.y * 14.0), 24.0);
      float moisture = cyclicFbm(vec2(uv.x * 5.0 + 3.0, uv.y * 3.5 + 7.2), 5.0);
      float aridNoise = cyclicFbm(vec2(uv.x * 7.0 + 11.0, uv.y * 4.5 + 2.4), 7.0);

      float tempFactor = smoothstep(0.10, 0.30, poleDist);
      float aridity = clamp((0.64 - moisture) * 1.9 + (aridNoise - 0.42) * 0.75, 0.0, 1.0) * tempFactor;

      vec3 tropicalGreen = vec3(0.14, 0.35, 0.18);
      vec3 temperateForest = vec3(0.14, 0.29, 0.18);
      vec3 steppeOchre = vec3(0.48, 0.46, 0.25);
      vec3 desertSand = vec3(0.76, 0.64, 0.39);
      vec3 subpolarTundra = vec3(0.26, 0.31, 0.28);
      vec3 snowColor = vec3(0.82, 0.88, 0.95);
      vec3 rockColor = vec3(0.38, 0.36, 0.38);

      vec3 greenBiome = mix(temperateForest, tropicalGreen, smoothstep(0.32, 0.50, poleDist + (moisture - 0.5) * 0.2));
      vec3 dryBiome = mix(steppeOchre, desertSand, smoothstep(0.42, 0.78, aridity));
      vec3 land = mix(greenBiome, dryBiome, smoothstep(0.25, 0.58, aridity));
      land = mix(subpolarTundra, land, smoothstep(0.06, 0.15, poleDist + (moisture - 0.5) * 0.05));
      land += (detail - 0.5) * 0.08;

      float snowMask = smoothstep(uBiome.x, uBiome.y, poleDist + (detail - 0.5) * 0.04);
      float coldHighland = smoothstep(0.36, 0.12, poleDist);
      float mountainRock = smoothstep(0.44, 0.72, alt);
      float mountainSnow = smoothstep(0.76, 0.94, alt + (detail - 0.5) * 0.07) * coldHighland;

      land = mix(land, rockColor, mountainRock * 0.75);
      land = mix(land, snowColor, max(snowMask * 0.92, mountainSnow));
      color = land * shade;

      float riverMask = getRiverMask(uv, h) * (1.0 - aridity * 0.65);
      if (riverMask > 0.01) {
        vec3 riverWater = vec3(0.09, 0.26, 0.42);
        color = mix(color, riverWater, riverMask * 0.92);
      }
    }
    gl_FragColor = vec4(color, 1.0);
  }
`;

export const MAP_COMPOSE_FS_SRC = `
  precision mediump float;
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uSolar;
  uniform sampler2D uTerrain;
  uniform sampler2D uOverlay;
  uniform vec4 uClouds[16];
  uniform vec4 uCloudMeta[16];
  uniform float uColdLat;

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

  void main() {
    vec2 uv = vec2(gl_FragCoord.x / uRes.x, 1.0 - gl_FragCoord.y / uRes.y);
    vec3 color = texture2D(uTerrain, uv).rgb;

    float localH = mod(uSolar + (uv.x - 0.5) * 24.0 + 24.0, 24.0);
    float nightMask = 0.0;
    if (localH >= 20.0 || localH < 5.0) {
      nightMask = 1.0;
    } else if (localH >= 5.0 && localH < 8.0) {
      nightMask = 1.0 - (localH - 5.0) / 3.0;
    } else if (localH >= 17.0 && localH < 20.0) {
      nightMask = (localH - 17.0) / 3.0;
    }

    float twilight = sin(nightMask * 3.14159) * 0.18;
    color += vec3(twilight, twilight * 0.45, 0.05);
    color *= mix(1.0, 0.30, nightMask);

    for (int i = 0; i < 16; i++) {
      vec4 c = uClouds[i];
      vec4 meta = uCloudMeta[i];
      float density = meta.x;
      if (density <= 0.01 || c.z <= 0.001) continue;

      float windAng = meta.y;
      vec2 d = uv - c.xy;
      if (dot(d, d) > (c.z * 1.6) * (c.z * 1.6)) continue;

      float cosW = cos(-windAng), sinW = sin(-windAng);
      vec2 localP = vec2(d.x * cosW - d.y * sinW, d.x * sinW + d.y * cosW);

      float maxCov = 0.0;
      for (int l = 0; l < 7; l++) {
        float seed = meta.w * 31.7 + float(l) * 17.3;
        float spreadAngle = (float(l) / 7.0) * 6.283185 + sin(seed) * 0.25;
        float distFactor = l == 0 ? 0.0 : 0.16 + abs(cos(seed * 1.9)) * 0.22;
        vec2 lobeOff = vec2(
          cos(spreadAngle) * c.z * distFactor * 1.15,
          sin(spreadAngle) * c.z * distFactor * 0.65
        );
        float lr = c.z * (0.38 + abs(sin(seed * 2.3)) * 0.22);
        float lRot = sin(seed) * 0.3;
        float cosL = cos(-lRot), sinL = sin(-lRot);
        vec2 p = localP - lobeOff;
        vec2 ep = vec2(
          (p.x * cosL - p.y * sinL) / max(0.001, lr * 1.15),
          (p.x * sinL + p.y * cosL) / max(0.001, lr * 0.75)
        );
        float nd = length(ep);
        if (nd < 1.0) {
          maxCov = max(maxCov, 1.0 - nd * 0.75);
        }
      }

      if (maxCov > 0.01) {
        float turb = noise(uv * 22.0 + vec2(meta.w * 3.1, uTime * 0.04));
        float shape = smoothstep(0.08, 0.88, maxCov + (turb - 0.5) * 0.18);
        bool isSevere = meta.z > 0.5;
        bool isCold = min(c.y, 1.0 - c.y) < uColdLat;
        float baseOpacity = isSevere ? 0.96 : 0.78;
        float alpha = clamp(shape * density * baseOpacity * 1.25, 0.0, 0.96);
        vec3 stormRim = vec3(0.58, 0.66, 0.84);
        vec3 stormCore = vec3(0.26, 0.24, 0.42);
        vec3 cloudCol = !isSevere
          ? vec3(0.88, 0.92, 0.98)
          : (isCold
              ? mix(vec3(0.60, 0.80, 0.98), vec3(0.90, 0.96, 1.0), shape)
              : mix(stormRim, stormCore, smoothstep(0.18, 0.85, shape)));
        cloudCol *= mix(1.0, 0.82, nightMask);
        color = mix(color, cloudCol, alpha);
      }
    }

    vec4 ui = texture2D(uOverlay, uv);
    color = mix(color, ui.rgb, ui.a);

    gl_FragColor = vec4(color, 1.0);
  }
`;
