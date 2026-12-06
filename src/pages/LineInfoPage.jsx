import { useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { useComments } from "../hooks/useComments";

import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue, } from "../components/ui/select"
import { FieldGroup, FieldLabel } from "../components/ui/field"
import { Button } from '../components/ui/button'
import { Textarea } from "../components/ui/textarea"
import { Tabs, TabsList, TabsTrigger } from "../components/ui/tabs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "../components/ui/chart"

import { Bar, BarChart, Cell, CartesianGrid, XAxis, YAxis } from "recharts"

import { Clock, ThumbsDown, ThumbsUp } from "lucide-react"

import { TimeInput } from '../components/ui/time-input'
import SectionHeatmap from '../components/map/SectionHeatmap.jsx'

import { useBusRoute } from '../hooks/useBusRoute'
import { useBusLineInfo, useBusLineMap, useBusLineStatistics } from '../hooks/useLineStatistics'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { buildRouteIndex } from '../utils/routeSlice'
import { ALL_DAYS, FULL_DAY, WEEK_DAY_OPTIONS, buildStatisticsSpec, parseLineId } from '../utils/statisticsSpec'
import { formatDuration, formatPercent, formatScore, scoreColor } from '../utils/scores'


// Textos dos valores que o formulário de avaliação envia (e um fallback para os demais)
const PROBLEM_LABELS = {
    roubo: "Roubo",
    furto: "Furto",
    assedio: "Assédio",
    outra: "Outra situação",
    ar_condicionado: "Falta de ar condicionado",
    onibus_velhos: "Ônibus velhos",
    defeitos: "Ônibus com defeitos",
}

function problemLabel(key) {
    return PROBLEM_LABELS[key] ?? key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, " ")
}

const SAFETY_LABELS = ["Muito inseguro", "Inseguro", "Nem seguro, nem inseguro", "Seguro", "Muito seguro"]
const INFRASTRUCTURE_LABELS = ["Muito ruim", "Ruim", "Razoável", "Boa", "Muito boa"]

const scoreText = (value, labels) => labels[Math.min(5, Math.max(1, Math.round(value))) - 1]

const DAY_CHART_METRICS = {
    crowdedness: {
        field: "average_crowdedness",
        label: "Lotação média",
        hint: "5 = vazio, 1 = lotado, 0 = sem dados"
    },
    traffic: {
        field: "average_traffic_quality",
        label: "Trânsito médio",
        hint: "5 = sem trânsito, 1 = muito trânsito, 0 = sem dados"
    },
}


function DayOfWeekDropdown({ value, onChange }) {
    return (
        <Select items={WEEK_DAY_OPTIONS} value={value} onValueChange={(next) => next && onChange(next)}>
            <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Selecione um dia" className="cursor-pointer"/>
            </SelectTrigger>

            <SelectContent>
                <SelectGroup>
                    {WEEK_DAY_OPTIONS.map((item) => (
                        <SelectItem
                            className="cursor-pointer"
                            key={item.value}
                            value={item.value}
                        >
                            {item.label}
                        </SelectItem>
                    ))}
                </SelectGroup>
            </SelectContent>
        </Select>
    )
}

function TimeIntervalSelector({ value, onChange }) {

    const toMinutes = (time) => {
        const [hours, minutes] = time.split(":").map(Number);
        return hours * 60 + minutes;
    };

    const handleTimeChange = (field, newValue) => {
        const updatedTime = {...value, [field]: newValue};

        if (field === "start" && toMinutes(newValue) > toMinutes(value.end)) { updatedTime.start = value.end; }
        if (field === "end" && toMinutes(newValue) < toMinutes(value.start)) { updatedTime.end = value.start; }

        onChange(updatedTime);
    };

    return (
        <FieldGroup className="w-full flex flex-col items-center justify-center gap-3">

            <div className='flex gap-4'>
                <FieldLabel className="w-[40px] flex justify-center" htmlFor="time-interval-start">Início</FieldLabel>
                <TimeInput
                    id="time-interval-start"
                    value={value.start}
                    onChange={(time) => handleTimeChange("start", time)}
                />
            </div>

            <div className='flex gap-4'>
                <FieldLabel className="w-[40px] flex justify-center" htmlFor="time-interval-end">Fim</FieldLabel>
                <TimeInput
                    id="time-interval-end"
                    value={value.end}
                    onChange={(time) => handleTimeChange("end", time)}
                />
            </div>

        </FieldGroup>
    )
}


