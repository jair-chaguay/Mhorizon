import { PortafolioSector } from "../Clients/PortafolioSector"

export const ClientesIndustrial = () => (
    <PortafolioSector
        id="titulo-clientes-industrial"
        descripcion="Industrias y comercializadoras, nacionales y multinacionales, que han trabajado con MHORIZON."
        clientes={[
            ['/marcas/bigcola.webp', 'Big Cola'],
            ['/marcas/cargill.webp', 'Cargill'],
            ['/marcas/interoc.webp', 'Interoc'],
            ['/marcas/johnson.webp', 'Johnson & Johnson'],
            ['/marcas/lanec.webp', 'Lanec'],
            ['/marcas/brenntag.webp', 'Brenntag'],
            ['/marcas/proquilarv.webp', 'Proquilarv'],
            ['/marcas/sony.webp', 'Sony'],
            ['/marcas/universal.webp', 'Universal'],
        ]}
    />
)
