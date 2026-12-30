"use strict";
/* Optiquea — données des niveaux, portées fidèlement depuis Levels.swift.
   Convention du cours : axe orienté gauche → droite, distances algébriques,
   objet réel OA < 0, image virtuelle OA' < 0, f' > 0 convergente, f' < 0 divergente,
   1/OA' − 1/OA = 1/f', γ = OA'/OA. Unités : cm, x vers la droite, y vers le haut. */

const V = (x, y) => ({ x, y });
const vAdd = (a, b) => V(a.x + b.x, a.y + b.y);
const vSub = (a, b) => V(a.x - b.x, a.y - b.y);
const vMul = (a, s) => V(a.x * s, a.y * s);
const vLen = (a) => Math.hypot(a.x, a.y);
const vDist = (a, b) => vLen(vSub(a, b));
const vNorm = (a) => { const l = vLen(a); return l > 0 ? V(a.x / l, a.y / l) : V(1, 0); };
function vAngleDeg(a, b) {
  const u = vNorm(a), w = vNorm(b);
  const dot = Math.min(1, Math.max(-1, u.x * w.x + u.y * w.y));
  return Math.acos(dot) * 180 / Math.PI;
}

function lensSpec(x, focal, halfHeight, label, color) {
  return { x, focal, halfHeight, label, color: color || "#111111" };
}
const lensCenter = (l) => V(l.x, 0);
const lensObjectFocus = (l) => V(l.x - l.focal, 0);   // OF = −f'
const lensImageFocus = (l) => V(l.x + l.focal, 0);    // OF' = +f'

function seg(o) {
  return Object.assign({
    endPoint: null, endRadius: 1.6, style: "solid", colorIndex: 0,
    endErrorMessage: "Arrête ce rayon au bon endroit."
  }, o);
}
function question(prompt, options, correctIndex, explanation) {
  return { prompt, options, correctIndex, explanation };
}
function pointLabel(x, y, text, dx, dy) {
  return { position: V(x, y), text, dx: dx || 0, dy: dy === undefined ? 0.9 : dy };
}

/* Fabrique des trois rayons particuliers (lentille unique en x = 0),
   prolongements pointillés inclus quand l'image est virtuelle. */
