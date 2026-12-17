import { Header, Footer, Frase, HeroEmpresariales, OperamosEmpresariales, ArquitecturaEst } from '..'
import { ClientesEmpresariales } from '../Empresariales/ClientesEmpresariales'

export const EmpresarialesPage = () => {
    return (
        <main className='m-auto'>
            <Header />
            <HeroEmpresariales />
            <OperamosEmpresariales />
            <ArquitecturaEst />
            <ClientesEmpresariales />

            <section className='bg-blue-200 fondo-puntos'>
                <Frase blanco='ELEVE EL ESTÁNDAR DE SU' naranja='GESTIÓN CORPORATIVA' styles='font-extrabold text-[2.2rem] sm:text-[2.8rem] md:text-[3rem] leading-[1.1] mb-6 uppercase' />
                <Footer />
            </section>
        </main>
    )
}
