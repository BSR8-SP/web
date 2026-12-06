import { useState } from 'react'
import { Link } from 'react-router'
import { Search, ArrowRight } from 'lucide-react'
import { useLineSearch } from '../hooks/useLineSearch'
import { Input } from './ui/input'
import { Button } from './ui/button'

// Barra de pesquisa de linhas, usada na homepage e na página "Visualizar uma linha".
// Enter ou o botão fazem a busca; cada resultado leva para /lineinfo/<código>.<sentido>.
export default function LineSearchBox({ label = "Pesquisar linha de ônibus", className = "" }) {
    const [searchTerm, setSearchTerm] = useState("")
    const [lastSearchTerm, setLastSearchTerm] = useState(null)
    const { results, isLoading, error, searchLines } = useLineSearch()

    const handleSubmit = async (event) => {
        event.preventDefault()
        const term = searchTerm.trim()
        if (!term || isLoading) { return }
        setLastSearchTerm(term)
        await searchLines(term)
    }

    return (
        <div className={`w-full flex flex-col gap-3 ${className}`}>
            <form role="search" onSubmit={handleSubmit} className="flex flex-col gap-2">
                <label htmlFor="line-search" className="text-sm font-medium">{label}</label>
                <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" aria-hidden="true" />
                        <Input
                            id="line-search"
                            type="search"
                            placeholder="Ex.: 875A, 8084-10 ou Perdizes"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="h-11 pl-9 bg-white"
                        />
                    </div>
                    <Button type="submit" disabled={isLoading} className="h-11 px-6 cursor-pointer">
                        {isLoading ? "Pesquisando..." : "Pesquisar"}
                    </Button>
                </div>
            </form>

            {error && <p className="text-sm text-destructive">{error}</p>}

            {lastSearchTerm !== null && !isLoading && !error && results.length === 0 && (
                <p className="text-sm text-muted-foreground">Nenhuma linha encontrada para "{lastSearchTerm}".</p>
            )}

            {!isLoading && results.length > 0 && (
                <div className="w-full rounded-xl border bg-white shadow-sm overflow-hidden">
                    <p className="px-4 py-2 text-xs text-muted-foreground border-b">
                        {results.length} {results.length === 1 ? "resultado" : "resultados"}
                    </p>
                    <ul className="max-h-[320px] overflow-y-auto divide-y">
                        {results.map((line) => (
                            <li key={`${line.bus_line_code}-${line.direction}`}>
                                <Link
                                    to={`/lineinfo/${line.bus_line_code}.${line.direction}`}
                                    className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-orange-50 transition-colors"
                                >
                                    <span className="shrink-0 rounded-md bg-orange-100 text-orange-900 px-2 py-1 font-semibold tabular-nums">
                                        {line.bus_line_code}
                                    </span>
                                    <span className="flex-1 min-w-0 truncate">
                                        {line.origin ? `${line.origin} → ${line.destination}` : line.destination}
                                        {line.circular ? " (circular)" : ""}
                                    </span>
                                    <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    )
}