function threeRays(f, oa, ab, includeFocal) {
  if (includeFocal === undefined) includeFocal = true;
  const lens = lensSpec(0, f, 9, "");
  const b = V(oa, ab);
  const oaPrime = 1 / (1 / f + 1 / oa);
  const gamma = oaPrime / oa;
  const bPrime = V(oaPrime, gamma * ab);
  const parImpact = V(0, ab);
  const virtual = oaPrime < 0;
  const segs = [];

  // 1) Rayon parallèle à l'axe (rouge)
  segs.push(seg({
    id: "par-in", name: "Rayon parallèle — incident",
    anchor: b, direction: V(1, 0),
    minLength: Math.abs(oa) * 0.8, endPoint: parImpact, colorIndex: 0,
    hint1: "Un des rayons particuliers part de B parallèlement à l'axe optique.",
    hint2: "Trace l'horizontale issue de B jusqu'à la lentille.",
    errorMessage: "Ce rayon doit partir de B parallèlement à l'axe optique.",
    endErrorMessage: "Arrête ce rayon sur la lentille."
  }));
  const parEmergentDir = f > 0 ? vSub(lensImageFocus(lens), parImpact)
                               : vSub(parImpact, lensImageFocus(lens));
  segs.push(seg({
    id: "par-out", name: "Rayon parallèle — émergent",
    anchor: parImpact, direction: parEmergentDir,
    minLength: virtual ? 12 : vDist(parImpact, bPrime) * 0.92, colorIndex: 0,
    hint1: f > 0
      ? "Le rayon incident parallèle à l'axe ressort en passant par le foyer image F'."
      : "Le rayon incident parallèle à l'axe ressort comme s'il venait du foyer image F'.",
    hint2: f > 0
      ? "Depuis le point d'impact, vise F' et prolonge au-delà."
      : "Depuis le point d'impact, éloigne-toi de l'axe : le prolongement en arrière passe par F'.",
    errorMessage: f > 0
      ? "Ce rayon émergent doit passer par F'."
      : "Ce rayon émergent doit s'écarter comme s'il venait de F'."
  }));
  if (virtual) {
    segs.push(seg({
      id: "par-virt", name: "Prolongement du rayon parallèle",
      anchor: parImpact, direction: vSub(bPrime, parImpact),
      minLength: vDist(parImpact, bPrime) * 0.85,
      endPoint: bPrime, endRadius: 2.0, style: "dashed", colorIndex: 0,
      hint1: "L'image est virtuelle : on la trouve par les prolongements des rayons émergents, en pointillés.",
      hint2: "Prolonge le rayon émergent en arrière, en pointillés, jusqu'à croiser les autres prolongements.",
      errorMessage: "Ce prolongement doit être dans le prolongement exact du rayon émergent, en arrière.",
      endErrorMessage: "Le prolongement doit s'arrêter au croisement des prolongements : c'est B'."
    }));
  }

  // 2) Rayon par le centre optique O (bleu), non dévié.
  let centreMinLength;
  if (virtual) {
    const s = (10.0 - oa) / (0.0 - oa);
    const farPoint = vAdd(b, vMul(vSub(lensCenter(lens), b), s));
    centreMinLength = vDist(b, farPoint) * 0.92;
  } else {
    centreMinLength = vDist(b, bPrime) * 0.92;
  }
  segs.push(seg({
    id: "centre", name: "Rayon par le centre optique",
    anchor: b, direction: vSub(lensCenter(lens), b),
    minLength: centreMinLength, colorIndex: 1,
    hint1: "Le rayon qui passe par le centre optique O n'est pas dévié.",
    hint2: "Trace la droite de B vers O, et prolonge-la tout droit après la lentille.",
    errorMessage: "Ce rayon doit passer par le centre optique O, sans être dévié."
  }));
  if (virtual && bPrime.x < b.x) {
    segs.push(seg({
      id: "centre-virt", name: "Prolongement du rayon par O",
      anchor: b, direction: vSub(bPrime, b),
      minLength: vDist(b, bPrime) * 0.85,
      endPoint: bPrime, endRadius: 2.0, style: "dashed", colorIndex: 1,
      hint1: "B' est aussi sur la droite BO, mais en arrière de l'objet : prolongement en pointillés.",
      hint2: "Depuis B, prolonge la droite BO en arrière, en pointillés.",
      errorMessage: "Ce prolongement doit rester sur la droite BO, en arrière de B.",
      endErrorMessage: "Le prolongement doit s'arrêter au croisement des prolongements : c'est B'."
    }));
  }

  // 3) Rayon par le foyer objet F (vert), ressort parallèle à l'axe
  if (includeFocal) {
    const foc = lensObjectFocus(lens);
    const t = (0 - b.x) / (foc.x - b.x);
    const focalImpact = V(0, b.y + t * (0 - b.y));
    segs.push(seg({
      id: "foc-in", name: "Rayon par le foyer objet — incident",
      anchor: b, direction: vSub(focalImpact, b),
      minLength: vDist(b, focalImpact) * 0.8,
      endPoint: focalImpact, colorIndex: 2,
      hint1: f > 0
        ? "Le rayon qui passe par le foyer objet F ressort parallèlement à l'axe."
        : "Le rayon qui vise le foyer objet F (de l'autre côté) ressort parallèlement à l'axe.",
      hint2: f > 0
        ? "Depuis B, vise F, puis continue jusqu'à la lentille."
        : "Depuis B, vise F situé après la lentille, et arrête-toi sur la lentille.",
      errorMessage: f > 0
        ? "Ce rayon incident doit passer par le foyer objet F."
        : "Ce rayon incident doit viser le foyer objet F, après la lentille.",
      endErrorMessage: "Arrête ce rayon sur la lentille."
    }));
    segs.push(seg({
      id: "foc-out", name: "Rayon par le foyer objet — émergent",
      anchor: focalImpact, direction: V(1, 0),
      minLength: virtual ? 12 : Math.abs(oaPrime) * 0.92, colorIndex: 2,
      hint1: "Après la lentille, ce rayon ressort parallèlement à l'axe optique.",
      hint2: "Trace l'horizontale depuis le point d'impact, vers la droite.",
      errorMessage: "Ce rayon émergent doit être parallèle à l'axe optique."
    }));
    if (virtual) {
      segs.push(seg({
        id: "foc-virt", name: "Prolongement du rayon par F",
        anchor: focalImpact, direction: vSub(bPrime, focalImpact),
        minLength: vDist(focalImpact, bPrime) * 0.85,
        endPoint: bPrime, endRadius: 2.0, style: "dashed", colorIndex: 2,
        hint1: "Prolonge aussi ce rayon émergent en arrière, en pointillés.",
        hint2: "Depuis le point d'impact, pars en arrière à l'horizontale, en pointillés.",
        errorMessage: "Ce prolongement doit partir en arrière, parallèlement à l'axe.",
        endErrorMessage: "Le prolongement doit s'arrêter au croisement des prolongements : c'est B'."
      }));
    }
  }
  return segs;
}

function standardLabels(f) {
  const lens = lensSpec(0, f, 9, "");
  const of = lensObjectFocus(lens), imf = lensImageFocus(lens);
  return [
    pointLabel(of.x, of.y, "F"),
    pointLabel(imf.x, imf.y, "F'"),
    pointLabel(0, 0, "O", 0.8, -1.4)
  ];
}

const CHAPTERS = [
  "Chapitre 1 — Rayons particuliers",
  "Chapitre 2 — Divergente et infini",
  "Chapitre 3 — Rayon quelconque",
  "Chapitre 4 — Systèmes"
];

function level(o) {
  return Object.assign({ object: null, givenSegments: [], pointLabels: [], focalPlanes: [] }, o);
}
const bounds = (minX, maxX, minY, maxY) => ({ minX, maxX, minY, maxY });
const given = (x1, y1, x2, y2, color, dashed) =>
  ({ from: V(x1, y1), to: V(x2, y2), color: color || "#111111", dashed: !!dashed });

const LEVELS = [];

// 1) Convergente, objet au-delà de 2F : f'=10, OA=-30, AB=4 → OA'=+15, γ=-0,5
LEVELS.push(level({
  id: 1, chapter: CHAPTERS[0], title: "Objet au-delà de 2F",
  statement: "Lentille convergente de distance focale f' = 10 cm. L'objet AB est placé à 30 cm avant la lentille. Construis l'image A'B' avec les trois rayons particuliers issus de B.",
  dataLine: "f' = +10 cm · OA = −30 cm · AB = 4 cm",
  objective: "Tracer les 3 rayons particuliers : parallèle à l'axe, par O, par F.",
  reflex: "Deux rayons suffisent pour trouver B' ; le troisième sert de contrôle.",
  bounds: bounds(-36, 24, -8, 8),
  lenses: [lensSpec(0, 10, 7, "L")],
  object: { x: -30, height: 4 },
  pointLabels: standardLabels(10),
  segments: threeRays(10, -30, 4),
  conclusion: [
    question("Nature de l'image ?", ["Réelle", "Virtuelle"], 0,
      "Les rayons émergents se croisent vraiment après la lentille : image réelle, projetable sur un écran."),
    question("Sens de l'image par rapport à l'objet ?", ["Droite", "Renversée"], 1,
      "B' est sous l'axe alors que B est au-dessus : image renversée (γ < 0)."),
    question("Taille de l'image ?", ["Agrandie", "Même taille", "Réduite"], 2,
      "Objet au-delà de 2F : image entre F' et 2F', réduite. Ici γ = −0,5."),
    question("Position OA' de l'image ?", ["OA' = +10 cm", "OA' = +15 cm", "OA' = +30 cm"], 1,
      "1/OA' = 1/f' + 1/OA = 1/10 − 1/30 = 1/15, donc OA' = +15 cm.")
  ]
}));

