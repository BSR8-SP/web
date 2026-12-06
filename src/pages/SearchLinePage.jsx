import LineSearchBox from '../components/LineSearchBox'

export default function SearchLinePage() {
    return (
        <div className='flex flex-col justify-center items-center gap-3 py-[50px] lg:w-[700px] md:w-[500px] w-[350px]'>
            <LineSearchBox label="Pesquisa por linha de ônibus" />
        </div>
    )
}
