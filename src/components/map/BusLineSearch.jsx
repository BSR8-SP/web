import { useEffect, useId, useState } from "react";
import { useBusLineSearch } from "../../hooks/useBusLineSearch";

const inputClass =
  "w-full min-w-0 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm " +
  "focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30";

function describeLine(line) {
  const route = `${line.from || "?"} → ${line.to || "?"}`;
  return line.circular ? `${route} (circular)` : route;
}

// Texto mostrado no campo depois de escolher: "177H-10: Origem → Destino"
function formatLine(line) {
  return line ? `${line.label}: ${describeLine(line)}` : "";
}

/**
 * value: linha selecionada ({ code, label, direction, from, to }) ou null
 * onChange(line | null): chamado ao escolher uma linha, ou com null quando
 *   a pessoa volta a digitar por cima de uma seleção.
 */
export default function BusLineSearch({ value, onChange }) {
  const listId = useId();
  const [text, setText] = useState(formatLine(value));
  const [searchTerm, setSearchTerm] = useState(""); // só muda quando a pessoa digita
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const { results, loading, error } = useBusLineSearch(searchTerm);

  // Mantém o texto em sincronia se o pai trocar/limpar a linha.
  useEffect(() => {
    setText(formatLine(value));
  }, [value]);

  // Novos resultados: volta o destaque para o primeiro item.
  useEffect(() => {
    setActiveIndex(results.length ? 0 : -1);
  }, [results]);

  function select(line) {
    onChange(line);
    setText(formatLine(line));
    setSearchTerm("");
    setOpen(false);
  }

  function handleInput(event) {
    const next = event.target.value;
    setText(next);
    setSearchTerm(next);
    setOpen(true);
    if (value) onChange(null);
  }

  function handleKeyDown(event) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(index + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && open && results[activeIndex]) {
      event.preventDefault();
      select(results[activeIndex]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  const hasTerm = searchTerm.trim().length > 0;
  const showPanel = open && hasTerm;

  return (
    <div className="relative flex min-w-0 flex-col gap-1 text-sm font-medium text-gray-700">
      <label htmlFor={`${listId}-input`}>Linha</label>
      <input
        id={`${listId}-input`}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeIndex >= 0 ? `${listId}-opt-${activeIndex}` : undefined}
        placeholder="Digite o número ou nome da linha"
        value={text}
        onChange={handleInput}
        onKeyDown={handleKeyDown}
        onFocus={(event) => {
          // Com uma linha escolhida, seleciona o texto todo: digitar substitui a escolha.
          if (value) event.target.select();
          else if (hasTerm) setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        className={inputClass}
      />

      {showPanel && (
        <ul
          id={listId}
          role="listbox"
          className="absolute top-full z-[1000] mt-1 max-h-64 w-full overflow-y-auto rounded-md border border-gray-300 bg-white py-1 text-sm font-normal shadow-lg"
        >
          {loading && <li className="px-3 py-2 text-gray-500">Buscando linhas…</li>}
          {!loading && error && (
            <li role="alert" className="px-3 py-2 text-red-600">
              Erro ao buscar linhas: {error}
            </li>
          )}
          {!loading && !error && results.length === 0 && (
            <li className="px-3 py-2 text-gray-500">Nenhuma linha encontrada.</li>
          )}
          {!loading &&
            !error &&
            results.map((line, index) => (
              <li
                key={`${line.code}-${line.direction}`}
                id={`${listId}-opt-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                // onMouseDown (e não onClick) para rodar antes do blur do input
                onMouseDown={(event) => {
                  event.preventDefault();
                  select(line);
                }}
                onMouseEnter={() => setActiveIndex(index)}
                className={
                  "cursor-pointer px-3 py-2 " +
                  (index === activeIndex ? "bg-blue-50 text-blue-900" : "text-gray-900")
                }
              >
                <span className="font-medium">{line.label}</span>
                <span className="ml-2 text-gray-500">{describeLine(line)}</span>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
