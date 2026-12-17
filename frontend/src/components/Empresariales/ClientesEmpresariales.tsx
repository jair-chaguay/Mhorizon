import { PortafolioSector } from "../Clients/PortafolioSector"

export const ClientesEmpresariales = () => (
    <PortafolioSector
        id="titulo-clientes-empresariales"
        descripcion="Empresas de servicios, turismo y organizaciones que han trabajado con MHORIZON."
        clientes={[
            ['/marcas/solymar.webp', 'Hotel Solymar Galápagos'],
            ['/marcas/cruz-roja.webp', 'Cruz Roja Ecuatoriana'],
            ['/marcas/megarent.webp', 'Megarent'],
            ['/marcas/saltiveri.webp', 'Saltiveri Ogilvy'],
        ]}
    />
)
