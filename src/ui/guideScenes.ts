/** The diagrams share the same final frame in the guide and in the book.
 * These are examples, so no clicks on the illustrations issue game orders. */

function star(x: number, y: number, r: number): string {
  return `<path transform="translate(${x} ${y}) scale(${r})" d="M0 -1 .19 -.2 1 0 .19 .2 0 1 -.19 .2 -1 0 -.19 -.2Z" fill="#ffe5a2"/>`;
}

function landscape(): string {
  return `<path fill="#182c63" d="M0 0H660V246H0Z"/>
    <circle cx="330" cy="265" r="246" stroke="#e4a65c" opacity=".37" fill="none"/>
    <circle cx="330" cy="265" r="238" stroke="#fbc869" stroke-width="6" stroke-dasharray="1 13" opacity=".68" fill="none"/>
    ${Array.from({length: 32}, (_, i) => star(18 + (179 * i) % 632, 13 + (31 * i) % 119, i % 4 ? 1.6 : 4.7)).join('')}
    <path fill="#465594" d="M0 56 76 94 101 90 207 156 256 146 344 175 495 127 510 131 615 73 660 63V246H0Z"/>
    <path fill="#303e7b" d="M0 81 46 91 141 138 160 138 272 189 439 181 574 116 606 115 660 82V246H0Z"/>
    <path fill="#0f2446" d="M0 139Q133 146 273 212Q477 189 660 132V246H0Z"/>`;
}

function explore(): string {
  const tile = (x: number,y: number,color: string) => `<path transform="translate(${x} ${y})" d="M0 -39 58 -19 58 19 0 39 -58 19 -58 -19Z" fill="${color}" stroke="#f3cf85" stroke-width="1.6"/>`;
  const tree = (x: number,y: number) => `<path transform="translate(${x} ${y})" fill="#153e43" d="M-1 6V0H-12L0 -40 12 0H2V6Z"/>`;
  return `<circle cx="210" cy="103" r="57" fill="#ffd07b"/>
    <path fill="#df6849" d="M0 127 101 104 120 108 194 77 275 133 367 153 452 117 474 123 560 76 660 120V246H0Z"/>
    <path fill="#864052" d="M0 106 87 126 108 119 247 176 397 173 490 143 570 145 660 111V246H0Z"/>
    <path fill="#244d53" d="M0 164 115 144 352 176 521 141 660 164V246H0Z"/>
    ${tile(214,147,'#c89b45')}${tile(330,147,'#598461')}${tile(446,147,'#9bb454')}
    ${tile(156,205,'#547754')}${tile(272,205,'#6d9a68')}${tile(388,205,'#40736a')}${tile(504,205,'#457968')}
    <path fill="#82bfc2" d="M0 191Q144 238 279 196T508 202L660 166V183L500 214Q405 165 281 210T0 202Z"/>
    ${[32,47,98,113,547,562,586,633,140,160,484,500].map((x,i)=>tree(x, i>7?195+i%3*8:150+i%4*6)).join('')}
    <g class="lesson-found"><path fill="#ffdb92" d="M171 145V111H194V84H212V112H229V96H250V148L213 160Z"/>
    <path fill="#c85b39" d="M169 111 183 96 196 111ZM190 84 202 63 216 84ZM226 96 240 80 253 96Z"/>
    <path fill="#a7543f" d="M190 118 231 118 231 145 212 158 190 150Z"/>
    <path fill="#fff2c6" d="M189 150V124H230V153L213 159Z"/>
    <path fill="#142647" d="M193 123 211 108 229 123ZM205 155V142A6 6 0 0 1 217 142V158Z"/>
    <path stroke="#fbd782" stroke-width="2" d="M202 68V32"/><path fill="#ed653e" d="M203 32 242 40 203 49Z"/></g>
    <path stroke="#16284c" stroke-width="3" stroke-dasharray="4 6" fill="none" d="M302 148H451"/>
    <ellipse cx="446" cy="148" rx="28" ry="11" fill="none" stroke="#fff0ae" stroke-width="3"/>
    <g class="lesson-walk" transform="translate(446 147)"><ellipse rx="17" ry="6" fill="#1c274d"/><path fill="#ffc87e" d="M-4 -33H5L12 -6H-14Z"/><circle fill="#ffda8b" cy="-37" r="6"/><path stroke="#17213f" stroke-width="3" d="M9 0V-67"/><path fill="#e05832" d="M10 -67H39L31 -56 39 -47H10Z"/></g>
    <g transform="translate(468 54)"><rect width="29" height="44" rx="14" fill="#1a2855" stroke="#fff2d2" stroke-width="2"/><path fill="#f9c478" d="M15 2Q28 2 27 20H15Z"/><path stroke="#fff2d2" d="M0 21H29"/></g>
    <path fill="#0f2446" d="M0 201H660V246H0Z"/><g transform="translate(0 229)" class="guide-type"><text x="214">Found City</text><text x="446">Right-click to move</text></g>`;
}

