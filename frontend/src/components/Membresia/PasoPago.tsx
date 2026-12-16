import { useEffect, useState } from 'react'
import type { DatosPago } from './useFormMembresia'

declare global {
    interface Window {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        PPaymentButtonBox?: any;
    }
}

const CSS_PAYPHONE = 'https://cdn.payphonetodoesposible.com/box/v2.0/payphone-payment-box.css';
const JS_PAYPHONE = 'https://cdn.payphonetodoesposible.com/box/v2.0/payphone-payment-box.js';

let carga: Promise<void> | null = null;
const cargarCajita = () => {
    if(window.PPaymentButtonBox) return Promise.resolve();
    if(!carga){
        carga = new Promise<void>((resolve, reject) => {
            if (!document.querySelector(`link[href="${CSS_PAYPHONE}"]`)){
                const link = document.createElement('link');
                link.rel = 'stylesheet';
                link.href = CSS_PAYPHONE;
                document.head.appendChild(link)
            }
            const script = document.createElement('script');
            script.type = 'module';
            script.src = JS_PAYPHONE;
            script.onload = () => resolve();
            script.onerror = () => {
                carga = null;
                reject(new Error('No se pudo cargar PayPhone'));
            };
            document.head.appendChild(script);
        });
    }
    return carga;
};

const dinero = (centavos: number) =>
    (centavos / 100).toLocaleString('es-EC', {style:'currency', currency:'USD'});

interface PasoPagoProps {
    pago: DatosPago;
    onVolver: () => void;
    // Para la renovación desde el portal; sin estos datos se ve igual que siempre
    titulo?: string;
    concepto?: string;
    textoVolver?: string;
    textoReintentar?: string;
    // Dentro de un diálogo de la intranet o del portal: sin márgenes propios y con títulos de aplicación
    compacto?: boolean;
}
export const PasoPago = ({ pago, onVolver, titulo = 'Active su membresía', concepto = 'Membresía MHORIZON · primer mes', textoVolver = '← Volver a mis datos', textoReintentar = 'Continuar al pago', compacto = false }: PasoPagoProps) =>{
    const [estado, setEstado] = useState<'cargando' | 'listo' | 'error'>('cargando');

    useEffect(() => {
        let activo = true;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setEstado('cargando');
        cargarCajita()
            .then(() => {
                if (!activo || !window.PPaymentButtonBox) return;
                const contenedor = document.getElementById('pp-button');
                if (contenedor) contenedor.innerHTML = '';
                new window.PPaymentButtonBox({
                    token: pago.token,
                    storeId: pago.storeId,
                    clientTransactionId: pago.clientTransactionId,
                    amount: pago.amount,               // total en centavos
                    amountWithTax: pago.amountWithTax, // base que paga IVA
                    amountWithoutTax: 0,
                    tax: pago.tax,                     // valor del IVA
                    currency: pago.currency,
                    reference: pago.reference,
                    lang: 'es',
                    timeZone: -5,
                    defaultMethod: 'card',
                }).render('pp-button');
                setEstado('listo');
            })
            .catch(() => activo && setEstado('error'));
        return () => {
            activo = false;
        };
    }, [pago]);

    return (
        <div className={compacto ? 'flex flex-col gap-5' : 'p-7 sm:p-10 lg:p-12 flex flex-col gap-6'}>
            {compacto ? (
                <div className="pr-10">
                    <h2 className="text-xl font-bold text-navy-900">{titulo}</h2>
                    <p className="mt-1 text-sm text-slate-500">El pago lo procesa PayPhone. MHORIZON no recibe ni guarda los datos de su tarjeta.</p>
                </div>
            ) : (
            <div className="border-b border-gray-100 pb-6 pr-10">
                <p className="text-orange-500 font-bold text-[0.8rem] uppercase tracking-widest mb-2 font-jakarta">PAGO SEGURO</p>
                <h2 className="text-[#151E28] text-3xl sm:text-4xl font-extrabold tracking-tighter leading-tight">{titulo}</h2>
                <p className="text-gray-500 mt-2.5 text-[1.05rem] font-light texto-desc">
                    El pago lo procesa PayPhone. MHORIZON no recibe ni guarda los datos de su tarjeta.
                </p>
            </div>
            )}

            <div className={compacto ? 'rounded-xl border border-slate-200 p-4 text-sm' : 'rounded-2xl bg-gray-50 border border-gray-100 p-5 text-[0.95rem]'}>
                <p className="font-semibold text-[#151E28] mb-3">{concepto}</p>
                <div className="flex justify-between text-gray-500"><span>Subtotal</span><span>{dinero(pago.amountWithTax)}</span></div>
                <div className="flex justify-between text-gray-500"><span>IVA {pago.iva}%</span><span>{dinero(pago.tax)}</span></div>
                <div className={`flex justify-between font-bold text-[#151E28] border-t border-gray-200 mt-3 pt-3 ${compacto ? 'text-base' : 'text-lg'}`}>
                    <span>Total</span><span>{dinero(pago.amount)}</span>
                </div>
            </div>

            {estado === 'cargando' && <p className="text-center text-sm text-gray-400">Cargando el formulario de pago...</p>}
            {estado === 'error' && (
                <div className="bg-red-50 text-red-600 border border-red-200 p-3 rounded-xl text-sm text-center">
                    No se pudo cargar el formulario de pago. Revise su conexión e intente de nuevo.
                </div>
            )}

            <div id="pp-button" className={compacto ? 'min-h-[100px]' : 'min-h-[120px]'} />

            <p className="text-center text-gray-400 text-[0.8rem]">
                Este formulario de pago vence en 10 minutos. Si vence, vuelva atrás y presione otra vez “{textoReintentar}”.
            </p>

            <button type="button" onClick={onVolver} className={compacto ? 'cursor-pointer self-center text-sm font-medium text-slate-600 hover:text-brand-700' : 'cursor-pointer text-sm text-gray-500 hover:text-orange-500 underline'}>
                {textoVolver}
            </button>
        </div>
    );
};
