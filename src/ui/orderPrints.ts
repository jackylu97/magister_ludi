// Two printing blocks per illustration. The landscape fills the aperture,
// the central emblem keeps its own proportions even on a narrow chair.
const pigments: Record<string, string[]> = {
  // sky, light, far hill, near hill, darkest ink, accent
  ember: ['#e26945', '#ffe5a0', '#bd4037', '#77303a', '#361e35', '#f7ac51'],
  wheat: ['#f6b44e', '#fff0be', '#df752f', '#aa4125', '#59263a', '#ffda68'],
  lake: ['#62b7b6', '#ffefb4', '#3a8d91', '#225e72', '#192e51', '#fb9950'],
  denim: ['#527fbe', '#fff1c3', '#365894', '#263963', '#1b203e', '#f7ae51'],
  indigo: ['#36376e', '#ffe6a2', '#564686', '#2a2754', '#191638', '#f68256'],
  vine: ['#95ba72', '#fff1b5', '#5e9769', '#2d7066', '#143f4b', '#f69546'],
  clay: ['#ef9d77', '#fff0ba', '#db6153', '#953347', '#43223d', '#ffca62'],
};
// Dusky colour separations for the tarot prints. These are scenery inks.
// The broad border outside the scene always carries the Order's type.
const twilight: Record<string, string[]> = {
  ember: ['#763344', '#f4dda4', '#bd6243', '#712f36', '#271d32', '#e5994e'],
  wheat: ['#58405b', '#f6d998', '#c4733e', '#784438', '#322032', '#dc9d58'],
  lake: ['#17505c', '#f1dfaf', '#40847e', '#1e5162', '#111d37', '#d9954d'],
  denim: ['#213460', '#f1d79b', '#45648a', '#273961', '#121b34', '#da8e4b'],
  indigo: ['#252044', '#f0d395', '#5f4979', '#383158', '#17152f', '#d5794b'],
  vine: ['#345654', '#f3deab', '#829064', '#406659', '#172939', '#cd7842'],
  clay: ['#623858', '#f4d697', '#c25f50', '#73374d', '#2c1b33', '#e1a463'],
};
const subjects: Record<string, string[]> = {
  // Family engravings for people still awaiting their portrait.
  basho: ['vine', 'quill', 'water'],
  sorJuana: ['indigo', 'codex', 'stars'],
  vaucanson: ['denim', 'armillary', 'valley'],
  gustavusAdolphus: ['ember', 'blades', 'crags'],
  theDirectorateOfArms: ['denim', 'armillary', 'stars'],
  theHouseOfWorship: ['clay', 'dome', 'valley'],
  combinedArms: ['ember', 'blades', 'crags'],
  empireWithoutEnd: ['vine', 'keep', 'fields'],
  theMountainTerraces: ['wheat', 'grain', 'crags'],
  theOfficeOfWorks: ['denim', 'scales', 'water'],
  thePsalter: ['indigo', 'codex', 'stars'],
  dominionClearTheFrontier: ['ember', 'banner', 'crags'],
  commissionTheTradeMission: ['lake', 'scales', 'water'],
  theBrickKilns: ['wheat', 'arches', 'valley'],
  theTemenos: ['indigo', 'temple', 'stars'],
  theRemovalToXianyang: ['clay', 'road', 'valley'],
  theHospitium: ['lake', 'book', 'stars'],
  theOldAcademy: ['denim', 'book', 'stars'],
  commissionTheStateChurch: ['clay', 'temple', 'valley'],
  theTownWatch: ['indigo', 'keep', 'valley'],
  expansionistTheWaterworks: ['lake', 'arches', 'water'],
  holyCity: ['vine', 'temple', 'valley'],
  // The archive also holds one-of-a-kind buildings without a wonder painting.
  hallOfDeeds: ['wheat', 'temple', 'crags'],
  bourse: ['wheat', 'scales', 'valley'],
  aldinePress: ['denim', 'scroll', 'valley'],
  theBookOfFires: ['ember', 'book', 'crags'],
  theAlembic: ['lake', 'pitcher', 'stars'],
  theBrazenHead: ['indigo', 'sun', 'stars'],
  heroicEpic: ['clay', 'quill', 'garland'],
  greatArchive: ['indigo', 'book', 'valley'],
  vigilOfArms: ['indigo', 'banner', 'stars'],
  omenReading: ['denim', 'beacon', 'stars'],
  theGiftOfTheRiver: ['lake', 'pitcher', 'water'],
  theForbiddenSilks: ['clay', 'moth', 'stars'],
  theJinshi: ['denim', 'scroll', 'crags'],
  scutage: ['ember', 'scales', 'valley'],
  theHydraulicEmpire: ['lake', 'arches', 'water'],
  theMarchmen: ['ember', 'banner', 'crags'],
  thePublicPeace: ['wheat', 'dove', 'valley'],
  commonFestivals: ['lake', 'cup', 'garland'],
  theHorrea: ['clay', 'temple', 'valley'],
  theEncyclopedia: ['denim', 'book', 'stars'],
  theFarmingGarrisons: ['vine', 'keep', 'fields'],
  localClerks: ['denim', 'quill', 'valley'],
  theCommonRoad: ['clay', 'road', 'valley'],
  theSeedGrain: ['wheat', 'grain', 'fields'],
  theTempleBaths: ['lake', 'arches', 'water'],
  theHonouredDead: ['indigo', 'temple', 'stars'],
  thePrinceBishops: ['indigo', 'keep', 'crags'],
  theCharteredMetropolis: ['ember', 'arches', 'valley'],
  boughtAndPaidFor: ['indigo', 'scales', 'stars'],
  thePhilosophersPeaks: ['lake', 'beacon', 'crags'],
  theAgeOfImprovement: ['wheat', 'sun', 'fields'],
  theWaterBoards: ['denim', 'arches', 'water'],
  theRegimentalSchools: ['ember', 'book', 'crags', 'codex'],
  theJourneymen: ['vine', 'road', 'crags'],
  dominionTheCastellans: ['ember', 'keep', 'valley'],
  theMountainSluices: ['lake', 'keep', 'crags'],
  theNamingFeasts: ['clay', 'cup', 'garland'],
  oldWorkings: ['wheat', 'beacon', 'crags'],
  theSurveyorsCharter: ['lake', 'road', 'crags'],
  theVigilOfArms: ['indigo', 'banner', 'stars'],
  thePrintersCharter: ['ember', 'quill', 'stars'],
  numidianCavalryCharter: ['wheat', 'banner', 'valley'],
  theMeasureOfTheLand: ['vine', 'scales', 'fields'],
  theKeeps: ['denim', 'keep', 'valley'],
  theGrandRetrospective: ['lake', 'book', 'stars'],
  theGreenLion: ['vine', 'sun', 'stars'],
  theBookOfSecrets: ['indigo', 'book', 'stars'],
  theTheatreOfTheWorld: ['clay', 'arches', 'garland'],
  theBlackSun: ['ember', 'sun', 'stars'],
  thePeacocksTail: ['lake', 'quill', 'stars'],
  theEmeraldTablet: ['vine', 'book', 'stars'],
  theRoyalArt: ['indigo', 'cup', 'stars'],
  theEmperorsAlchemists: ['denim', 'scales', 'stars'],
  solveEtCoagula: ['indigo', 'beacon', 'water'],
};
const repeat = (count: number, draw: (index: number) => string) =>
  Array.from({ length: count }, (_, i) => draw(i)).join('');