function council(): string {
  const face = `<rect x="-46" y="-62" width="92" height="124" rx="4" fill="#fff0cc" stroke="#d99b56" stroke-width="2"/>
    <path fill="#244d87" d="M-42 -57H42V28H-42Z"/><circle cy="-18" r="26" fill="#d77550"/>
    <path fill="#ffe4a6" d="M-33 -20 0 -43 33 -20ZM-26 -17H-20V9H-26ZM-11 -17H-5V9H-11ZM5 -17H11V9H5ZM20 -17H26V9H20ZM-32 12H32V16H-32Z"/>
    <path stroke="#994a31" stroke-width="2" d="M-31 40H31M-21 48H21"/>`;
  return `<g transform="translate(143 114) rotate(-9)">${face}</g>
    <g transform="translate(330 114)"><rect x="-53" y="-69" width="106" height="138" rx="7" fill="#101d44" stroke="#ffd380" stroke-dasharray="4 3" stroke-width="2"/>${star(0,0,17)}
    <g class="lesson-seat">${face}</g></g>
    <g stroke="#ffd68a" stroke-width="1.5" fill="none"><path d="M209 114H259L251 108M259 114 251 120 M401 114H451L443 108M451 114 443 120"/></g>
    <g class="lesson-result"><circle cx="372" cy="165" r="17" fill="#bb3c24" stroke="#ffd991" stroke-width="2"/><path d="M364 165 370 171 380 158" fill="none" stroke="#ffebc2" stroke-width="3"/>
    <circle cx="519" cy="115" r="53" fill="#122047" stroke="#ffd68a"/>
    <path stroke="#9bc4ff" stroke-width="4" fill="none" d="M476 105H501M483 105V120L473 138H504L494 120V105M478 130H498"/>
    <path stroke="#f3a8dc" stroke-width="4" fill="none" d="M534 135V102L559 97V129M534 110L559 105"/><g fill="#f3a8dc"><ellipse cx="527" cy="135" rx="8" ry="5"/><ellipse cx="552" cy="129" rx="8" ry="5"/></g>${star(520,87,8)}</g>
    <g class="guide-type"><text x="143" y="220">Take an Order</text><text x="330" y="220">Choose a chair</text><text x="519" y="220">Confirm</text></g>`;
}

function abacus(bonus: number): string {
  const bead = (x:number,y:number,fill:string) => `<g transform="translate(${x} ${y})"><ellipse rx="11" ry="17" fill="${fill}"/><ellipse cx="-3" cy="-6" rx="4" ry="6" fill="#fff2c9" opacity=".5"/></g>`;
  return `<g stroke="#b97038" stroke-width="9"><path d="M87 52H351V180H87Z" fill="#121e44"/><path d="M87 40V192M351 40V192"/></g>
  <path stroke="#ffc772" stroke-width="3" d="M82 48H356M82 176H356M87 84H351M87 116H351M87 148H351"/>
  ${[84,116,148].map((y,i)=>[0,1,2].slice(i).map((_,j)=>bead(105+25*j,y,['#eb9040','#68bba0','#e86639'][i])).join('')).join('')}
  <g class="lesson-bead">${bead(181,84,'#ffbb55')}</g>
  <path stroke="#efb974" stroke-width="2" d="M369 116H427L419 110M427 116 419 122"/>
  <circle cx="502" cy="111" r="62" fill="#f7b55d"/>${star(502,31,12)}
  <path fill="#da5738" d="M436 166 447 93H558L569 166Z"/><path fill="#ffdf9e" d="M464 154V90H478V154ZM496 154V90H508V154ZM526 154V90H540V154ZM429 97 502 51 575 97Z"/>
  <path fill="#7d3744" d="M456 91 502 62 548 91Z"/><path fill="#ffcb7b" d="M445 155H559V164H445ZM430 168H574V176H430Z"/>
  <g class="guide-type"><text x="219" y="220">+${bonus}% per bead</text><text x="502" y="220">Great Work</text></g>`;
}

export function lessonPicture(id: string, bonus: number): string {
  const scene = id === 'move' ? explore() : id === 'orders' ? council() : abacus(bonus);
  return `<svg class="guide-picture" viewBox="0 0 660 246" aria-hidden="true">${landscape()}${scene}</svg>`;
}