// 2) Convergente, objet entre F et 2F : f'=10, OA=-15, AB=3 → OA'=+30, γ=-2
LEVELS.push(level({
  id: 2, chapter: CHAPTERS[0], title: "Objet entre F et 2F",
  statement: "Même lentille convergente f' = 10 cm, mais l'objet AB est maintenant à 15 cm avant la lentille, entre F et 2F. Construis l'image A'B'.",
  dataLine: "f' = +10 cm · OA = −15 cm · AB = 3 cm",
  objective: "Tracer les 3 rayons particuliers jusqu'au croisement des émergents.",
  reflex: "Objet et image échangent leurs rôles : entre F et 2F donne une image au-delà de 2F'.",
  bounds: bounds(-22, 38, -10, 8),
  lenses: [lensSpec(0, 10, 7, "L")],
  object: { x: -15, height: 3 },
  pointLabels: standardLabels(10),
  segments: threeRays(10, -15, 3),
  conclusion: [
    question("Nature de l'image ?", ["Réelle", "Virtuelle"], 0,
      "Les émergents se croisent après la lentille : image réelle."),
    question("Sens de l'image par rapport à l'objet ?", ["Droite", "Renversée"], 1,
      "γ = OA'/OA = 30/(−15) = −2 < 0 : image renversée."),
    question("Taille de l'image ?", ["Agrandie", "Même taille", "Réduite"], 0,
      "|γ| = 2 : image deux fois plus grande que l'objet, c'est le principe du projecteur."),
    question("Grandissement γ ?", ["γ = −0,5", "γ = −1", "γ = −2"], 2,
      "OA' = +30 cm et OA = −15 cm, donc γ = 30/(−15) = −2.")
  ]
}));

// 3) Loupe : f'=10, OA=-6, AB=3 → OA'=-15, γ=+2,5
LEVELS.push(level({
  id: 3, chapter: CHAPTERS[0], title: "La loupe : objet entre F et O",
  statement: "Lentille convergente f' = 10 cm, objet AB à seulement 6 cm avant la lentille, entre F et O. Construis l'image : les rayons émergents divergent, il faudra leurs prolongements en pointillés.",
  dataLine: "f' = +10 cm · OA = −6 cm · AB = 3 cm",
  objective: "Tracer les 3 rayons particuliers ET leurs prolongements en pointillés jusqu'à B'.",
  reflex: "Émergents divergents → image virtuelle, trouvée par les prolongements en arrière.",
  bounds: bounds(-22, 20, -6, 11),
  lenses: [lensSpec(0, 10, 9, "L")],
  object: { x: -6, height: 3 },
  pointLabels: standardLabels(10),
  segments: threeRays(10, -6, 3),
  conclusion: [
    question("Nature de l'image ?", ["Réelle", "Virtuelle"], 1,
      "Seuls les prolongements des émergents se croisent, avant la lentille : image virtuelle, non projetable."),
    question("Sens de l'image par rapport à l'objet ?", ["Droite", "Renversée"], 0,
      "B' est du même côté de l'axe que B : image droite (γ > 0)."),
    question("Taille de l'image ?", ["Agrandie", "Même taille", "Réduite"], 0,
      "γ = +2,5 : image droite et agrandie, la lentille sert de loupe."),
    question("Position OA' de l'image ?", ["OA' = −15 cm", "OA' = −6 cm", "OA' = +15 cm"], 0,
      "1/OA' = 1/10 − 1/6 = −1/15, donc OA' = −15 cm : virtuelle, du côté de l'objet.")
  ]
}));