const path = (d: string, fill: string) => '<path d="' + d + '" fill="' + fill + '"/>';
const circle = (x: number, y: number, r: number, fill: string) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"/>';
const line = (d: string, stroke: string, width = 1) =>
  '<path fill="none" d="' + d + '" stroke="' + stroke + '" stroke-width="' + width + '"/>';
const move = (x: number, y: number, scale: number, art: string) =>
  '<g transform="translate(' + x + ' ' + y + ') scale(' + scale + ')">' + art + '</g>';
const star = (x: number, y: number, r: number, color: string) =>
  move(x, y, r / 10, path('M0 -12 2 -2 9 0 2 2 0 12 -2 2 -9 0 -2 -2Z', color));
const svg = (art: string, box: string, fit: string) =>
  'url("data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' +
      box +
      '" preserveAspectRatio="' +
      fit +
      '">' +
      art +
      '</svg>',
  ) +
  '")';

function landscape(
  style: string,
  [sky, light, far, near, ink, accent]: string[],
  tarot: boolean,
  rarity: string,
) {
  const engraved = tarot && rarity === 'rare';
  const cypress = (x: number, y: number, s: number) =>
    move(x, y, s, path('M-1 0v-7C-12 -9-5 -46 0 -61 5 -44 11 -14 2 -7V0Z', ink));
  let skyMarks = style === 'stars' ? '' : line('M22 50h33m-24 -4h33m92 21h45M4 71h25', light, 1.4);
  for (const [x, y, s] of [
    [21, 21, 4],
    [41, 69, 4],
    [79, 14, 2],
    [188, 31, 4],
    [201, 61, 2],
    [174, 84, 5],
    [57, 35, 3],
  ]) {
    skyMarks += star(x, y, s, light);
  }
  if (style === 'garland') {
    skyMarks += line('M-2 3Q58 57 112 2Q173 60 222 8', ink, 1.6);
    skyMarks += repeat(16, (i) => {
      const t = ((i % 8) + 0.5) / 8;
      return move(
        (i < 8 ? 0 : 110) + 110 * t,
        4 + 105 * t * (1 - t),
        1,
        path('M-6 -1 6 -1 1 14Z', [light, accent, near][i % 3]),
      );
    });
  }
  const horizon =
    style === 'crags'
      ? path('M0 59 15 41 30 57 58 25 103 92 137 75 161 42 182 60 195 35 220 54V170H0Z', far) +
        path(
          'M29 57 58 25 45 69 72 49 102 93 0 121 0 65 14 43 11 60ZM151 78 195 35 190 61 211 48 220 56V120Z',
          near,
        )
      : path('M0 64 Q40 57 92 91 T220 69V170H0Z', far) + path('M0 111Q57 109 123 89 T220 68V170H0Z', near);
  let ground = path('M0 89Q34 94 95 124 172 85 220 96V170H0Z', ink);
  if (style === 'water')
    ground =
      path('M0 104H220V170H0Z', ink) +
      repeat(5, (i) =>
        line('M' + (13 + (i % 2) * 17) + ' ' + (113 + i * 10) + 'h38m12 0h77m18 0h21', i % 2 ? near : sky, 3),
      );
  else if (style === 'fields')
    ground += path(
      'M0 117 96 129 0 149ZM49 170 111 129 87 170ZM160 170 129 127 204 170ZM220 147 142 124 220 106Z',
      far,
    );
  else if (style !== 'stars')
    ground +=
      cypress(16, 114, 1.03) + cypress(30, 120, 0.69) + cypress(190, 117, 0.82) + cypress(204, 108, 1.22);
  const scatter = repeat(rarity === 'common' ? 8 : 23, (i) =>
    circle((i * 79 + 6) % 220, 131 + ((i * 23) % 39), i % 3 ? 0.8 : 1.4, i % 2 ? accent : light),
  );
  const skyPrint = engraved
    ? '<defs><pattern id="cut" width="5" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(26)">' +
      line('M0 0V6', ink, 1.6) +
      '</pattern></defs>' +
      '<g opacity=".6">' +
      repeat(28, (i) => circle(8 + ((i * 61) % 205), 4 + ((i * 37) % 80), i % 3 ? 0.72 : 1.1, light)) +
      line('M0 40Q43 41 72 0M220 40Q177 41 148 0M0 47Q50 45 80 0M220 47Q170 45 140 0', accent, 0.8) +
      '</g>'
    : '';
  const cut = engraved
    ? '<g opacity=".34">' + horizon.replace(/fill="#[0-9a-f]+"/g, 'fill="url(#cut)"') + '</g>'
    : '';
  return svg(
    path('M0 0H220V170H0Z', sky) + skyPrint + skyMarks + horizon + cut + ground + scatter,
    '0 0 220 170',
    'none',
  );
}

