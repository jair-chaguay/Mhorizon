import { ScrollReveal } from "../ScrollReveal"
import "./home.css"

// Logos a color (public/marcas/*.webp): todos en un lienzo de 480 x 240 con el mismo tamaño óptico.
// En el home van en dos filas que se desplazan en sentidos opuestos: se ven las 24 marcas sin ocupar media página.
const CLIENTES: [string, string][] = [
    ['/marcas/cargill.webp', 'Cargill'],
    ['/marcas/sony.webp', 'Sony'],
    ['/marcas/banco-pacifico.webp', 'Banco del Pacífico'],
    ['/marcas/johnson.webp', 'Johnson & Johnson'],
    ['/marcas/cma-cgm.webp', 'CMA CGM'],
    ['/marcas/datafast.webp', 'Datafast'],
    ['/marcas/banco-amazonas.webp', 'Banco Amazonas'],
    ['/marcas/brenntag.webp', 'Brenntag'],
    ['/marcas/tpg.webp', 'TPG Terminal Portuario de Guayaquil'],
    ['/marcas/pacificard.webp', 'Pacificard'],
    ['/marcas/bigcola.webp', 'Big Cola'],
    ['/marcas/exolum.webp', 'Exolum Aviación'],
    ['/marcas/banco-litoral.webp', 'Banco del Litoral'],
    ['/marcas/interoc.webp', 'Interoc'],
    ['/marcas/delbank.webp', 'DelBank'],
    ['/marcas/lanec.webp', 'Lanec'],
    ['/marcas/ecuaestibas.webp', 'Ecuaestibas'],
    ['/marcas/universal.webp', 'Universal'],
    ['/marcas/sagemar.webp', 'Sagemar'],
    ['/marcas/proquilarv.webp', 'Proquilarv'],
    ['/marcas/megarent.webp', 'Megarent'],
    ['/marcas/cruz-roja.webp', 'Cruz Roja Ecuatoriana'],
    ['/marcas/solymar.webp', 'Hotel Solymar Galápagos'],
    ['/marcas/saltiveri.webp', 'Saltiveri Ogilvy'],
]

const mitad = Math.ceil(CLIENTES.length / 2)
const FILAS = [
    { logos: CLIENTES.slice(0, mitad), sentido: 'izquierda', duracion: '62s' },
    { logos: CLIENTES.slice(mitad), sentido: 'derecha', duracion: '70s' },
]

// La misma tarjeta se usa en el portafolio de cada sector (Clients/PortafolioSector.tsx)
export const TarjetaLogo = ({ src, nombre, oculto }: { src: string; nombre: string; oculto?: boolean }) => (
    <li aria-hidden={oculto || undefined} className="shrink-0 px-1.5 sm:px-2">
        <div className="flex aspect-[2/1] w-[150px] items-center justify-center rounded-xl border border-slate-200/80 bg-white p-1.5 shadow-[0_1px_3px_rgba(23,30,39,0.06)] transition duration-300 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_10px_24px_-12px_rgba(23,30,39,0.28)] sm:w-[188px] sm:p-2">
            <img
                src={src}
                alt={oculto ? '' : nombre}
                title={nombre}
                loading="lazy"
                width={480}
                height={240}
                className="h-full w-full object-contain"
            />
        </div>
    </li>
)

export const LogosClientes = () => (
    <ScrollReveal as="section" aria-labelledby="titulo-clientes" className="overflow-hidden border-b border-gray-200 bg-gray-800 py-14 sm:py-16 fondo-puntos-claro">
        <div className="mx-auto mb-9 max-w-350 px-5 text-center sm:px-8 md:px-12 reveal-element">
            <span className="etiqueta mb-2">
                Portafolio de clientes actuales e históricos
            </span>
            <h2 id="titulo-clientes" className="text-[1.5rem] font-extrabold uppercase leading-tight tracking-tight text-blue-200 sm:text-[1.9rem]">
                Empresas que han confiado en nuestro criterio
            </h2>
            <p className="mx-auto mt-2 max-w-3xl text-[0.98rem] font-light text-blue-200/70">
                Banca, industria, logística portuaria y servicios: {CLIENTES.length} organizaciones han trabajado con MHORIZON.
            </p>
        </div>

        <div className="space-y-3 sm:space-y-4 reveal-element delay-100">
            {FILAS.map((fila) => (
                <div key={fila.sentido} className="mh-logos-fila py-1.5">
                    <ul
                        className="mh-logos-pista"
                        data-sentido={fila.sentido}
                        style={{ ['--duracion' as string]: fila.duracion }}
                    >
                        {fila.logos.map(([src, nombre]) => (
                            <TarjetaLogo key={src} src={src} nombre={nombre} />
                        ))}
                        {/* Copia para que el desfile no tenga cortes */}
                        {fila.logos.map(([src, nombre]) => (
                            <TarjetaLogo key={`${src}-copia`} src={src} nombre={nombre} oculto />
                        ))}
                    </ul>
                </div>
            ))}
        </div>
    </ScrollReveal>
)
