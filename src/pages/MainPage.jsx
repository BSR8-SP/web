import { useNavigate } from 'react-router'
import BusImage from '../assets/bus.svg'
import TriangleImage from '../assets/triangle-exclamation.svg'
import PeopleImage from '../assets/people-group.svg'
import MapImage from '../assets/map-location.svg'
import LineSearchBox from '../components/LineSearchBox'

// function that returns a main page button
function MainPageButton({ path, text, description, image }) {
    const navigate = useNavigate()

    return (
        <button className='group w-full h-full min-h-[96px] p-5 rounded-2xl
                        bg-[#F08921]/90 hover:bg-[#F08921] hover:cursor-pointer
                        border border-[#d9771a]/40 shadow-sm hover:shadow-md hover:-translate-y-0.5
                        transition-all duration-300
                        flex items-center gap-4 text-left'
                        onClick={() => navigate(path)}>
            <span className='shrink-0 size-12 rounded-xl bg-white/70 flex items-center justify-center'>
                <img src={image} className='h-6' alt='' />
            </span>
            <span className='flex-1 flex flex-col gap-0.5'>
                <span className='font-semibold text-[15px] leading-snug text-neutral-900'>{text}</span>
                <span className='text-sm leading-snug text-neutral-800/80'>{description}</span>
            </span>
        </button>
    )
}


export default function MainPage() {

    return(
        <div className='w-full flex flex-col items-center'>
            <section className='w-full bg-gradient-to-b from-orange-50 to-white px-5 md:px-[50px] pt-14 pb-10 flex justify-center'>
                <div className='w-full md:max-w-[720px] flex flex-col items-center gap-8'>
                    <div className='flex flex-col items-center gap-3 text-center'>
                        <h1 className='font-bold text-2xl md:text-3xl leading-tight text-neutral-900'>
                            Como estão os ônibus de São Paulo?
                        </h1>
                        <p className='text-base text-neutral-600 max-w-[560px]'>
                            Seu site para reportar as condições dos ônibus na cidade de São Paulo
                            e consultar lotação, trânsito e tempo de viagem de cada linha.
                        </p>
                    </div>

                    <LineSearchBox label="Encontre uma linha" />
                </div>
            </section>

            <section className='w-full px-5 md:px-[50px] pt-4 pb-16 flex justify-center'>
                <div className='w-full md:max-w-[720px] grid grid-cols-1 md:grid-cols-2 gap-4'>
                    <MainPageButton path="/ontherun" text="Reportar lotação agora" description="Está no ônibus? Conte como está a lotação." image={PeopleImage} />
                    <MainPageButton path="/latereport" text="Reportar informações sobre uma linha" description="Avalie uma viagem que você já fez." image={TriangleImage} />
                    <MainPageButton path="/searchline" text="Visualize informações sobre uma linha de ônibus" description="Estatísticas, mapa e comentários." image={BusImage} />
                    <MainPageButton path="/generalmap" text="Visualize o mapa da cidade" description="Avaliações de todas as linhas no mapa." image={MapImage} />
                </div>
            </section>
        </div>
    )

}
