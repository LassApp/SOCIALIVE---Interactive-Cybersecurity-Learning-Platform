/** Cifra di controllo e moduli (95 barre/spazi) di un codice EAN-13. */
export const ean13 = (body) => body + ((10 - ([...body].reduce((sum, d, i) => sum + d * (i % 2 ? 3 : 1), 0) % 10)) % 10);
export function ean13Bits(code) {
  const L = "0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011".split(" ");
  const R = L.map((c) => c.replace(/./g, (v) => 1 - v));
  const G = R.map((c) => [...c].reverse().join(""));
  const parity = "LLLLLL LLGLGG LLGGLG LLGGGL LGLLGG LGGLLG LGGGLL LGLGLG LGLGGL LGGLGL".split(" ")[code[0]];
  const left = [...code.slice(1, 7)].map((d, i) => (parity[i] === "L" ? L : G)[d]).join("");
  const right = [...code.slice(7)].map((d) => R[d]).join("");
  return `101${left}01010${right}101`;
}
