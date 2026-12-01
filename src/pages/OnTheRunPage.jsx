import Question from '../components/ui/Question.jsx'
import WarningPopUp from '../components/ui/WarningPopUp.jsx'
import { useState } from 'react'
import LocationField from '../components/ui/LocationField.jsx'
import BusLineSearch from '../components/map/BusLineSearch.jsx'
import { useSubmitRating } from '../hooks/useSubmitRating.js'
import { buildOnTheRunRatingPayload, getOnTheRunReportError } from '../utils/onTheRunRatingPayload.js'
import { createOnTheRunRating } from '../services/ratings.js'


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

export default function OnTheRunPage() {


    // set of questions
    const questions = [
        "Qual opção melhor descreve a lotação dos ônibus neste trecho?",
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
        }
    ];



    // warning popup states
    const [warningActive, setWarningActive] = useState(false);
    const [warningText, setWarningText] = useState("");

    // variables for each question
    const [line, setLine] = useState(null);
    const [location, setLocation] = useState("")
    const [latitude, setLatitude] = useState(null)
    const [longitude, setLongitude] = useState(null)
    const [crowdedness, setCrowdedness] = useState(options_crowdedness[0].value) // question 1 - crowdedness

    // hook variables
    const { submit, loading: submitting } = useSubmitRating(createOnTheRunRating);

    async function handleSubmit(e) {
        e.preventDefault();
        if (submitting) return;

    
        // Fields demanded by the backend: data, line and section
        const missingError = getOnTheRunReportError({ line });
        if (missingError) {
            setWarningText(missingError);
            setWarningActive(true);
            return;
        }
    
        const payload = buildOnTheRunRatingPayload({
            line, latitude, longitude, crowdedness,
        });
    
        const result = await submit(payload);
        setWarningText(result.ok ? "Resposta recebida" : `Não foi possível enviar: ${result.error}`);
        setWarningActive(true);
    }

    return(
        <form onSubmit={handleSubmit}
              className='w-full flex flex-col justify-center items-center py-[50px]'>

            <LocationField
                location={location}
                setLocation={setLocation}
                setLatitude={setLatitude}
                setLongitude={setLongitude}
            />

            {location && (
                <>
                    <div className='w-[90%] md:w-[700px] flex flex-col gap-6'>
                        <BusLineSearch value={line} onChange={setLine} />
                        <Question type="radio" options={options_crowdedness} selected={crowdedness} onChange={setCrowdedness} question={questions[0]} />
                    </div>
                    <SubmitButton />
                </>
            )}

            <WarningPopUp
                text={warningText}
                active={warningActive}
                setActive={setWarningActive}
            />
        </form>
    )

}