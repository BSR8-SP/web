import { format } from "date-fns";

// Valor usado pelo formulário e pelo backend para "Não responder".
const NO_ANSWER = -1;

/** Campos que o formulário hoje deixa vazios mas o backend exige. Retorna texto ou null. */
export function getLateReportError({ date, line, start, end, travelTime }) {
  if (!date) return "Selecione a data sobre a qual quer reportar.";
  if (!line) return "Selecione a linha e o sentido.";
  if (!start || !end) return "Selecione as paradas de início e fim do trecho.";
  // O backend exige section_end > section_start. Em linha circular, o seletor
  // do mapa permite um fim "antes" do início (volta pelo terminal).
  if (end.sequence <= start.sequence) {
    return "A parada final deve vir depois da inicial. Escolha outra parada de fim.";
  }
  if (travelTime !== "" && !(Number(travelTime) > 0)) {
    return "Informe o tempo de viagem em minutos (maior que zero) ou deixe em branco.";
  }
  return null;
}

/**
 * Formulário -> LateRatingCreate.
 *  - line:  { code, direction, ... } escolhido na busca
 *  - start/end: paradas { sequence, ... } escolhidas no mapa
 *  - startTime/endTime: "HH:MM"
 *  - respostas condicionais (tipos de incidente / problemas de infraestrutura)
 *    só são enviadas se a pergunta anterior foi "sim"; o estado do formulário
 *    guarda a seleção mesmo depois que a pessoa volta para "não".
 */
export function buildLateRatingPayload({
  date,
  startTime,
  endTime,
  line,
  direction,
  start,
  end,
  crowdedness,
  traffic,
  travelTime,
  safety,
  incidents1,
  incidents2,
  infrastructure1,
  infrastructure2,
  infrastructureProblems,
}) {
  return {
    bus_line_id: `${line.code}.${direction || line.direction}`,
    section_start: start.sequence,
    section_end: end.sequence,
    report_date: format(date, "yyyy-MM-dd"),
    start_time: `${startTime}:00`,
    end_time: `${endTime}:00`,
    crowdedness: crowdedness,
    traffic_quality: traffic,
    perceived_safety: safety,
    infrastructure: infrastructure1,
    travel_time_minutes: travelTime === "" ? NO_ANSWER : Number(travelTime),
    perceived_safety_questions_response: incidents1 === "sim" ? [...incidents2] : [],
    infrastructure_questions_response:
      infrastructure2 === "sim" ? [...infrastructureProblems] : [],
  };
}