// 4) Objet en F : f'=10, OA=-10, AB=3 → image à l'infini
(function () {
  const b = V(-10, 3), parImpact = V(0, 3);
  LEVELS.push(level({
    id: 4, chapter: CHAPTERS[0], title: "Objet au foyer F",
    statement: "Lentille convergente f' = 10 cm, objet AB placé exactement au foyer objet F, à 10 cm avant la lentille. Le rayon par F est dégénéré : construis avec les deux autres rayons particuliers et observe les émergents.",
    dataLine: "f' = +10 cm · OA = −10 cm · AB = 3 cm",
    objective: "Tracer le rayon parallèle et le rayon par O, loin après la lentille.",
    reflex: "Objet au foyer objet → image à l'infini, émergents parallèles entre eux.",
    bounds: bounds(-18, 26, -8, 8),
    lenses: [lensSpec(0, 10, 7, "L")],
    object: { x: -10, height: 3 },
    pointLabels: standardLabels(10),
    segments: [
      seg({ id: "par-in", name: "Rayon parallèle — incident", anchor: b, direction: V(1, 0),
        minLength: 8, endPoint: parImpact, colorIndex: 0,
        hint1: "Commence par le rayon issu de B parallèlement à l'axe.",
        hint2: "Trace l'horizontale de B jusqu'à la lentille.",
        errorMessage: "Ce rayon doit partir de B parallèlement à l'axe optique.",
        endErrorMessage: "Arrête ce rayon sur la lentille." }),
      seg({ id: "par-out", name: "Rayon parallèle — émergent", anchor: parImpact, direction: V(10, -3),
        minLength: 16, colorIndex: 0,
        hint1: "Le rayon incident parallèle ressort en passant par F'.",
        hint2: "Depuis le point d'impact, vise F' et prolonge loin au-delà.",
        errorMessage: "Ce rayon émergent doit passer par F'." }),
      seg({ id: "centre", name: "Rayon par le centre optique", anchor: b, direction: V(10, -3),
        minLength: 22, colorIndex: 1,
        hint1: "Le rayon par le centre optique O n'est pas dévié. Compare sa direction à celle de l'autre émergent.",
        hint2: "Trace la droite de B vers O, prolongée tout droit loin après la lentille.",
        errorMessage: "Ce rayon doit passer par le centre optique O, sans être dévié." })
    ],
    conclusion: [
      question("Où se forme l'image ?", ["En F'", "À l'infini", "En 2F'"], 1,
        "Les émergents sont parallèles : ils ne se croisent qu'à l'infini. 1/OA' = 1/10 − 1/10 = 0."),
      question("Les rayons émergents sont…", ["Convergents", "Divergents", "Parallèles entre eux"], 2,
        "C'est le principe du collimateur : un point au foyer donne un faisceau parallèle en sortie.")
    ]
  }));
})();

// 5) Divergente : f'=-10, OA=-20, AB=4 → OA'≈-6,7, γ=+1/3
LEVELS.push(level({
  id: 5, chapter: CHAPTERS[1], title: "Lentille divergente",
  statement: "Lentille divergente de distance focale f' = −10 cm. Objet AB à 20 cm avant la lentille. Attention : pour une divergente, F est après la lentille et F' avant. Construis l'image avec les trois rayons particuliers et leurs prolongements.",
  dataLine: "f' = −10 cm · OA = −20 cm · AB = 4 cm",
  objective: "Tracer les 3 rayons particuliers et les prolongements en pointillés.",
  reflex: "Divergente + objet réel : image toujours virtuelle, droite et réduite, entre F' et O.",
  bounds: bounds(-28, 20, -7, 9),
  lenses: [lensSpec(0, -10, 7, "L")],
  object: { x: -20, height: 4 },
  pointLabels: standardLabels(-10),
  segments: threeRays(-10, -20, 4),
  conclusion: [
    question("Nature de l'image ?", ["Réelle", "Virtuelle"], 1,
      "Les émergents divergent ; leurs prolongements se croisent avant la lentille : image virtuelle."),
    question("Sens de l'image par rapport à l'objet ?", ["Droite", "Renversée"], 0,
      "γ = OA'/OA > 0 : image droite."),
    question("Taille de l'image ?", ["Agrandie", "Même taille", "Réduite"], 2,
      "γ = +1/3 : image trois fois plus petite."),
    question("Position OA' de l'image ?", ["OA' ≈ −6,7 cm", "OA' = −10 cm", "OA' = +20 cm"], 0,
      "1/OA' = −1/10 − 1/20 = −3/20, donc OA' = −20/3 ≈ −6,7 cm, entre F' et O.")
  ]
}));

// 6) Objet à l'infini sur l'axe : f'=10 → image en F'
LEVELS.push(level({
  id: 6, chapter: CHAPTERS[1], title: "Objet à l'infini sur l'axe",
  statement: "Lentille convergente f' = 10 cm. Un objet ponctuel très lointain sur l'axe envoie un faisceau parallèle à l'axe (déjà tracé). Construis les rayons émergents.",
  dataLine: "f' = +10 cm · objet à l'infini sur l'axe",
  objective: "Tracer les 3 rayons émergents depuis leurs points d'impact.",
  reflex: "Objet à l'infini sur l'axe → image au foyer image F'. C'est le réglage d'un appareil photo sur l'infini.",
  bounds: bounds(-30, 20, -7, 7),
  lenses: [lensSpec(0, 10, 6, "L")],
  givenSegments: [given(-26, 3, 0, 3), given(-26, -3, 0, -3), given(-26, 0, 0, 0)],
  pointLabels: standardLabels(10),
  segments: [
    seg({ id: "inf-haut", name: "Émergent du rayon supérieur", anchor: V(0, 3), direction: V(10, -3),
      minLength: 13, colorIndex: 0,
      hint1: "Un faisceau parallèle à l'axe converge au foyer image F'.",
      hint2: "Depuis le point d'impact supérieur, vise F' et prolonge un peu au-delà.",
      errorMessage: "Ce rayon émergent doit passer par F'." }),
    seg({ id: "inf-bas", name: "Émergent du rayon inférieur", anchor: V(0, -3), direction: V(10, 3),
      minLength: 13, colorIndex: 2,
      hint1: "Même règle pour le rayon inférieur : direction F'.",
      hint2: "Depuis le point d'impact inférieur, vise F' et prolonge un peu au-delà.",
      errorMessage: "Ce rayon émergent doit passer par F'." }),
    seg({ id: "inf-axe", name: "Émergent sur l'axe", anchor: V(0, 0), direction: V(1, 0),
      minLength: 13, colorIndex: 1,
      hint1: "Le rayon confondu avec l'axe optique n'est pas dévié.",
      hint2: "Prolonge l'axe tout droit après la lentille, jusqu'à F' et au-delà.",
      errorMessage: "Ce rayon doit rester sur l'axe optique." })
  ],
  conclusion: [
    question("Où se forme l'image ?", ["En F", "En F'", "À l'infini"], 1,
      "OA → −∞ donne 1/OA' = 1/f', donc OA' = f' : image au foyer image."),
    question("Nature de l'image ?", ["Réelle", "Virtuelle"], 0,
      "Les émergents se croisent vraiment en F' : image réelle, projetable sur un capteur placé en F'.")
  ]
}));

