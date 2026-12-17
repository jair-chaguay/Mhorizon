import { PortafolioSector } from "../Clients/PortafolioSector"

export const ClientesLogistico = () => (
    <PortafolioSector
        id="titulo-clientes-logistico"
        descripcion="Navieras, terminales y operadores portuarios que han trabajado con MHORIZON."
        clientes={[
            ['/marcas/cma-cgm.webp', 'CMA CGM'],
            ['/marcas/ecuaestibas.webp', 'Ecuaestibas'],
            ['/marcas/sagemar.webp', 'Sagemar'],
            ['/marcas/tpg.webp', 'TPG Terminal Portuario de Guayaquil'],
        ]}
    />
)
