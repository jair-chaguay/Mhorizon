import { PortafolioSector } from "../Clients/PortafolioSector"

export const ClientesFinancieros = () => (
    <PortafolioSector
        id="titulo-clientes-financiero"
        descripcion="Bancos, emisoras de tarjetas y procesadoras de pagos que han trabajado con MHORIZON."
        clientes={[
            ['/marcas/banco-amazonas.webp', 'Banco Amazonas'],
            ['/marcas/banco-pacifico.webp', 'Banco del Pacífico'],
            ['/marcas/datafast.webp', 'Datafast'],
            ['/marcas/delbank.webp', 'DelBank'],
            ['/marcas/pacificard.webp', 'Pacificard'],
        ]}
    />
)