// 7) Objet à l'infini sous un angle : f'=10, θ=-15° → image dans le plan focal, y≈-2,7
(function () {
  const theta = -15 * Math.PI / 180;
  const dir = V(Math.cos(theta), Math.sin(theta));
  const impactHaut = V(0, 4);
  const bPrime = V(10, 10 * Math.tan(theta));
  const g1 = vSub(impactHaut, vMul(dir, 24));
  const g2 = vSub(V(0, 0), vMul(dir, 24));
  LEVELS.push(level({
    id: 7, chapter: CHAPTERS[1], title: "Objet à l'infini sous un angle",
    statement: "Lentille convergente f' = 10 cm. Un objet lointain hors d'axe envoie un faisceau parallèle incliné de 15° sous l'axe (déjà tracé). Construis les rayons émergents.",
    dataLine: "f' = +10 cm · faisceau parallèle incliné de −15°",
    objective: "Tracer l'émergent par O, puis celui du rayon supérieur, jusqu'au plan focal image.",
    reflex: "Faisceau parallèle incliné → image dans le plan focal image, du côté opposé à l'inclinaison.",
    bounds: bounds(-28, 20, -8, 11),
    lenses: [lensSpec(0, 10, 7, "L")],
    givenSegments: [
      { from: g1, to: impactHaut, color: "#111111", dashed: false },
      { from: g2, to: V(0, 0), color: "#111111", dashed: false }
    ],
    pointLabels: standardLabels(10),
    focalPlanes: [{ x: 10, label: "plan focal image" }],
    segments: [
      seg({ id: "inf-centre", name: "Émergent par le centre optique", anchor: V(0, 0), direction: dir,
        minLength: 12, colorIndex: 1,
        hint1: "Le rayon qui passe par le centre optique O n'est pas dévié : il garde la direction du faisceau.",
        hint2: "Prolonge tout droit le rayon incident qui arrive en O, jusqu'au plan focal image.",
        errorMessage: "Ce rayon doit prolonger tout droit la direction du faisceau incident." }),
      seg({ id: "inf-haut", name: "Émergent du rayon supérieur", anchor: impactHaut,
        direction: vSub(bPrime, impactHaut),
        minLength: vDist(impactHaut, bPrime) * 0.95, colorIndex: 0,
        hint1: "Tous les rayons d'un faisceau parallèle convergent au même point du plan focal image : celui où arrive le rayon par O.",
        hint2: "Vise le point du plan focal image atteint par le rayon central, et prolonge un peu au-delà.",
        errorMessage: "Ce rayon doit rejoindre le point du plan focal image où arrive le rayon par O." })
    ],
    conclusion: [
      question("Où se forme l'image ?",
        ["En F'", "Dans le plan focal image, sous l'axe", "Dans le plan focal image, au-dessus de l'axe"], 1,
        "Le rayon par O coupe le plan focal image sous l'axe : l'image y est, à y = f'·tanθ ≈ −2,7 cm."),
      question("Position OA' de l'image ?", ["OA' = +10 cm", "OA' = +20 cm", "OA' à l'infini"], 0,
        "Objet à l'infini : l'image est dans le plan focal image, donc OA' = f' = +10 cm, quel que soit l'angle.")
    ]
  }));
})();

// 8) Rayon quelconque : f'=10, OA=-20, AB=4, I=(0,6) → OA'=+20, γ=-1, B'=(20,-4)
(function () {
  const b = V(-20, 4), impact = V(0, 6), outilEnd = V(10, 1), bPrime = V(20, -4);
  LEVELS.push(level({
    id: 8, chapter: CHAPTERS[2], title: "Rayon quelconque et rayon outil",
    statement: "Lentille convergente f' = 10 cm, objet AB à 20 cm. Un rayon quelconque issu de B frappe la lentille au point I, à 6 cm au-dessus de l'axe (déjà tracé). Construis son rayon émergent avec la méthode du rayon outil.",
    dataLine: "f' = +10 cm · OA = −20 cm · AB = 4 cm · I à +6 cm",
    objective: "Tracer le rayon outil par O, puis l'émergent du rayon quelconque.",
    reflex: "Rayon quelconque : la parallèle par O coupe le plan focal image au point par lequel passe l'émergent.",
    bounds: bounds(-26, 28, -8, 10),
    lenses: [lensSpec(0, 10, 8, "L")],
    object: { x: -20, height: 4 },
    givenSegments: [{ from: b, to: impact, color: "#d92b20", dashed: false }],
    pointLabels: standardLabels(10).concat([pointLabel(impact.x, impact.y, "I", 0.9, 0.4)]),
    focalPlanes: [{ x: 10, label: "plan focal image" }],
    segments: [
      seg({ id: "outil", name: "Rayon outil par O", anchor: V(0, 0), direction: vSub(impact, b),
        minLength: 9, endPoint: outilEnd, endRadius: 1.8, colorIndex: 1,
        hint1: "Astuce du rayon outil : trace la parallèle au rayon quelconque qui passe par le centre optique O.",
        hint2: "Depuis O, pars parallèlement au rayon incident donné, jusqu'au plan focal image.",
        errorMessage: "Le rayon outil doit partir de O, parallèlement au rayon incident donné.",
        endErrorMessage: "Arrête le rayon outil sur le plan focal image." }),
      seg({ id: "quelconque-out", name: "Émergent du rayon quelconque", anchor: impact,
        direction: vSub(bPrime, impact),
        minLength: vDist(impact, bPrime) * 0.92, colorIndex: 0,
        hint1: "Le rayon émergent passe par le point où le rayon outil coupe le plan focal image.",
        hint2: "Depuis le point d'impact I, vise ce point du plan focal, puis prolonge jusqu'à croiser l'axe des images.",
        errorMessage: "Ce rayon doit passer par le point du plan focal image atteint par le rayon outil." })
    ],
    conclusion: [
      question("Le rayon émergent passe par…",
        ["F'", "Le point du plan focal image atteint par le rayon outil", "O"], 1,
        "C'est la règle du rayon quelconque : émergent et rayon outil se rejoignent dans le plan focal image."),
      question("Position et grandissement de l'image ?",
        ["OA' = +20 cm, γ = −1", "OA' = +10 cm, γ = −0,5", "OA' = −20 cm, γ = +1"], 0,
        "1/OA' = 1/10 − 1/20 = 1/20, donc OA' = +20 cm et γ = 20/(−20) = −1 : image réelle, renversée, même taille.")
    ]
  }));
})();

