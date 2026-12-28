import { useId, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { MESES_MAXIMO, calcularPrecio, dinero, textoPlazo, type Precio } from './plazo';

// Cuánto tiempo se contrata la membresía y cuánto se paga. Lo usan la compra desde la web y la activación o renovación del Portal Cliente.

const HABITUALES = [1, 6, 12];

const Linea = ({ texto, monto, clase = '' }: { texto: string; monto: string; clase?: string }) => (
    <div className={`flex items-baseline justify-between gap-4 ${clase}`}>
        <dt>{texto}</dt>
        <dd className="shrink-0 tabular-nums">{monto}</dd>
    </div>
);

export const DetallePago = ({ precio: p }: { precio: Precio }) => (
    <dl className="space-y-1.5 rounded-lg bg-slate-50 px-4 py-3.5 text-[0.88rem] text-slate-600" aria-live="polite">
        <Linea texto={p.meses === 1 ? '1 mes' : `${p.meses} meses × ${dinero(p.mensual)}`} monto={dinero(p.subtotal)} />
        {p.descuento > 0 && <Linea texto={`Descuento (${p.descuento_porcentaje} %)`} monto={`− ${dinero(p.descuento)}`} clase="text-emerald-700" />}
        <Linea texto={`IVA (${p.iva_porcentaje} %)`} monto={dinero(p.iva)} />
        <Linea texto="Total a pagar" monto={dinero(p.total)} clase="border-t border-slate-200 pt-2 text-base font-bold text-navy-900" />
    </dl>
);

export const ElegirPlazo = ({ meses, onMeses, disabled }: { meses: number; onMeses: (m: number) => void; disabled?: boolean }) => {
    const nombre = useId();
    const [otro, setOtro] = useState(!HABITUALES.includes(meses));
    const precio = calcularPrecio(meses);

    const fila = (marcada: boolean) =>
        `flex min-h-13 cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-2.5 transition has-focus-visible:ring-4 has-focus-visible:ring-brand-600/15 ${
            marcada ? 'border-brand-600 bg-brand-50/50' : 'border-slate-300 hover:border-slate-400'
        }`;

    return (
        <div className="space-y-4">
            <fieldset disabled={disabled}>
                <legend className="mb-2 text-[0.84rem] font-semibold text-navy-900">¿Por cuánto tiempo?</legend>
                <div className="space-y-2">
                    {HABITUALES.map((m, i) => {
                        const p = calcularPrecio(m);
                        const marcada = !otro && meses === m;
                        return (
                            <label key={m} className={fila(marcada)}>
                                <input
                                    id={i === 0 ? 'plazo-primero' : undefined}
                                    type="radio"
                                    name={nombre}
                                    checked={marcada}
                                    onChange={() => { setOtro(false); onMeses(m); }}
                                    className="h-4 w-4 shrink-0 accent-brand-600"
                                />
                                <span className="min-w-0 flex-1">
                                    <span className="block text-[0.94rem] font-semibold text-navy-900">{textoPlazo(m)}</span>
                                    {p.descuento > 0 && <span className="block text-[0.8rem] text-emerald-700">{p.descuento_porcentaje} % de descuento</span>}
                                </span>
                                <span className="shrink-0 text-right text-[0.88rem] tabular-nums text-slate-600">{dinero(p.subtotal - p.descuento)} + IVA</span>
                            </label>
                        );
                    })}
                    <div className={`${fila(otro)} flex-wrap`}>
                        <label className="flex flex-1 cursor-pointer items-center gap-3 text-[0.94rem] font-semibold text-navy-900">
                            <input
                                type="radio"
                                name={nombre}
                                checked={otro}
                                onChange={() => { setOtro(true); if (HABITUALES.includes(meses)) onMeses(3); }}
                                className="h-4 w-4 shrink-0 accent-brand-600"
                            />
                            Otra cantidad de meses
                        </label>
                        {otro && (
                            <span className="flex items-center gap-1" role="group" aria-label="Cantidad de meses">
                                <button type="button" onClick={() => onMeses(meses - 1)} disabled={meses <= 1} aria-label="Un mes menos" className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg border border-slate-300 bg-white text-slate-700 transition hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-40">
                                    <Minus size={15} />
                                </button>
                                <output className="w-9 text-center text-base font-semibold tabular-nums text-navy-900" aria-live="polite">{meses}</output>
                                <button type="button" onClick={() => onMeses(meses + 1)} disabled={meses >= MESES_MAXIMO} aria-label="Un mes más" className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg border border-slate-300 bg-white text-slate-700 transition hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-40">
                                    <Plus size={15} />
                                </button>
                            </span>
                        )}
                    </div>
                </div>
            </fieldset>
            <DetallePago precio={precio} />
        </div>
    );
};
