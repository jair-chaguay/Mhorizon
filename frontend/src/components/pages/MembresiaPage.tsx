import { Header } from "../Hero/Header"
import { HeroMembresia, Banner, Respaldo, PreguntasFre, Invitacion, Footer, Frase } from '..'
import { Planes } from "../Membresia/Planes"
import { Casos } from "../Membresia/Casos"
import { PlanificacionAnual } from "../Membresia/PlanificacionAnual"
import { StickyCTA } from "../Membresia/StickyCTA"
import { PortafolioClientes } from "../Membresia/PortafolioClientes"
import { ChatMembresia } from "../Membresia/ChatMembresia"
// Orden de venta: promesa → confianza → problema → identificación → cómo funciona (imágenes del chat)
// → por qué planificarla (presupuesto) → precio → objeciones → cierre.
// Dic-2026: se quitó "Perfil del cliente ideal" (repetía el problema) y "Cómo funciona" pasó a mostrar el chat.
export const MembresiaPage = () => {
    return (
        <main className="m-auto">
            <Header />
            <HeroMembresia />
            <Banner />
            <PortafolioClientes />
            <Respaldo />
            <Casos />
            <ChatMembresia />
            <PlanificacionAnual />
            <Planes />
            <PreguntasFre />
            <Invitacion />
            <section className='bg-blue-200 fondo-puntos'>
                <Frase unColor blanco='ELEVE EL ESTÁNDAR DE SU' naranja='GESTIÓN CORPORATIVA' styles='font-extrabold text-[2.2rem] sm:text-[2.8rem] md:text-[3rem] leading-[1.1] mb-6 uppercase' />
                <Footer />
            </section>
            <StickyCTA />
        </main>
    )
}