// 9) Point dans le plan focal objet : f'=8, B=(-8,4), I=(0,6) → émergents parallèles
(function () {
  const b = V(-8, 4), impact = V(0, 6), parImpact = V(0, 4), dir = V(8, -4);
  LEVELS.push(level({
    id: 9, chapter: CHAPTERS[2], title: "Point dans le plan focal objet",
    statement: "Lentille convergente f' = 8 cm. Le point objet B est dans le plan focal objet, à 4 cm au-dessus de l'axe. Un rayon quelconque issu de B frappe la lentille en I, à 6 cm (déjà tracé). Construis les émergents.",
    dataLine: "f' = +8 cm · B dans le plan focal objet, à +4 cm · I à +6 cm",
    objective: "Tracer le rayon parallèle, le rayon par O, puis l'émergent du rayon quelconque.",
    reflex: "Point dans le plan focal objet → image à l'infini, émergents parallèles dans la direction BO.",
    bounds: bounds(-16, 24, -9, 10),
    lenses: [lensSpec(0, 8, 8, "L")],
    object: { x: -8, height: 4 },
    givenSegments: [{ from: b, to: impact, color: "#0a8a33", dashed: false }],
    pointLabels: standardLabels(8).concat([pointLabel(impact.x, impact.y, "I", 0.9, 0.4)]),
    focalPlanes: [{ x: -8, label: "plan focal objet" }],
    segments: [
      seg({ id: "par-in", name: "Rayon parallèle — incident", anchor: b, direction: V(1, 0),
        minLength: 6.5, endPoint: parImpact, colorIndex: 0,
        hint1: "Commence par le rayon issu de B parallèlement à l'axe.",
        hint2: "Trace l'horizontale de B jusqu'à la lentille.",
        errorMessage: "Ce rayon doit partir de B parallèlement à l'axe optique.",
        endErrorMessage: "Arrête ce rayon sur la lentille." }),
      seg({ id: "par-out", name: "Rayon parallèle — émergent", anchor: parImpact, direction: dir,
        minLength: 13, colorIndex: 0,
        hint1: "Le rayon incident parallèle ressort en passant par F'.",
        hint2: "Depuis le point d'impact, vise F' et prolonge loin au-delà.",
        errorMessage: "Ce rayon émergent doit passer par F'." }),
      seg({ id: "centre", name: "Rayon par le centre optique", anchor: b, direction: dir,
        minLength: 20, colorIndex: 1,
        hint1: "Le rayon par O n'est pas dévié : il donne la direction commune de tous les émergents.",
        hint2: "Trace la droite de B vers O, prolongée tout droit loin après la lentille.",
        errorMessage: "Ce rayon doit passer par le centre optique O, sans être dévié." }),
      seg({ id: "quelconque-out", name: "Émergent du rayon quelconque", anchor: impact, direction: dir,
        minLength: 13, colorIndex: 2,
        hint1: "Point objet dans le plan focal objet : tous les émergents sont parallèles entre eux, dans la direction du rayon par O.",
        hint2: "Depuis I, pars parallèlement au rayon par O.",
        errorMessage: "Ce rayon émergent doit être parallèle au rayon par O." })
    ],
    conclusion: [
      question("Où se forme l'image de B ?",
        ["En F'", "À l'infini, dans une direction inclinée", "Dans le plan focal image"], 1,
        "B est dans le plan focal objet : les émergents sont parallèles, image à l'infini dans la direction BO."),
      question("Les rayons émergents sont…",
        ["Convergents en un point", "Parallèles entre eux", "Divergents depuis F'"], 1,
        "C'est le principe du collimateur incliné, inverse du niveau 7.")
    ]
  }));
})();

