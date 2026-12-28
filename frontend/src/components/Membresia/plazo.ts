// Plazo que se contrata y total a pagar, en centavos. El servidor hace el mismo cálculo (backend/app/Services/PrecioMembresia.php)
// y guarda el suyo: si cambia el precio o un descuento, se cambia en los dos.

export const MESES_MAXIMO = 12;
const MENSUAL = 11000;
const IVA = 15;
// Desde cuántos meses y qué porcentaje (el primero que se cumple)
const DESCUENTOS = [
    { desde: 12, porcentaje: 10 },
    { desde: 6, porcentaje: 5 },
];

export interface Precio {
    meses: number;
    mensual: number;
    subtotal: number;
    descuento_porcentaje: number;
    descuento: number;
    iva_porcentaje: number;
    iva: number;
    total: number;
}

export const calcularPrecio = (meses: number): Precio => {
    const porcentaje = DESCUENTOS.find((d) => meses >= d.desde)?.porcentaje ?? 0;
    const subtotal = MENSUAL * meses;
    const descuento = Math.round((subtotal * porcentaje) / 100);
    const iva = Math.round(((subtotal - descuento) * IVA) / 100);
    return { meses, mensual: MENSUAL, subtotal, descuento_porcentaje: porcentaje, descuento, iva_porcentaje: IVA, iva, total: subtotal - descuento + iva };
};

export const textoPlazo = (meses: number) => (meses === 1 ? '1 mes' : meses === 12 ? '1 año' : `${meses} meses`);

// 136620 → "USD 1.366,20", igual que en los correos
export const dinero = (centavos: number) => {
    const [entero, decimales] = (centavos / 100).toFixed(2).split('.');
    return `USD ${entero.replace(/\B(?=(\d{3})+$)/g, '.')},${decimales}`;
};
