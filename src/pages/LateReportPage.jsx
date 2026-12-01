import QuestionText from '../components/ui/QuestionText.jsx'
import Question from '../components/ui/Question.jsx'
import WarningPopUp from '../components/ui/WarningPopUp.jsx'
import { useState, useEffect } from 'react'
import { ptBR } from "date-fns/locale"
import { TimeInput } from '../components/ui/time-input.jsx'
import { Calendar } from "@/components/ui/calendar"
import LateReportMap from '../components/map/LateReportMap.jsx'
import { useSubmitRating } from '../hooks/useSubmitRating.js'
import { buildLateRatingPayload, getLateReportError } from '../utils/lateRatingPayload.js'
import { createLateRating } from '../services/ratings.js'


function SubmitButton ({ disabled }) {
    return (
        <button type='submit' disabled={disabled} className='bg-[#F08921] hover:bg-[#fcb45b] hover:cursor-pointer shadow border border-black
                    w-[80%]  h-[110px] md:w-[300px] p-10 rounded-full m-10
                    flex items-center justify-center gap-5
                    disabled:opacity-60 disabled:hover:bg-[#F08921] disabled:hover:cursor-not-allowed
                    font-carl-sans font-bold'>
            {disabled ? 'Enviando...' : 'Enviar resposta'}
        </button>
    );

}

export default function LateReportPage() {

    // set of questions
    const questions = [
        "Qual opção melhor descreve a lotação dos ônibus neste trecho?",
        "Qual opção melhor descreve o nível de trânsito neste trecho?",
        "Qual opção melhor descreve a segurança nesta linha de ônibus?",
        "Você já passou por algum incidente prejudicial à sua segurança e bem estar, ou já presenciou algo?",
        "Que tipo de situação você já presenciou ou passou?",
        "Qual opção melhor descreve a infraestrutura dos ônibus desta linha?",
        "Você gostaria de relatar algum problema de infraestrutura da linha?",
        "Cite os problemas que considera existir na linha:",
    ];

    // options for question 1 - crowdedness
    const options_crowdedness = [
        {
            value: 5,
            title: "Vazio",
            subtitle: "Há vários lugares disponíveis para se sentar"
        },
        {
            value: 4,
            title: "Sentado",
            subtitle: "Há poucos lugares disponíveis para se sentar"
        },
        {
            value: 3,
            title: "Em pé",
            subtitle: "Todos os lugares estão ocupados, mas há bastante espaço pra ficar em pé"
        },
        {
            value: 2,
            title: "Cheio",
            subtitle: "Há pouco espaço para ficar em pé, mas ainda é possível embarcar"
        },
        {
            value: 1,
            title: "Lotado",
            subtitle: "Não há mais nenhum espaço razoável no ônibus"
        },
        {
            value: -1,
            title: "Não responder",
            subtitle: ""
        }
    ];

    // options for question 2 - traffic level
    const options_traffic = [
        {
            value: 5,
            title: "Nenhum",
            subtitle: "O ônibus passa sem impedimentos"
        },
        {
            value: 4,
            title: "Leve",
            subtitle: "O ônibus ocasionalmente para"
        },
        {
            value: 3,
            title: "Moderado",
            subtitle: "O ônibus para várias vezes"
        },
        {
            value: 2,
            title: "Alto",
            subtitle: "O ônibus fica um longo período de tempo parado"
        },
        {
            value: 1,
            title: "Muito Alto",
            subtitle: "O ônibus fica parado por um período extremamente longo"
        },
        {
            value: -1,
            title: "Não responder",
            subtitle: ""
        }
    ];

    // options for question 4 - safety
    const options_safety = [
        {
            value: 5,
            title: "Muito seguro",
            subtitle: "Senti-me completamente seguro durante o trajeto."
        },
        {
            value: 4,
            title: "Seguro",
            subtitle: "Senti-me relativamente seguro durante o trajeto."
        },
        {
            value: 3,
            title: "Nem seguro, nem inseguro",
            subtitle: "Não percebi situações de risco ou segurança."
        },
        {
            value: 2,
            title: "Inseguro",
            subtitle: "Senti algum risco ou desconforto."
        },
        {
            value: 1,
            title: "Muito inseguro",
            subtitle: "Não me senti seguro durante o trajeto."
        },
        {
            value: -1,
            title: "Não responder",
            subtitle: ""
        }
    ];

    // options for question 5 - safety incidents part 1
    const options_incidents1 = [
        {
            value: "nao",
            title: "Não",
            subtitle: ""
        },
        {
            value: "sim",
            title: "Sim",
            subtitle: ""
        },
        {
            value: "nao_responder",
            title: "Não responder",
            subtitle: ""
        }
    ];

    // options for question 6 - safety incidents part 2
    const options_incidents2 = [
        {
            value: "roubo",
            title: "Roubo",
            subtitle: ""
        },
        {
            value: "furto",
            title: "Furto",
            subtitle: ""
        },
        {
            value: "assedio",
            title: "Assédio",
            subtitle: ""
        },
        {
            value: "outra",
            title: "Outra",
            subtitle: ""
        }
    ];

    // options for question 7 - infrastructure
    const options_infrastructure1 = [
        {
            value: 5,
            title: "Muito boa",
            subtitle: "Linha com ônibus de ótima infraestrutura"
        },
        {
            value: 4,
            title: "Boa",
            subtitle: "Linha com ônibus de boa infraestrutura, com problemas ocasionais"
        },
        {
            value: 3,
            title: "Razoável",
            subtitle: "Ônibus da linha têm condições intermediárias de forma geral"
        },
        {
            value: 2,
            title: "Ruim",
            subtitle: "Linha com ônibus de infraestrutura ruim de forma geral, mas com qualidades ocasionais"
        },
        {
            value: 1,
            title: "Muito ruim",
            subtitle: "Linha com ônibus velhos, defeituosos, desconfortáveis e sem ar condicionado"
        },
        {
            value: -1,
            title: "Não responder",
            subtitle: ""
        }
    ];

    // options for question 8 - infrastrucure part 1
    const options_infrastructure2 = [
        {
            value: "nao",
            title: "Não",
            subtitle: ""
        },
        {
            value: "sim",
            title: "Sim",
            subtitle: ""
        }
    ];

    // options for questions 9 - infrastructure problems
    const options_infrastructure_problems = [
        {
            value: "ar_condicionado",
            title: "Falta de ar condicionado",
            subtitle: ""
        },
        {
            value: "onibus_velhos",
            title: "Ônibus velhos",
            subtitle: ""
        },
        {
            value: "defeitos",
            title: "Ônibus com defeitos",
            subtitle: ""
        }
    ];

    // warning popup states
    const [warningActive, setWarningActive] = useState(false);
    const [warningText, setWarningText] = useState("");

    // variables for each question
    const [date, setDate] = useState(undefined) // date the user wants to report about
    const [startTime, setStartTime] = useState("08:00"); // starting time of the period the user wants to report about
    const [endTime, setEndTime] = useState("09:00"); // ending time of the period the user wants to report about
    const [crowdedness, setCrowdedness] = useState(options_crowdedness[0].value) // question 1 - crowdedness
    const [traffic, setTraffic] = useState(options_traffic[0].value) // question 2 - traffic level
    const [travelTime, setTravelTime] = useState(""); // question 3 - time in minutes - implicit, not directly asked to the user
    const [safety, setSafety] = useState(options_safety[0].value) // question 4 - traffic level
    const [incidents1, setIncidents1] = useState(options_incidents1[0].value) // question 5 - safety incidents
    const [incidents2, setIncidents2] = useState([]) // question 6 - types of safety incidents
    const [infrastructure1, setInfrastructure1] = useState(options_infrastructure1[0].value) // question 7 - infrastructure
    const [infrastructure2, setInfrastructure2] = useState(options_infrastructure2[0].value) // question 8 - report infrastructure problems
    const [infrastructureProblems, setInfrastructureProblems] = useState([]) // question 9 - types of infrastructure problems

    // map variables
    const [line, setLine] = useState(null);
    const [direction, setDirection] = useState("");
    const [start, setStart] = useState(null);
    const [end, setEnd] = useState(null);

    // hook variables
    const { submit, loading: submitting } = useSubmitRating(createLateRating);

    // calculating travelTime
    useEffect(() => {
        const [initialHours, initialMinutes] = startTime.split(":").map(Number);
        const [finalHours, finalMinutes] = endTime.split(":").map(Number);
    
        const initialTotal = initialHours * 60 + initialMinutes;
        const finalTotal = finalHours * 60 + finalMinutes;
    
        setTravelTime(finalTotal - initialTotal);
    }, [startTime, endTime]);


    async function handleSubmit(e) {
        e.preventDefault();
        if (submitting) return;
    
        // Check if times are valid
        const isValidTime = (time) => {
            if (!/^\d{2}:\d{2}$/.test(time)) return false;
    
            const [hours, minutes] = time.split(":").map(Number);
    
            return hours >= 0 && hours <= 23 &&
                   minutes >= 0 && minutes <= 59;
        };
    
        if (!isValidTime(startTime) || !isValidTime(endTime)) {
            setWarningText("Horário inválido. Verifique os horários inicial e final.");
            setWarningActive(true);
            return;
        }
    
        // Convert times to minutes to compare them
        const [startHours, startMinutes] = startTime.split(":").map(Number);
        const [endHours, endMinutes] = endTime.split(":").map(Number);
        const startTotal = startHours * 60 + startMinutes;
        const endTotal = endHours * 60 + endMinutes;
    
        if (startTotal > endTotal) {
            setWarningText("O horário inicial não pode ser posterior ao horário final.");
            setWarningActive(true);
            return;
        }
    
        // Fields demanded by the backend: data, line and section
        const missingError = getLateReportError({ date, line, start, end, travelTime });
        if (missingError) {
            setWarningText(missingError);
            setWarningActive(true);
            return;
        }
    
        const payload = buildLateRatingPayload({
            date, startTime, endTime,
            line, direction, start, end,
            crowdedness, traffic, travelTime, safety,
            incidents1, incidents2,
            infrastructure1, infrastructure2, infrastructureProblems,
        });
    
        const result = await submit(payload);
        setWarningText(result.ok ? "Resposta recebida" : `Não foi possível enviar: ${result.error}`);
        setWarningActive(true);
    }

    return(
        <form onSubmit={handleSubmit}
              className='w-full flex flex-col gap-2 justify-center items-center py-[50px]'>
            <div className='w-[90%] md:w-[700px] flex flex-col gap-6'>


                <div className='flex flex-col items-center justify-center min-h-[480px] pb-5 justify-start'>
                    <QuestionText text="Selecione data, horário inicial e horário final sobre os quais quer reportar:" />
                    <div className='flex flex-col sm:flex-row gap-5'>
                        <div className='flex flex-col gap-1 items-center'>
                            <QuestionText text="Data:" />
                            <Calendar
                                mode="single"
                                selected={date}
                                onSelect={setDate}
                                locale={ptBR}
                                disabled={{ after: new Date() }}
                                className="rounded-lg border"
                                captionLayout="dropdown"
                            />
                        </div>
                        <div className='flex flex-col items-center'>
                            <QuestionText text="Horário inicial:" />
                            <TimeInput
                                value={startTime}
                                onChange={setStartTime}
                            />
                            <QuestionText text="Horário final:" />
                            <TimeInput
                                value={endTime}
                                onChange={setEndTime}
                            />
                        </div>                                              
                    </div>
                </div>
            </div>

            <QuestionText text="Selecione a linha, sentido e trecho:" />
            <LateReportMap
                line={line} setLine={setLine}
                direction={direction} setDirection={setDirection}
                start={start} setStart={setStart}
                end={end} setEnd={setEnd}
            />

            <div className='w-[90%] md:w-[700px] flex flex-col gap-6'>
                <Question type="radio" options={options_crowdedness} selected={crowdedness} onChange={setCrowdedness} question={questions[0]} />
                <Question type="radio" options={options_traffic} selected={traffic} onChange={setTraffic} question={questions[1]} />
                <Question type="radio" options={options_safety} selected={safety} onChange={setSafety} question={questions[2]} />
                <Question type="radio" options={options_incidents1} selected={incidents1} onChange={setIncidents1} question={questions[3]} />
                <div className={`transition-all duration-500
                    ${incidents1 == "sim" ? 'max-h-[1000px] opacity-100' : 'max-h-[0px] pointer-events-none opacity-0'}`}>
                    <Question type="checkbox" options={options_incidents2} selected={incidents2} onChange={setIncidents2} question={questions[4]} />
                </div>
                <Question type="radio" options={options_infrastructure1} selected={infrastructure1} onChange={setInfrastructure1} question={questions[5]} />
                <Question type="radio" options={options_infrastructure2} selected={infrastructure2} onChange={setInfrastructure2} question={questions[6]} />
                <div className={`transition-all duration-500
                    ${infrastructure2 == "sim" ? 'max-h-[1000px] opacity-100' : 'max-h-[0px] pointer-events-none opacity-0'}`}>
                    <Question type="checkbox" options={options_infrastructure_problems} selected={infrastructureProblems} onChange={setInfrastructureProblems} question={questions[7]} />
                </div>
            </div>
            <SubmitButton disabled={submitting} />
            <WarningPopUp
                text={warningText}
                active={warningActive}
                setActive={setWarningActive}
            />
        </form>
    )

}