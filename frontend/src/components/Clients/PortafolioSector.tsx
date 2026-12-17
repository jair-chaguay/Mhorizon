import { ScrollReveal } from "../ScrollReveal"
import { TarjetaLogo } from "../Home/LogosClientes"

// Portafolio de clientes de cada sector: mismo diseño que el del home (fondo gris con puntos y tarjetas
// blancas con el logo a color), pero solo con las empresas de ese sector y sin desfile, porque son pocas.
interface Props {
    id: string
    descripcion: string
    clientes: [string, string][]
}

export const PortafolioSector = ({ id, descripcion, clientes }: Props) => (
    <ScrollReveal as="section" aria-labelledby={id} className="overflow-hidden border-b border-gray-200 bg-gray-800 py-14 sm:py-16 fondo-puntos-claro">
        <div className="mx-auto max-w-350 px-5 sm:px-8 md:px-12">
            <div className="mb-9 text-center reveal-element">
                <span className="etiqueta mb-2">
                    Portafolio de clientes actuales e históricos
                </span>
                <h2 id={id} className="text-[1.5rem] font-extrabold uppercase leading-tight tracking-tight text-blue-200 sm:text-[1.9rem]">
                    Empresas que han confiado en nuestro criterio
                </h2>
                <p className="mx-auto mt-2 max-w-3xl text-[0.98rem] font-light text-blue-200/70">
                    {descripcion}
                </p>
            </div>

            <ul className="mx-auto flex max-w-5xl flex-wrap justify-center gap-y-3 sm:gap-y-4 reveal-element delay-100">
                {clientes.map(([src, nombre]) => (
                    <TarjetaLogo key={src} src={src} nombre={nombre} />
                ))}
            </ul>
        </div>
    </ScrollReveal>
)