// Gráfico ao longo do dia: usa dia + trecho, e o horário é sempre o dia inteiro
function DayChart({ data, loading, error, scope }) {
    const [metric, setMetric] = useState("crowdedness")
    const { field, label, hint } = DAY_CHART_METRICS[metric]

    const chartData = (data?.hourly_averages ?? []).map((hour) => ({
        hour: `${hour.start_time.slice(0, 2)}h`,
        range: `${hour.start_time}–${hour.end_time}`,
        value: hour[field],
        count: hour.rating_count,
    }))
    const hasData = chartData.some((item) => item.value != null)

    const chartConfig = { value: { label, color: "var(--chart-1)" } }

    return (
        <Card className='w-full'>
            <CardHeader>
                <CardTitle>Ao longo do dia</CardTitle>
                <CardDescription>{label} · {scope} · {hint}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
                <Tabs value={metric} onValueChange={setMetric}>
                    <TabsList>
                        <TabsTrigger className="cursor-pointer" value="crowdedness">Lotação</TabsTrigger>
                        <TabsTrigger className="cursor-pointer" value="traffic">Trânsito</TabsTrigger>
                    </TabsList>
                </Tabs>

                {error && <p role="alert" className="text-sm text-destructive">Erro ao carregar o gráfico: {error}</p>}
                {loading && !data && <p className="text-sm text-muted-foreground">Carregando…</p>}
                {data && !hasData ? (
                    <p className="text-sm text-muted-foreground">
                        Sem avaliações para este filtro.
                    </p>
                ) : (
                    data && (
                        <ChartContainer config={chartConfig}>
                            <BarChart accessibilityLayer data={chartData}>
                                <CartesianGrid vertical={false} />
                                <XAxis dataKey="hour" tickLine={false} tickMargin={10} axisLine={false} />
                                <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tickLine={false} axisLine={false} width={20} />
                                <ChartTooltip
                                    cursor={true}
                                    content={
                                        <ChartTooltipContent
                                            labelFormatter={(_, payload) => {
                                                const item = payload?.[0]?.payload
                                                return item ? `${item.range} (${item.count} avaliações)` : ""
                                            }}
                                        />
                                    }
                                />
                                <Bar dataKey="value" radius={4}>
                                    {chartData.map((item) => (
                                        <Cell key={item.hour} fill={scoreColor(item.value)} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ChartContainer>
                    )
                )}
            </CardContent>
        </Card>
    )
}


function ScoreSummary({ value, labels }) {
    // undefined = ainda sem resposta do backend; null = respondeu, mas sem avaliações
    if (value === undefined) return <p className="text-sm text-muted-foreground">—</p>
    if (value === null) {
        return <p className="text-sm text-muted-foreground">Sem avaliações para este filtro.</p>
    }
    return (
        <div className="flex items-baseline gap-2">
            <span className="text-4xl font-bold" style={{ color: scoreColor(value) }}>{formatScore(value)}</span>
            <span className="text-sm text-muted-foreground">de 5 · {scoreText(value, labels)}</span>
        </div>
    )
}

function ProblemList({ items }) {
    if (items === undefined) return <p className="text-sm text-muted-foreground">—</p>
    if (!items?.length) {
        return <p className="text-sm text-muted-foreground">Nenhum problema reportado.</p>
    }
    return (
        <ul className="flex flex-col gap-3">
            {items.map(({ problem, percentage }) => (
                <li key={problem} className="flex flex-col gap-1">
                    <div className="flex justify-between text-sm">
                        <span>{problemLabel(problem)}</span>
                        <span className="text-muted-foreground">{formatPercent(percentage)}</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted">
                        <div
                            className="h-2 rounded-full bg-red-500/80"
                            style={{ width: `${Math.min(100, percentage)}%` }}
                        />
                    </div>
                </li>
            ))}
        </ul>
    )
}

// Estatísticas filtradas por tudo: trecho, dia da semana e horário
function StatsSection({ stats, loading, error, scope }) {
    return (
        <div className="w-full flex flex-col gap-3">
            {error && <p role="alert" className="text-sm text-destructive">Erro ao carregar as estatísticas: {error}</p>}
            {loading && !stats && <p className="text-sm text-muted-foreground">Carregando estatísticas…</p>}

            <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="w-full">
                    <CardHeader>
                        <CardTitle>Segurança</CardTitle>
                        <CardDescription>{scope}</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-4">
                        <ScoreSummary value={stats?.average_perceived_safety} labels={SAFETY_LABELS} />
                        <div className="flex flex-col gap-2">
                            <p className="text-sm font-medium">Incidentes mais comuns (% das avaliações)</p>
                            <ProblemList items={stats?.main_safety_problems} />
                        </div>
                    </CardContent>
                </Card>

                <Card className="w-full">
                    <CardHeader>
                        <CardTitle>Infraestrutura</CardTitle>
                        <CardDescription>{scope}</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-4">
                        <ScoreSummary value={stats?.average_infrastructure} labels={INFRASTRUCTURE_LABELS} />
                        <div className="flex flex-col gap-2">
                            <p className="text-sm font-medium">Problemas mais comuns (% das avaliações)</p>
                            <ProblemList items={stats?.main_infrastructure_problems} />
                        </div>
                    </CardContent>
                </Card>
            </div>

        </div>
    )
}


// Tempo esperado da viagem em destaque, logo abaixo dos seletores de dia e horário.
// O backend só calcula a média com avaliações do trecho exato escolhido.
function TravelTimeHighlight({ stats, loading, sectionLabel, scope }) {
    const minutes = stats?.average_travel_time_minutes
    const hasValue = minutes != null && minutes >= 0

    let value = "—"
    if (hasValue) value = formatDuration(minutes)
    else if (loading || stats === undefined) value = "Calculando…"

    return (
        <section
            aria-label="Tempo esperado da viagem"
            className="w-full rounded-2xl border border-orange-200 bg-orange-50/70 px-5 py-4 flex items-center gap-4"
        >
            <span className="shrink-0 size-12 rounded-full bg-white flex items-center justify-center text-[#d9771a] shadow-sm">
                <Clock className="size-6" aria-hidden="true" />
            </span>
            <div className="flex-1 min-w-0 flex flex-col">
                <span className="text-sm font-medium text-neutral-600">Tempo esperado da viagem · {sectionLabel}</span>
                {hasValue || stats === undefined || loading ? (
                    <span className="text-3xl font-bold text-neutral-900 tabular-nums">{value}</span>
                ) : (
                    <span className="text-base font-semibold text-neutral-800 py-1">
                        Ainda não há tempo informado para este trecho.
                    </span>
                )}
                <span className="text-xs text-muted-foreground">
                    {hasValue
                        ? `Média de quem avaliou este trecho · ${scope}`
                        : "Escolha o início e o fim do trecho no mapa abaixo para ver outros trechos."}
                </span>
            </div>
        </section>
    )
}


function CommentsSection({ bus_line_id, directionText }) {
    const [newComment, setNewComment] = useState("");

    const {
        comments,
        isLoading,
        isCreating,
        isInteracting,
        error,
        createComment,
        interactWithComment
    } = useComments(bus_line_id);

    const handleSubmit = async () => {
        if (!newComment.trim()) { return; }

        const created = await createComment(newComment.trim());

        if (created) { setNewComment(""); }
    };

    return (
        <div className="w-full flex flex-col gap-3">
            <h1>Comentários</h1>

            <Textarea
                placeholder={`Escreva um comentário sobre a linha ${bus_line_id.split(".")[0]}: ${directionText}`}
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
            />

            <div className='flex justify-end'>
                <Button
                    onClick={handleSubmit}
                    disabled={isCreating || !newComment.trim()}
                    className="cursor-pointer"
                >
                    {isCreating ? "Enviando..." : "Comentar"}
                </Button>
            </div>

            {error && (
                <p className="text-destructive">{error}</p>
            )}

            {isLoading && <p>Carregando comentários...</p>}

            {!isLoading && comments.length === 0 && (
                <p>Nenhum comentário.</p>
            )}

            {comments.map((comment) => (
                <Card className='w-full' key={comment.id}>
                    <CardContent className="break-words">

                        {comment.body}

                        <div className='flex justify-end mt-5'>
                            <Button
                                variant='ghost'
                                onClick={() => interactWithComment(
                                    comment.id,
                                    comment.my_reaction === "positive" ? "remove" : "positive"
                                )}
                                disabled={isInteracting}
                                className={`
                                    hover:cursor-pointer
                                    ${
                                        comment.my_reaction === "positive"
                                        ? "bg-primary text-primary-foreground hover:bg-primary/50"
                                        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                                    }
                                `}
                            >
                                <ThumbsUp/>
                                {comment.interactions_positive}
                            </Button>
                            <Button
                                variant='ghost'
                                onClick={() => interactWithComment(
                                    comment.id,
                                    comment.my_reaction === "negative" ? "remove" : "negative"
                                )}
                                disabled={isInteracting}
                                className={`
                                    hover:cursor-pointer
                                    ${
                                        comment.my_reaction === "negative"
                                        ? "bg-primary text-primary-foreground hover:bg-primary/50"
                                        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                                    }
                                `}
                            >
                                <ThumbsDown/>
                                {comment.interactions_negative}
                            </Button>
                        </div>

                    </CardContent>
                </Card>
            ))}
        </div>
    )
}


function LineInfoContent({ lineId }) {
    // "177H-10.1" -> { code: "177H-10", direction: 1 }
    const parsed = useMemo(() => parseLineId(lineId), [lineId])

    // nome do sentido (origem -> destino) e flag circular
    const { line, loading: lineLoading } = useBusLineInfo(parsed)

    // geometria e paradas da rota
    const route = useBusRoute(parsed?.code, parsed?.direction)
    const routeIndex = useMemo(
        () => (route.features.length && route.stops.length
            ? buildRouteIndex(route.features, route.stops, { circular: line?.circular })
            : null),
        [route.features, route.stops, line?.circular]
    )

    // filtros
    const [day, setDay] = useState("all")
    const [time, setTime] = useState(FULL_DAY)
    const [start, setStart] = useState(null) // trecho: parada inicial
    const [end, setEnd] = useState(null)     // trecho: parada final

    // espera a pessoa parar de mexer nos horários antes de buscar
    const debouncedTime = useDebouncedValue(time, 500)

    const weekDays = WEEK_DAY_OPTIONS.find((option) => option.value === day)?.days ?? ALL_DAYS
    // O backend exige section_start/section_end em /bus-line. Sem trecho escolhido,
    // usamos a linha inteira (primeira até a última parada), então esperamos a rota carregar.
    const picked = Boolean(start && end)
    const firstStop = route.stops[0]
    const lastStop = route.stops[route.stops.length - 1]
    let section = null
    if (picked) section = { start: start.sequence, end: end.sequence }
    else if (firstStop) section = { start: firstStop.sequence, end: lastStop.sequence }
    const common = parsed ? { busLineId: lineId, weekDays } : null

    // mapa: dia + horário (todos os trechos)
    const mapData = useBusLineMap(common && buildStatisticsSpec({ ...common, time: debouncedTime }))
    // gráfico ao longo do dia: dia + trecho, ignora o horário
    const dayChart = useBusLineStatistics(common && section && buildStatisticsSpec({ ...common, time: FULL_DAY, section }))
    // estatísticas: dia + trecho + horário
    const stats = useBusLineStatistics(common && section && buildStatisticsSpec({ ...common, time: debouncedTime, section }))

    if (!parsed) {
        return (
            <p className="text-destructive">
                Linha inválida: {lineId ? `"${lineId}"` : "nenhum identificador chegou do router"}.
                O formato esperado é código.sentido, por exemplo 177H-10.1.
            </p>
        )
    }

    const dayLabel = WEEK_DAY_OPTIONS.find((option) => option.value === day)?.label
    const sectionLabel = picked ? `${start.name} → ${end.name}` : "linha inteira"
    const chartScope = `${dayLabel} · ${sectionLabel}`
    const statsScope = `${chartScope} · ${time.start}–${time.end}`

    let directionText = `Sentido ${parsed.direction}`
    if (lineLoading) directionText = "Carregando sentido…"
    else if (line) directionText = `${line.from} → ${line.to}${line.circular ? " (circular)" : ""}`

    return(
        <div className='flex flex-col justify-center items-center py-[50px] gap-10 lg:w-[700px] md:w-[500px] w-[350px]'>

            <div className="flex flex-col items-center text-xl font-bold">
                <h1 className='text-3xl'>{line?.label ?? parsed.code}</h1>
                <p>Sentido: {directionText}</p>
            </div>

            <DayOfWeekDropdown value={day} onChange={setDay} />

            <TimeIntervalSelector value={time} onChange={setTime} />

            <TravelTimeHighlight
                stats={stats.data}
                loading={stats.loading}
                sectionLabel={sectionLabel}
                scope={statsScope}
            />

            <SectionHeatmap
                features={route.features}
                stops={route.stops}
                routeIndex={routeIndex}
                routeLoading={route.loading}
                routeError={route.error}
                values={mapData.data}
                valuesLoading={mapData.loading}
                valuesError={mapData.error}
                start={start} setStart={setStart}
                end={end} setEnd={setEnd}
            />

            <DayChart
                data={dayChart.data}
                loading={dayChart.loading}
                error={dayChart.error}
                scope={chartScope}
            />

            <StatsSection
                stats={stats.data}
                loading={stats.loading}
                error={stats.error}
                scope={statsScope}
            />

            <CommentsSection bus_line_id={lineId} directionText={directionText} />
        </div>
    )
}

export default function LineInfoPage() {
    const { lineId } = useParams()
    // key: ao trocar de linha, os filtros (dia, horário, trecho) recomeçam do zero
    return <LineInfoContent key={lineId} lineId={lineId} />
}
