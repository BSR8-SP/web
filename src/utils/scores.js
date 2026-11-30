// Notas vão de 1 (pior: lotado, muito trânsito) a 5 (melhor: vazio, sem trânsito).
export const NO_DATA_COLOR = "#1e3a8a"; // azul escuro

// Âncoras da escala em [matiz, saturação %, luminosidade %]:
// 1 = vermelho, 3 = amarelo, 5 = verde. Entre elas a cor é interpolada.
const RED = [0, 75, 45];
const YELLOW = [54, 95, 50];
const GREEN = [130, 65, 38];

const mix = (from, to, t) => from.map((value, i) => value + (to[i] - value) * t);

/** Nota de 1 a 5 -> cor. Sem dado (null) = azul escuro. */
export function scoreColor(value) {
  if (value == null) return NO_DATA_COLOR;
  const v = Math.min(5, Math.max(1, value));
  const [h, s, l] = v <= 3 ? mix(RED, YELLOW, (v - 1) / 2) : mix(YELLOW, GREEN, (v - 3) / 2);
  return `hsl(${Math.round(h)}, ${Math.round(s)}%, ${Math.round(l)}%)`;
}

// Mesma escala, para a legenda do mapa (vários pontos para o gradiente seguir a escala).
export const SCORE_GRADIENT = `linear-gradient(to right, ${Array.from({ length: 9 }, (_, i) => 1 + i * 0.5)
  .map(scoreColor)
  .join(", ")})`;

export const formatScore = (value) =>
  value.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const formatPercent = (value) =>
  `${value.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%`;