// Compass engraved behind the emblem. It belongs to the fixed-aspect
// foreground block so the circles stay true as the picture contracts.
function aureole(subject: string, light: string, accent: string) {
  const many = ['dove', 'scales', 'pitcher', 'quill', 'beacon'].includes(subject);
  const count = many ? 48 : 32;
  const halo = repeat(count, (i) => {
    const tip = i % 4 === 0 ? 4 : i % 2 === 0 ? 9 : 14;
    const mark = i % 4 === 0 ? path('M79 21 80 3 81 21Z', light) : line('M80 21V' + tip, light, 0.8);
    return '<g transform="rotate(' + (360 * i) / count + ' 80 73)">' + mark + '</g>';
  });
  return (
    '<g opacity=".63">' +
    halo +
    '<g fill="none" stroke="' +
    accent +
    '"><circle cx="80" cy="73" r="48"/><circle cx="80" cy="73" r="51" stroke-dasharray="1 3"/></g></g>'
  );
}

// A small set of carved silhouettes, shared by subjects across the decks.
function emblem(
  subject: string,
  [, light, far, near, ink, accent]: string[],
  tarot: boolean,
  rarity: string,
) {
  const rays = repeat(
    24,
    (i) =>
      '<g transform="rotate(' +
      i * 15 +
      ' 80 72)">' +
      path('M79 30 80 ' + (i % 3 ? 21 : 11) + ' 81 30Z', light) +
      '</g>',
  );
  const stalk =
    path('M-1 0 -1 -72 1 -72 1 0Z M0 -65Q-12 -76 0 -91Q12 -76 0 -65', light) +
    repeat(4, (i) =>
      move(0, -18 - i * 12, 1, path('M0 0Q-13 0 -14 -17Q-1 -13 0 0Q14 0 14 -17Q2 -13 0 0', light)),
    );
  const arch =
    path('M-23 0V-73H23V0H14V-29Q14 -59 0 -60Q-14 -59 -14 -29V0Z', light) +
    path('M-21 0V-70H-15V0ZM12 -47Q5 -64 -6 -59Q9 -67 17 -47L17 0H12Z', accent);
  const tower =
    path('M-15 0 -13 -43H-17V-58H-10V-51H-3V-58H3V-51H10V-58H17V-43H13L15 0Z', light) +
    path('M4 0V-43H13L15 0Z', accent) +
    path('M-6 -33H-2V-21H-6Z', ink);
  const disk = rays + circle(80, 72, 36, light) + circle(80, 72, 29, accent) + star(80, 72, 19, ink);
  const art: Record<string, () => string> = {
    armillary: () =>
      path('M77 106h6l5 24H72Z M55 131h50l8 7H47Z', light) +
      '<g transform="rotate(-24 80 66)" fill="none" stroke="' +
      light +
      '" stroke-width="4">' +
      '<circle cx="80" cy="66" r="48"/><ellipse cx="80" cy="66" rx="23" ry="48"/>' +
      '<ellipse cx="80" cy="66" rx="55" ry="14" stroke="' +
      accent +
      '"/>' +
      '<path d="M80 7v118"/></g>' +
      circle(80, 66, 14, ink) +
      star(80, 66, 11, light),
    dome: () =>
      path('M23 126h114v8H23Z M34 76h92v49H34Z M30 70h100v7H30Z', light) +
      path('M39 70C39 40 74 38 80 17C86 38 121 40 121 70Z', accent) +
      path('M63 69Q61 47 80 21Q99 47 97 69Z', light) +
      star(80, 14, 9, light) +
      repeat(3, (i) => move(51 + i * 29, 124, 1, path('M-9 0V-23Q-9 -33 0 -40Q9 -33 9 -23V0Z', ink))),
    blades: () =>
      repeat(
        2,
        (i) =>
          '<g transform="rotate(' +
          (i ? 41 : -41) +
          ' 80 84)">' +
          path('M77 99H83V140H77Z', accent) +
          circle(80, 140, 6, light) +
          path('M80 3L90 28L87 107H73L70 28Z', light) +
          path('M80 13L89 29L86 105H80Z', accent) +
          path('M54 101Q80 108 106 101L103 113H57Z', light) +
          star(80, 108, 8, ink) +
          '</g>',
      ),
    pitcher: () =>
      line('M88 49Q110 15 128 41T96 93', light, 7) +
      path(
        'M47 32Q49 46 56 51C60 66 21 64 31 105Q41 127 72 128Q103 127 112 101C119 65 79 69 85 51L93 32Z',
        light,
      ) +
      path('M55 46H87L85 51H56Z M30 87Q72 97 113 87V99Q72 110 30 99Z M47 121H97L87 128H56Z', near) +
      line('M38 30H95M47 131H94', accent, 6) +
      star(72, 83, 15, ink) +
      line('M6 135Q26 129 46 135T86 135T126 135T166 135', light, 2),
    moth: () =>
      repeat(
        2,
        (i) =>
          '<g transform="translate(80 78) scale(' +
          (i ? -1 : 1) +
          ' 1)">' +
          path('M0 0Q16 -33 65 -51Q76 -10 40 8C59 21 55 48 30 53Q14 45 0 9Z', light) +
          path('M7 3Q34 -31 60 -40Q55 -2 7 3M12 12Q44 3 42 40Q19 40 12 12', near) +
          line('M4 0 60 -42M9 8 34 38M0 -4Q6 -39 22 -41', accent, 2) +
          star(41, -17, 9, light) +
          circle(30, 25, 5, accent) +
          '</g>',
      ) +
      path('M80 58Q95 75 80 118Q65 75 80 58', accent) +
      star(80, 30, 12, light),
    scroll: () =>
      path('M26 36H123Q143 36 134 54H114V125H34Q13 125 23 105H39V51Q39 37 26 36', light) +
      path('M42 43H125Q113 44 113 53V106H42Z', accent) +
      path('M48 49H106V101H48Z', light) +
      line('M54 61H94M54 71H99M54 81H88M54 91H78M29 110H107', near, 2) +
      path('M89 96L83 137 98 127 115 137 109 96Z', near) +
      circle(99, 95, 18, ink) +
      star(99, 95, 12, light),
    sun: () => disk,
    grain: () =>
      circle(80, 71, 54, far) +
      move(80, 133, 1.23, stalk) +
      '<g transform="rotate(28 81 136)">' +
      move(100, 137, 0.93, stalk) +
      '</g><g transform="rotate(-28 79 136)">' +
      move(60, 137, 0.93, stalk) +
      '</g>',
    banner: () =>
      circle(114, 32, 18, light) +
      path('M46 43Q63 17 99 39T151 31L137 58 153 76Q127 99 98 81T46 89Z', ink) +
      path('M50 45Q74 26 97 45T140 45L130 60 145 75Q119 85 96 72T50 84Z', accent) +
      path('M41 134V30L37 29 43 12 50 29 46 30V134Z', light) +
      star(79, 56, 15, light) +
      path('M17 138Q43 110 88 130T145 139H17Z', ink),
    dove: () =>
      path(
        'M14 88 52 79Q44 66 44 43L65 64Q60 44 72 21Q80 54 102 62Q121 42 133 61L149 64 133 68Q110 112 62 96L36 121 20 116 34 99Z',
        light,
      ) +
      path('M51 79Q83 98 106 73Q87 103 55 90Z', accent) +
      circle(124, 60, 2, ink) +
      line('M140 56Q135 79 112 93', near, 2) +
      path(
        'M135 71Q147 60 150 65Q146 74 135 71M126 83Q138 77 141 82Q135 90 126 83M126 83Q116 77 122 71Q127 71 126 83',
        near,
      ),
    cup: () =>
      path('M39 56H121Q116 93 85 97V116L106 124V130H54V124L75 116V97Q44 93 39 56', light) +
      line('M44 65H25Q26 89 60 88M115 65H136Q137 89 101 88', light, 5) +
      path('M48 66H112Q80 116 48 66', accent) +
      star(80, 74, 11, ink) +
      star(80, 34, 13, light) +
      star(103, 44, 6, light) +
      star(55, 37, 5, light),
    temple: () =>
      path('M20 66 80 29 140 66Z M28 69H132V77H28ZM27 118H133V125H27ZM17 127H143V135H17Z', light) +
      path('M39 61 80 36 121 61Z M32 77H128V118H32Z', near) +
      star(80, 51, 9, light) +
      repeat(5, (i) => path('M' + (32 + i * 21) + ' 77h11v41h-11Z', light)),
    keep: () =>
      path('M32 77H128V126H32Z', accent) +
      move(80, 107, 1.32, tower) +
      move(35, 131, 0.88, tower) +
      move(125, 131, 0.88, tower) +
      path('M67 132V115Q80 87 93 115V132Z', ink) +
      line('M80 34V11', ink, 2) +
      path('M81 11 113 18 81 27Z', accent),
    codex: () =>
      path('M38 34Q38 25 49 25H120V125H49Q38 125 38 115Z', accent) +
      path('M39 112Q42 107 48 107H117V123H48Q39 123 39 115Z', light) +
      line('M45 113H117M46 118H117', near, 1) +
      path('M90 114H104V142L97 136L90 142Z', far) +
      path('M51 25H120V107H51Z', light) +
      path('M56 30H115V102H56Z', near) +
      path('M56 30H71L56 45Z M115 30V45L100 30Z M56 102V87L71 102Z M115 102H100L115 87Z', accent) +
      circle(85, 66, 19, accent) +
      circle(85, 66, 15, ink) +
      star(85, 66, 16, light) +
      line('M38 39H51M38 43H51M38 88H51M38 92H51', ink, 1.5) +
      star(28, 66, 8, light) +
      star(134, 66, 8, light),
    book: () =>
      star(80, 36, 19, light) +
      star(55, 45, 6, accent) +
      star(113, 33, 8, light) +
      path('M14 61Q37 54 80 76Q119 54 146 61V122Q113 118 80 134Q41 119 14 122Z', ink) +
      path('M21 55Q51 54 78 73V125Q51 107 21 111ZM139 55Q109 54 82 73V125Q109 107 139 111Z', light) +
      repeat(4, (i) =>
        line('M31 ' + (68 + i * 9) + 'q20 0 37 11M129 ' + (68 + i * 9) + 'q-20 0 -37 11', near, 2),
      ) +
      path('M98 78 107 74V128L103 123 98 131Z', accent),
    quill: () =>
      path('M49 113 63 78 66 90 67 67Q79 37 137 17L125 50 103 67 119 62 101 83 85 88 92 91Z', light) +
      line('M40 130Q82 70 122 32', ink, 3) +
      path('M30 106H55V113Q70 119 64 139H23Q18 119 30 113Z', near) +
      line('M30 106H55V113Q70 119 64 139H23Q18 119 30 113Z', light, 2.6) +
      path('M29 108H56V113H29ZM32 119H37V133H32Z', accent) +
      star(49, 43, 10, light),
    arches: () =>
      repeat(3, (i) => move(36 + 44 * i, 121, 1, arch)) +
      path('M9 38H151V46H9ZM14 127H70V130H14ZM55 135H135V138H55Z', light),
    road: () =>
      circle(119, 38, 19, light) +
      path('M90 74Q184 77 98 92T140 115Q82 132 118 160H25Q22 135 109 117Q6 106 88 90T90 74Z', light) +
      move(75, 76, 0.58, tower),
    beacon: () =>
      path('M58 130 69 70H91L104 130Z M61 62H99V72H61Z', light) +
      path('M75 130V78H87L98 130Z', accent) +
      star(80, 36, 21, light),
    scales: () =>
      line('M80 33V119M23 54Q51 52 80 41Q110 52 137 54M55 122H105', light, 5) +
      star(80, 25, 12, accent) +
      repeat(2, (i) =>
        move(
          i ? 126 : 34,
          94,
          1,
          line('M-22 0 0 -41 22 0Z', light, 2) + path('M-24 0H24Q0 34 -24 0', accent),
        ),
      ),
  };
  let drawing = art[subject]();
  if (tarot) {
    const engravings: Record<string, string> = {
      banner:
        line('M54 51Q75 33 98 52T132 53M54 77Q75 57 97 68T135 73', near, 1.4) + line('M45 95v32', accent, 2),
      dove: line(
        'M56 84Q95 84 74 37M72 81Q96 77 81 52M84 78Q98 75 91 61M91 93Q107 88 115 76M43 106 57 98M37 101 54 95',
        near,
        1.25,
      ),
      cup: line('M50 62H110M61 125H99M69 95H91M72 102H88', ink, 1.8) + circle(80, 112, 4, accent),
      book: line(
        'M25 60Q49 59 74 75M135 60Q110 59 86 75M26 106Q51 104 75 119M134 106Q111 104 85 119M80 72V126',
        accent,
        1.3,
      ),
      temple:
        repeat(5, (i) => line('M' + (34 + i * 21) + ' 80v35m5 0V80', near, 1.15)) +
        line('M35 66 80 34 125 66M23 131H137', ink, 1.5),
      keep: line(
        'M62 64H98M62 68H98M21 97H49M111 97H139M52 90H108M54 94H107M61 132V111Q79 79 99 111V132',
        ink,
        1.7,
      ),
      quill: repeat(5, (i) =>
        line('M' + (69 + 8 * i) + ' ' + (91 - 10 * i) + 'l-1 -14m5 11 14 -2', near, 1.2),
      ),
      scales:
        line('M77 48V118M84 48V118M60 116H100', accent, 1) +
        circle(80, 46, 6, accent) +
        circle(80, 46, 3, ink),
    };
    const halo = rarity === 'common' || subject === 'sun' ? '' : aureole(subject, light, accent);
    drawing =
      halo +
      '<g stroke="' +
      ink +
      '" stroke-linejoin="round" stroke-width="1.2">' +
      drawing +
      '</g>' +
      (rarity === 'rare' ? engravings[subject] || '' : '');
  }
  return svg(drawing, '0 0 160 154', 'xMidYMid meet');
}

