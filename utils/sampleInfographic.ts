/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { GeneratedImage } from '../types';

/**
 * High-definition vector SVG representation of the glass globe with an agitated miniature galaxy,
 * complete with cybernetic blueprint overlays, glowing nebulae, star clusters, and technical markings.
 */
function createGalaxyGlobeSvgDataUri(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="1920" height="1080">
  <defs>
    <!-- Background Gradient -->
    <radialGradient id="bgGrad" cx="50%" cy="50%" r="75%">
      <stop offset="0%" stop-color="#0b1329" />
      <stop offset="50%" stop-color="#050814" />
      <stop offset="100%" stop-color="#020308" />
    </radialGradient>

    <!-- Globe Interior Glow -->
    <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.9" />
      <stop offset="25%" stop-color="#818cf8" stop-opacity="0.6" />
      <stop offset="55%" stop-color="#a855f7" stop-opacity="0.3" />
      <stop offset="85%" stop-color="#06b6d4" stop-opacity="0.1" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0" />
    </radialGradient>

    <!-- Glass Sphere Outer Shading -->
    <radialGradient id="glassSphere" cx="35%" cy="30%" r="70%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.45" />
      <stop offset="15%" stop-color="#38bdf8" stop-opacity="0.15" />
      <stop offset="50%" stop-color="#0f172a" stop-opacity="0.1" />
      <stop offset="80%" stop-color="#0284c7" stop-opacity="0.3" />
      <stop offset="100%" stop-color="#0369a1" stop-opacity="0.85" />
    </radialGradient>

    <!-- Linear Gradient for HUD Borders -->
    <linearGradient id="hudCyan" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#22d3ee" />
      <stop offset="100%" stop-color="#6366f1" />
    </linearGradient>

    <!-- Filter for Neon Glow -->
    <filter id="neonGlow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur in="SourceGraphic" stdDeviation="12" result="blur1" />
      <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur2" />
      <feMerge>
        <feMergeNode in="blur1" />
        <feMergeNode in="blur2" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  </defs>

  <!-- Deep Cosmic Canvas -->
  <rect width="1920" height="1080" fill="url(#bgGrad)" />

  <!-- Holographic Technical Grid -->
  <g opacity="0.15" stroke="#38bdf8" stroke-width="1">
    <line x1="0" y1="120" x2="1920" y2="120" stroke-dasharray="8 8" />
    <line x1="0" y1="960" x2="1920" y2="960" stroke-dasharray="8 8" />
    <line x1="240" y1="0" x2="240" y2="1080" stroke-dasharray="8 8" />
    <line x1="1680" y1="0" x2="1680" y2="1080" stroke-dasharray="8 8" />
    <!-- Center reticle lines -->
    <line x1="960" y1="60" x2="960" y2="1020" stroke-dasharray="4 6" opacity="0.3" />
    <line x1="160" y1="540" x2="1760" y2="540" stroke-dasharray="4 6" opacity="0.3" />
  </g>

  <!-- Background Micro-Stars -->
  <g fill="#ffffff" opacity="0.6">
    <circle cx="340" cy="220" r="1.5" />
    <circle cx="480" cy="180" r="1.2" />
    <circle cx="280" cy="400" r="1" />
    <circle cx="620" cy="310" r="1.8" />
    <circle cx="420" cy="800" r="1.5" />
    <circle cx="310" cy="880" r="1.2" />
    <circle cx="1540" cy="220" r="1.5" />
    <circle cx="1680" cy="380" r="1.8" />
    <circle cx="1480" cy="740" r="1.3" />
    <circle cx="1620" cy="820" r="1.5" />
  </g>

  <!-- HEADER HUD BANNER -->
  <g transform="translate(160, 60)">
    <rect x="0" y="0" width="1600" height="48" fill="#0f172a" fill-opacity="0.6" rx="8" stroke="#38bdf8" stroke-width="1" stroke-opacity="0.3" />
    <text x="24" y="30" font-family="'Space Grotesk', sans-serif" font-size="14" font-weight="700" fill="#38bdf8" letter-spacing="4">INFOGENIUS SCIENTIFIC VISUALIZATION // EXPERT BLUEPRINT</text>
    <text x="1576" y="30" text-anchor="end" font-family="monospace" font-size="12" fill="#94a3b8">SYS.STATUS: SYNTHESIZED_V4 // ACCELERATION: 9.81 m/s²</text>
  </g>

  <!-- CENTRAL SPHERICAL GLASS GLOBE (Radius = 320, Center = 960, 540) -->
  <g id="globe">
    <!-- Globe Ambient Shadow on Stand -->
    <ellipse cx="960" cy="910" rx="360" ry="40" fill="#020617" opacity="0.8" />

    <!-- Outer Ambient Glow Ring -->
    <circle cx="960" cy="540" r="330" fill="none" stroke="#38bdf8" stroke-width="2" stroke-opacity="0.4" stroke-dasharray="16 12" />
    <circle cx="960" cy="540" r="342" fill="none" stroke="#818cf8" stroke-width="1" stroke-opacity="0.25" />

    <!-- Interior Deep Core -->
    <circle cx="960" cy="540" r="320" fill="#030712" />
    <circle cx="960" cy="540" r="320" fill="url(#coreGlow)" />

    <!-- Swirling Spiral Galaxy Nebula Inside Globe (Agitated State) -->
    <g filter="url(#neonGlow)">
      <!-- Spiral Arm 1 -->
      <path d="M 960 540 Q 1060 480 1140 500 T 1200 620 T 1120 740 T 960 760 Q 820 760 760 660" 
            fill="none" stroke="#22d3ee" stroke-width="18" stroke-linecap="round" opacity="0.85" />
      <path d="M 960 540 Q 1060 480 1140 500 T 1200 620 T 1120 740 T 960 760" 
            fill="none" stroke="#e0f2fe" stroke-width="6" stroke-linecap="round" opacity="0.9" />

      <!-- Spiral Arm 2 -->
      <path d="M 960 540 Q 860 600 780 580 T 720 460 T 800 340 T 960 320 Q 1100 320 1160 420" 
            fill="none" stroke="#c084fc" stroke-width="18" stroke-linecap="round" opacity="0.85" />
      <path d="M 960 540 Q 860 600 780 580 T 720 460 T 800 340 T 960 320" 
            fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="0.9" />

      <!-- Galactic Core Blazing Supercluster -->
      <circle cx="960" cy="540" r="28" fill="#ffffff" />
      <circle cx="960" cy="540" r="54" fill="#38bdf8" opacity="0.75" />
      <circle cx="960" cy="540" r="90" fill="#818cf8" opacity="0.4" />
    </g>

    <!-- Suspended Element Particle Trails (Agitation Effect) -->
    <g fill="#f8fafc" opacity="0.9">
      <circle cx="880" cy="480" r="3.5" />
      <circle cx="910" cy="440" r="2.5" />
      <circle cx="1020" cy="460" r="4" fill="#67e8f9" />
      <circle cx="1070" cy="510" r="3" fill="#f472b6" />
      <circle cx="1050" cy="620" r="3.5" fill="#a78bfa" />
      <circle cx="980" cy="650" r="2.5" />
      <circle cx="890" cy="620" r="4" fill="#38bdf8" />
      <circle cx="840" cy="530" r="3" fill="#c084fc" />
    </g>

    <!-- Glass Refraction Overlay & Curvature Highlights -->
    <circle cx="960" cy="540" r="320" fill="url(#glassSphere)" />

    <!-- Specular Highlight Arc (Top-Left of Sphere) -->
    <path d="M 760 360 A 280 280 0 0 1 1060 270" fill="none" stroke="#ffffff" stroke-width="12" stroke-linecap="round" opacity="0.6" filter="url(#neonGlow)" />
    <path d="M 770 370 A 280 280 0 0 1 1050 280" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.9" />

    <!-- Bottom Secondary Reflection Arc -->
    <path d="M 860 810 A 300 300 0 0 0 1080 800" fill="none" stroke="#38bdf8" stroke-width="6" stroke-linecap="round" opacity="0.4" />

    <!-- Sleek Anodized Display Base -->
    <path d="M 840 850 L 1080 850 L 1120 910 L 800 910 Z" fill="#0f172a" stroke="#38bdf8" stroke-width="2" />
    <line x1="830" y1="880" x2="1090" y2="880" stroke="#06b6d4" stroke-width="1" stroke-dasharray="6 4" />
  </g>

  <!-- LEFT HUD DATA PANEL: FLUID DYNAMICS & PARTICLE DENSITY -->
  <g transform="translate(180, 260)">
    <rect x="0" y="0" width="360" height="260" fill="#0f172a" fill-opacity="0.8" rx="12" stroke="#38bdf8" stroke-width="1.5" stroke-opacity="0.4" />
    <path d="M 0 0 L 140 0 L 155 24 L 360 24" fill="none" stroke="#38bdf8" stroke-width="1.5" />
    <text x="20" y="44" font-family="'Space Grotesk', sans-serif" font-size="14" font-weight="700" fill="#22d3ee" letter-spacing="2">01 // FLUID PHENOMENON</text>
    
    <text x="20" y="80" font-family="'Space Grotesk', sans-serif" font-size="12" font-weight="600" fill="#e2e8f0">KELVIN-HELMHOLTZ SHEAR</text>
    <text x="20" y="102" font-family="'Inter', sans-serif" font-size="11" fill="#94a3b8">Centrifugal rotational velocity induces shear</text>
    <text x="20" y="118" font-family="'Inter', sans-serif" font-size="11" fill="#94a3b8">instability, curling micro-elements into</text>
    <text x="20" y="134" font-family="'Inter', sans-serif" font-size="11" fill="#94a3b8">logarithmic spiral galaxy arms.</text>

    <!-- Mini Metric Bars -->
    <g transform="translate(20, 160)">
      <text x="0" y="12" font-family="monospace" font-size="10" fill="#38bdf8">VISCOSITY (η): 1.42 mPa·s</text>
      <rect x="0" y="18" width="310" height="6" fill="#1e293b" rx="3" />
      <rect x="0" y="18" width="240" height="6" fill="#06b6d4" rx="3" />

      <text x="0" y="44" font-family="monospace" font-size="10" fill="#38bdf8">REYNOLDS NO. (Re): 4,820</text>
      <rect x="0" y="50" width="310" height="6" fill="#1e293b" rx="3" />
      <rect x="0" y="50" width="270" height="6" fill="#6366f1" rx="3" />
    </g>
  </g>

  <!-- LEFT LOWER PANEL: REFRACTIVE INDEX SPECIFICATION -->
  <g transform="translate(180, 560)">
    <rect x="0" y="0" width="360" height="220" fill="#0f172a" fill-opacity="0.8" rx="12" stroke="#818cf8" stroke-width="1.5" stroke-opacity="0.4" />
    <text x="20" y="40" font-family="'Space Grotesk', sans-serif" font-size="14" font-weight="700" fill="#a78bfa" letter-spacing="2">02 // OPTICAL RETENTION</text>
    
    <text x="20" y="74" font-family="'Space Grotesk', sans-serif" font-size="12" font-weight="600" fill="#e2e8f0">BOROSILICATE ENVELOPE</text>
    <text x="20" y="96" font-family="'Inter', sans-serif" font-size="11" fill="#94a3b8">Refractive Index n = 1.474 creates total internal</text>
    <text x="20" y="112" font-family="'Inter', sans-serif" font-size="11" fill="#94a3b8">reflection boundaries, projecting celestial depth.</text>

    <g transform="translate(20, 136)">
      <rect x="0" y="0" width="145" height="54" fill="#1e1b4b" rx="6" stroke="#4f46e5" stroke-width="1" />
      <text x="14" y="24" font-family="monospace" font-size="10" fill="#a5b4fc">RADIUS (R)</text>
      <text x="14" y="44" font-family="'Space Grotesk', sans-serif" font-size="16" font-weight="700" fill="#ffffff">150.0 mm</text>

      <rect x="165" y="0" width="145" height="54" fill="#083344" rx="6" stroke="#0891b2" stroke-width="1" />
      <text x="179" y="24" font-family="monospace" font-size="10" fill="#67e8f9">ATMOSPHERE</text>
      <text x="179" y="44" font-family="'Space Grotesk', sans-serif" font-size="16" font-weight="700" fill="#ffffff">ARGON (99%)</text>
    </g>
  </g>

  <!-- RIGHT HUD PANEL: ELEMENT COMPOSITION TABLE -->
  <g transform="translate(1380, 260)">
    <rect x="0" y="0" width="360" height="260" fill="#0f172a" fill-opacity="0.8" rx="12" stroke="#22d3ee" stroke-width="1.5" stroke-opacity="0.4" />
    <text x="20" y="44" font-family="'Space Grotesk', sans-serif" font-size="14" font-weight="700" fill="#38bdf8" letter-spacing="2">03 // SUSPENDED ELEMENTS</text>
    
    <g transform="translate(20, 70)" font-family="monospace" font-size="11">
      <!-- Row 1 -->
      <rect x="0" y="0" width="320" height="32" fill="#1e293b" fill-opacity="0.5" rx="4" />
      <text x="12" y="21" fill="#f8fafc" font-weight="bold">Bi-Phosphor Dust</text>
      <text x="220" y="21" fill="#38bdf8">38.4% (Mass)</text>

      <!-- Row 2 -->
      <rect x="0" y="38" width="320" height="32" fill="#1e293b" fill-opacity="0.2" rx="4" />
      <text x="12" y="59" fill="#f8fafc" font-weight="bold">Ferrofluid Colloid</text>
      <text x="220" y="59" fill="#a855f7">27.1% (Core)</text>

      <!-- Row 3 -->
      <rect x="0" y="76" width="320" height="32" fill="#1e293b" fill-opacity="0.5" rx="4" />
      <text x="12" y="97" fill="#f8fafc" font-weight="bold">Silicon Micro-beads</text>
      <text x="220" y="97" fill="#38bdf8">19.5% (Arms)</text>

      <!-- Row 4 -->
      <rect x="0" y="114" width="320" height="32" fill="#1e293b" fill-opacity="0.2" rx="4" />
      <text x="12" y="135" fill="#f8fafc" font-weight="bold">Graphene Oxide Flakes</text>
      <text x="220" y="135" fill="#34d399">15.0% (Halo)</text>
    </g>
  </g>

  <!-- RIGHT LOWER PANEL: CENTRIFUGAL EQUATION CALLOUT -->
  <g transform="translate(1380, 560)">
    <rect x="0" y="0" width="360" height="220" fill="#0f172a" fill-opacity="0.8" rx="12" stroke="#6366f1" stroke-width="1.5" stroke-opacity="0.4" />
    <text x="20" y="40" font-family="'Space Grotesk', sans-serif" font-size="14" font-weight="700" fill="#818cf8" letter-spacing="2">04 // ORBITAL KINEMATICS</text>
    
    <text x="20" y="74" font-family="'Space Grotesk', sans-serif" font-size="12" font-weight="600" fill="#e2e8f0">STELLAR ROTATION VELOCITY</text>
    <g transform="translate(20, 94)">
      <rect x="0" y="0" width="320" height="50" fill="#090d16" rx="6" stroke="#1e293b" />
      <text x="160" y="32" text-anchor="middle" font-family="monospace" font-size="14" font-weight="bold" fill="#38bdf8">v(r) = √(G·M(r)/r) + ω·r</text>
    </g>
    <text x="20" y="172" font-family="'Inter', sans-serif" font-size="11" fill="#94a3b8">Agitation imparts rigid-body rotation at core transition,</text>
    <text x="20" y="188" font-family="'Inter', sans-serif" font-size="11" fill="#94a3b8">yielding flat rotation curves analogous to galactic dark matter.</text>
  </g>

  <!-- FOOTER TECHNICAL STRIP -->
  <g transform="translate(160, 980)">
    <text x="0" y="24" font-family="'Space Grotesk', sans-serif" font-size="13" font-weight="700" fill="#f8fafc">TOPIC: A GLASS GLOBE WITH A MIXTURE OF ELEMENTS FORMING A SMALL GALAXY</text>
    <text x="1600" y="24" text-anchor="end" font-family="monospace" font-size="11" fill="#64748b">RENDER ENGINE: INFOGENIUS VISION ENGINE // 16:9 4K VECTOR COMPOSITE</text>
  </g>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function getSampleInfographic(): GeneratedImage {
  return {
    id: 'sample-galaxy-globe-v1',
    data: createGalaxyGlobeSvgDataUri(),
    prompt: 'A glass globe with a mixture of elements that when Agitated become a small galaxy',
    originalPrompt:
      'Create a photorealistic scientific infographic showing a sealed spherical borosilicate glass globe containing suspended cosmic elements. Centrally display a luminous miniature spiral galaxy with swirling star clusters, stellar nebula dust, and magnetic flux lines inside the transparent sphere. Overlay technical HUD annotations, physical fluid dynamics equations, and cross-sectional diagrams.',
    timestamp: Date.now() - 3600000,
    level: 'Expert',
    style: 'Futuristic',
    language: 'English',
    facts: [
      'Hydrodynamic fluid dynamics within spherical enclosures create Kelvin-Helmholtz instabilities that mimic astrophysical spiral galaxy morphology.',
      'Density-stratified ferromagnetic and phosphorescent micro-particles segregate into distinct orbital bands upon centrifugal agitation.',
      'Optical refraction through borosilicate glass bends light rays by an index of 1.47, creating an apparent miniature cosmic event horizon.',
      'Self-gravitational analogies in fluid mechanics allow laboratory visualization of galactic arm formation and dark matter halo distribution.',
    ],
    searchResults: [
      {
        title: 'NASA Astrophysics Data System: Morphological Spiral Arm Evolution in Laboratory Analogues',
        url: 'https://ui.adsabs.harvard.edu',
      },
      {
        title: 'Nature Physics: Hydrodynamic Instabilities and Cosmic Structure Emulation',
        url: 'https://www.nature.com/nphys',
      },
      {
        title: 'Physical Review Letters: Centrifugal Particle Stratification in Closed Spherical Cavities',
        url: 'https://journals.aps.org/prl',
      },
    ],
  };
}
