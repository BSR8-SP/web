// Dias da semana no formato do backend: week_days = [0..6], com 0 = segunda
// e 6 = domingp.
export const WEEK_DAY_OPTIONS = [
    { label: "Todos os dias", value: "all", days: [0, 1, 2, 3, 4, 5, 6] },
    { label: "Segunda-feira", value: "1", days: [0] },
    { label: "Terça-feira", value: "2", days: [1] },
    { label: "Quarta-feira", value: "3", days: [2] },
    { label: "Quinta-feira", value: "4", days: [3] },
    { label: "Sexta-feira", value: "5", days: [4] },
    { label: "Sábado", value: "6", days: [5] },
    { label: "Domingo", value: "0", days: [6] },
  ];
  
  export const ALL_DAYS = WEEK_DAY_OPTIONS[0].days;
  
  // Dia inteiro: usado pelo gráfico "ao longo do dia", que ignora o filtro de horário.
  export const FULL_DAY = { start: "00:00", end: "23:59" };
  
  /**
   * "177H-10.1" -> { code: "177H-10", direction: 1 }
   * Retorna null se o formato for inválido.
   */
  export function parseLineId(lineId) {
    if (!lineId) return null;
    const dot = lineId.lastIndexOf(".");
    if (dot <= 0) return null;
    const direction = Number(lineId.slice(dot + 1));
    if (direction !== 1 && direction !== 2) return null;
    return { code: lineId.slice(0, dot), direction };
  }
  
  /**
   * Corpo enviado a /statistics/bus-line e /statistics/bus-line-map.
   *  - time:    { start: "HH:MM", end: "HH:MM" }
   *  - section: { start, end } com os índices das paradas, ou null (linha inteira)
   *
   * section_start/section_end só existem no spec de /bus-line. O de /bus-line-map
   * não os tem, então a página não passa `section` ao montar o spec do mapa.
   */
  export function buildStatisticsSpec({ busLineId, weekDays, time, section = null }) {
    return {
      bus_line_id: busLineId,
      start_time: `${time.start}:00`,
      end_time: `${time.end}:59`,
      week_days: weekDays,
      ...(section && { section_start: section.start, section_end: section.end }),
    };
  }
  