// 10) Doublet accolé : f1'=10, f2'=20, OA=-30, AB=3 → OA'≈+8,6, γ≈-0,29, V=15 δ
(function () {
  const b = V(-30, 3), parImpact = V(0, 3), b1 = V(15, -1.5);
  const bPrime = V(60 / 7, -6 / 7);
  LEVELS.push(level({
    id: 10, chapter: CHAPTERS[3], title: "Doublet de lentilles accolées",
    statement: "Deux lentilles convergentes accolées : L1 de f1' = 10 cm et L2 de f2' = 20 cm, même centre optique. Objet AB à 30 cm. Construis d'abord l'image intermédiaire donnée par L1 (pointillés), puis le rayon émergent final du doublet.",
    dataLine: "f1' = +10 cm · f2' = +20 cm · OA = −30 cm · AB = 3 cm",
    objective: "Rayon parallèle, construction intermédiaire par F1', rayon par O, émergent final.",
    reflex: "Lentilles accolées : les vergences s'ajoutent, V = V1 + V2.",
    bounds: bounds(-37, 24, -7, 8),
    lenses: [lensSpec(0, 10, 7.5, "L1"), lensSpec(0, 20, 6, "L2", "#1450c8")],
    object: { x: -30, height: 3 },
    pointLabels: [
      pointLabel(-10, 0, "F1"),
      pointLabel(10, 0, "F1'"),
      pointLabel(0, 0, "O", 0.8, -1.4)
    ],
    segments: [
      seg({ id: "par-in", name: "Rayon parallèle — incident", anchor: b, direction: V(1, 0),
        minLength: 24, endPoint: parImpact, colorIndex: 0,
        hint1: "Commence par le rayon issu de B parallèlement à l'axe, comme pour une lentille unique.",
        hint2: "Trace l'horizontale de B jusqu'au doublet.",
        errorMessage: "Ce rayon doit partir de B parallèlement à l'axe optique.",
        endErrorMessage: "Arrête ce rayon sur le doublet." }),
      seg({ id: "intermediaire", name: "Image intermédiaire par L1 (construction)",
        anchor: parImpact, direction: V(10, -3),
        minLength: vDist(parImpact, b1) * 0.9,
        endPoint: b1, endRadius: 2.0, style: "dashed", colorIndex: 0,
        hint1: "Étape 1 : L1 seule donnerait une image intermédiaire. Le rayon parallèle passerait par F1', en pointillés car ce n'est qu'une construction.",
        hint2: "Depuis le point d'impact, vise F1' (à +10 cm) en pointillés, jusqu'au croisement avec le rayon par O.",
        errorMessage: "Cette construction doit passer par F1', le foyer image de la première lentille.",
        endErrorMessage: "Arrête la construction au croisement avec le rayon par O : c'est l'image intermédiaire B1." }),
      seg({ id: "centre", name: "Rayon par le centre optique", anchor: b, direction: V(30, -3),
        minLength: vDist(b, b1) * 0.92, colorIndex: 1,
        hint1: "Le rayon par le centre optique commun n'est dévié par aucune des deux lentilles.",
        hint2: "Trace la droite de B vers O, prolongée jusqu'à l'image intermédiaire B1 et un peu au-delà.",
        errorMessage: "Ce rayon doit passer par le centre optique O, sans être dévié." }),
      seg({ id: "final", name: "Rayon émergent final du doublet", anchor: parImpact,
        direction: vSub(bPrime, parImpact),
        minLength: vDist(parImpact, bPrime) * 0.95, colorIndex: 2,
        hint1: "Étape 2 : l'image intermédiaire sert d'objet pour L2. Le doublet équivaut à une lentille de focale f'eq ≈ 6,7 cm : le rayon parallèle ressort par le foyer équivalent.",
        hint2: "Depuis le point d'impact, vise le point de l'axe à environ +6,7 cm, puis prolonge jusqu'à croiser le rayon par O.",
        errorMessage: "Ce rayon doit passer par le foyer image du doublet équivalent, vers +6,7 cm." })
    ],
    conclusion: [
      question("Vergence du doublet accolé ?", ["V = 5 δ", "V = 15 δ", "V = 30 δ"], 1,
        "V1 = 1/0,10 = 10 δ et V2 = 1/0,20 = 5 δ ; accolées, V = V1 + V2 = 15 δ, donc f'eq = 1/15 m ≈ 6,7 cm."),
      question("Position OA' de l'image finale ?", ["OA' ≈ +8,6 cm", "OA' = +15 cm", "OA' = +30 cm"], 0,
        "Par le doublet équivalent : 1/OA' = 1/f'eq + 1/OA = 3/20 − 1/30 = 7/60, donc OA' = 60/7 ≈ +8,6 cm. Les +15 cm, c'est l'image intermédiaire."),
      question("Nature, sens et taille de l'image finale ?",
        ["Réelle, renversée, réduite", "Virtuelle, droite, agrandie", "Réelle, droite, réduite"], 0,
        "OA' > 0 et γ = OA'/OA ≈ −0,29 : réelle, renversée, réduite.")
    ]
  }));
})();

