import { Header, Footer, HeroOutsourcing, ExceOpera, ConsultoriaEje, Frase, PortafolioOutso } from '../../components'

export const OutsourcingPage = () => {
    return (
        <main>
            <Header />
            <HeroOutsourcing />
            <ExceOpera />
            <ConsultoriaEje />
            <PortafolioOutso />
            <section className='bg-blue-200 fondo-puntos'>
                <Frase blanco='ELEVE EL ESTÁNDAR DE SU' naranja='GESTIÓN CORPORATIVA' styles='font-extrabold text-[2.2rem] sm:text-[2.8rem] md:text-[3rem] leading-[1.1] mb-6 uppercase' />
                <Footer />
            </section>
        </main>
    )
}