// A new Order can use the game's existing suit over its deck's scenery.
// Only the subject recipes above need illustration-specific choices.
const homes: Record<string, string[]> = {
  dominion: ['ember', 'crags'],
  expansionist: ['vine', 'fields'],
  commerce: ['lake', 'water'],
  scientific: ['denim', 'stars'],
  magisterial: ['indigo', 'stars'],
  devotion: ['clay', 'valley'],
};
const landscapes = new Map<string, string>();
const emblems = new Map<string, string>();
export function plateFor(id: string, deck: string | null, tarot = false, rarity = 'rare', fallback?: string) {
  const [color, original, style, engraving] = subjects[id] || [];
  const subject = tarot && engraving ? engraving : (original ?? fallback);
  const [home, sky] = homes[deck ?? ''] || ['wheat', 'valley'];
  const palette = color || home;
  const scene = style || sky;
  const inks = (tarot ? twilight : pigments)[palette];
  const key = (tarot ? `tarot/${rarity}/` : '') + palette + '/';
  const ground = key + scene;
  const figure = key + subject;
  if (!landscapes.has(ground)) landscapes.set(ground, landscape(scene, inks, tarot, rarity));
  if (subject && !emblems.has(figure)) emblems.set(figure, emblem(subject, inks, tarot, rarity));
  return { land: landscapes.get(ground)!, mark: emblems.get(figure) };
}