// 11) Lunette afocale : objectif f1'=20 en x=0, oculaire f2'=5 en x=25, g=-4
(function () {
  const theta = -10 * Math.PI / 180;
  const dirIn = V(Math.cos(theta), Math.sin(theta));
  const tanTheta = Math.tan(theta);
  const b1 = V(20, 20 * tanTheta);
  const impactHaut = V(0, 6);
  const centreAtOcular = V(25, 25 * tanTheta);
  const slopeHaut = (b1.y - impactHaut.y) / 20.0;
  const hautAtOcular = V(25, impactHaut.y + slopeHaut * 25);
  const dirOut = V(1, -4 * tanTheta);
  const g1 = vSub(V(0, 0), vMul(dirIn, 22));
  const g2 = vSub(impactHaut, vMul(dirIn, 22));
  LEVELS.push(level({
    id: 11, chapter: CHAPTERS[3], title: "Lunette afocale",
    statement: "Lunette astronomique : objectif f1' = 20 cm, oculaire f2' = 5 cm, foyer image de l'objectif confondu avec le foyer objet de l'oculaire. Un faisceau parallèle incliné de 10° arrive sur l'objectif (déjà tracé). Construis la marche des rayons jusqu'à la sortie de l'oculaire.",
    dataLine: "f1' = +20 cm · f2' = +5 cm · faisceau incident incliné de −10°",
    objective: "Traverser l'objectif, passer par le plan focal commun, ressortir de l'oculaire.",
    reflex: "Afocal : faisceau parallèle en entrée → faisceau parallèle en sortie, angle multiplié par −f1'/f2'.",
    bounds: bounds(-26, 42, -10, 12),
    lenses: [lensSpec(0, 20, 8, "objectif"), lensSpec(25, 5, 7, "oculaire")],
    givenSegments: [
      { from: g1, to: V(0, 0), color: "#111111", dashed: false },
      { from: g2, to: impactHaut, color: "#111111", dashed: false }
    ],
    pointLabels: [
      pointLabel(20, 0, "F1' = F2"),
      pointLabel(0, 0, "O1", 0.8, -1.6),
      pointLabel(25, 0, "O2", 0.8, -1.6)
    ],
    focalPlanes: [{ x: 20, label: "plan focal commun" }],
    segments: [
      seg({ id: "centre-obj", name: "Rayon par le centre de l'objectif", anchor: V(0, 0), direction: dirIn,
        minLength: 23, endPoint: centreAtOcular, endRadius: 2.0, colorIndex: 1,
        hint1: "Le rayon par le centre optique de l'objectif n'est pas dévié : il file tout droit vers l'oculaire.",
        hint2: "Prolonge tout droit le rayon incident qui arrive au centre de l'objectif, jusqu'à l'oculaire.",
        errorMessage: "Ce rayon doit prolonger tout droit la direction du faisceau incident.",
        endErrorMessage: "Arrête ce rayon sur l'oculaire." }),
      seg({ id: "haut-obj", name: "Rayon supérieur après l'objectif", anchor: impactHaut,
        direction: vSub(b1, impactHaut),
        minLength: vDist(impactHaut, hautAtOcular) * 0.92,
        endPoint: hautAtOcular, endRadius: 2.0, colorIndex: 0,
        hint1: "L'objectif forme l'image intermédiaire dans son plan focal image, qui est aussi le plan focal objet de l'oculaire : là où arrive le rayon central.",
        hint2: "Depuis le point d'impact supérieur, vise le point du plan focal commun atteint par le rayon central, puis continue jusqu'à l'oculaire.",
        errorMessage: "Ce rayon doit passer par le point du plan focal commun atteint par le rayon central.",
        endErrorMessage: "Arrête ce rayon sur l'oculaire." }),
      seg({ id: "centre-out", name: "Émergent central de l'oculaire", anchor: centreAtOcular, direction: dirOut,
        minLength: 11, colorIndex: 1,
        hint1: "L'image intermédiaire est dans le plan focal objet de l'oculaire : l'émergent repart en faisceau parallèle, incliné dans l'autre sens.",
        hint2: "Depuis l'impact sur l'oculaire, repars en montant : l'angle de sortie est plus grand que l'angle d'entrée.",
        errorMessage: "Ce rayon doit repartir incliné dans le sens opposé au faisceau incident, plus fortement." }),
      seg({ id: "haut-out", name: "Émergent supérieur de l'oculaire", anchor: hautAtOcular, direction: dirOut,
        minLength: 11, colorIndex: 0,
        hint1: "Tous les émergents de l'oculaire sont parallèles entre eux : même direction que l'émergent central.",
        hint2: "Depuis cet impact, pars parallèlement à l'autre rayon émergent.",
        errorMessage: "Ce rayon doit être parallèle à l'autre rayon émergent de l'oculaire." })
    ],
    conclusion: [
      question("Le faisceau de sortie est…",
        ["Parallèle, incliné dans l'autre sens", "Convergent en F2'", "Parallèle, même inclinaison qu'à l'entrée"], 0,
        "Système afocal : parallèle en entrée, parallèle en sortie, mais angle inversé et amplifié."),
      question("Grandissement angulaire g de la lunette ?", ["g = −0,25", "g = −4", "g = +4"], 1,
        "g = −f1'/f2' = −20/5 = −4 : l'angle apparent est multiplié par 4, image renversée.")
    ]
  }));
})();

// 12) Défi type partiel : f'=12, OA=-18, AB=5 → OA'=+36, γ=-2
LEVELS.push(level({
  id: 12, chapter: CHAPTERS[3], title: "Défi type partiel",
  statement: "Énoncé complet, comme au partiel : lentille convergente f' = 12 cm, objet AB de 5 cm placé à 18 cm avant la lentille. Construis l'image avec les trois rayons particuliers, puis donne toutes ses caractéristiques.",
  dataLine: "f' = +12 cm · OA = −18 cm · AB = 5 cm",
  objective: "Construction complète, puis conclusion chiffrée : OA', γ, nature, sens, taille.",
  reflex: "Au partiel : construction à la règle, puis conjugaison et grandissement pour conclure.",
  bounds: bounds(-25, 44, -15, 13),
  lenses: [lensSpec(0, 12, 11.5, "L")],
  object: { x: -18, height: 5 },
  pointLabels: standardLabels(12),
  segments: threeRays(12, -18, 5),
  conclusion: [
    question("Position OA' de l'image ?", ["OA' = +24 cm", "OA' = +36 cm", "OA' = −36 cm"], 1,
      "1/OA' = 1/12 − 1/18 = 1/36, donc OA' = +36 cm."),
    question("Grandissement γ ?", ["γ = −2", "γ = −0,5", "γ = +2"], 0,
      "γ = OA'/OA = 36/(−18) = −2."),
    question("Nature, sens et taille ?",
      ["Réelle, renversée, agrandie", "Réelle, renversée, réduite", "Virtuelle, droite, agrandie"], 0,
      "OA' > 0 : réelle. γ = −2 : renversée et deux fois plus grande, A'B' = 10 cm.")
  ]
}));
