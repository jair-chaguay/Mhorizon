import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { CreditCard, LoaderCircle, MessageCircle, X } from 'lucide-react';
import api from '../../api/axios';
import { PasoPago } from '../Membresia/PasoPago';
import type { DatosPago } from '../Membresia/useFormMembresia';
import { PRECIO_MENSUAL, fechaLarga, formatearRuc } from '../Membresia/membresiaApi';

// Renovar (o activar, al terminar la prueba) desde el Portal de Miembros: los datos ya los tenemos, así que el
// cliente solo confirma y paga con PayPhone. El equipo activa el nuevo período desde la intranet al confirmar el pago.

export interface DatosRenovacion {
    ruc: string;
    empresa: string;
    es_prueba: boolean;
    estado: string;
    periodo_vence: string | null;
    contacto?: { nombre: string; correo: string; telefono: string; ciudad: string; perfil: string };
}

const WHATSAPP_RENOVAR = (ruc: string) =>
    'https://wa.me/593983643310?text=' +
    encodeURIComponent(`Hola, quisiera renovar la membresía de mi empresa (RUC ${ruc}) por transferencia.`);

export const RenovarMembresia = ({ m, onCerrar }: { m: DatosRenovacion; onCerrar: () => void }) => {
    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState('');
    const [pago, setPago] = useState<DatosPago | null>(null);
    const activar = m.es_prueba;
    const vigente = m.estado === 'activa';
    const titulo = activar ? 'Activar membresía' : 'Renovar membresía';

    useEffect(() => {
        const alTeclear = (e: KeyboardEvent) => e.key === 'Escape' && !enviando && onCerrar();
        document.addEventListener('keydown', alTeclear);
        const antes = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', alTeclear);
            document.body.style.overflow = antes;
        };
    }, [enviando, onCerrar]);

    const pagar = async () => {
        if (!m.contacto) return;
        setEnviando(true);
        setError('');
        try {
            const { data } = await api.post('/membresia/pago/iniciar', {
                ...m.contacto,
                empresa: m.empresa,
                mensaje: `${activar ? 'Activación' : 'Renovación'} desde el Portal de Miembros · RUC ${m.ruc}`,
                renovacion: !activar,
            });
            setPago(data);
        } catch (e) {
            setError(axios.isAxiosError(e) && e.response?.data?.message ? String(e.response.data.message) : 'No se pudo iniciar el pago. Intente de nuevo en unos minutos.');
        } finally {
            setEnviando(false);
        }
    };

    const datos = m.contacto
        ? [
            ['Empresa', `${m.empresa} · RUC ${formatearRuc(m.ruc)}`],
            ['A nombre de', m.contacto.nombre],
            ['Correo', m.contacto.correo],
            ['Celular', m.contacto.telefono],
        ]
        : [];

    return createPortal(
        <div className="font-intranet fixed inset-0 z-[70] flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4" onClick={() => !enviando && onCerrar()}>
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="renovar-titulo"
                onClick={(e) => e.stopPropagation()}
                className="relative flex max-h-[94vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white text-slate-800 shadow-2xl sm:max-w-[460px] sm:rounded-2xl"
            >
                <button type="button" onClick={onCerrar} aria-label="Cerrar" className="absolute right-4 top-4 z-10 cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                    <X size={18} />
                </button>

                {pago ? (
                    <div className="overflow-y-auto px-6 pb-6 pt-6 sm:px-7">
                        <PasoPago
                            pago={pago}
                            onVolver={() => setPago(null)}
                            titulo={titulo}
                            concepto={`Membresía MHORIZON · ${activar ? 'primer mes' : 'renovación'}`}
                            textoVolver="Volver"
                            textoReintentar="Pagar en línea"
                            compacto
                        />
                    </div>
                ) : (
                    <div className="overflow-y-auto px-6 pb-6 pt-6 sm:px-7">
                        <h2 id="renovar-titulo" className="pr-8 text-xl font-bold text-navy-900">{titulo}</h2>
                        <p className="mt-1 text-sm text-slate-500">
                            {activar
                                ? 'Continúe con nuestros especialistas después de su prueba.'
                                : vigente && m.periodo_vence
                                    ? `Su período actual termina el ${fechaLarga(m.periodo_vence)}. Los días que le quedan no se pierden.`
                                    : 'Al confirmarse el pago activamos su nuevo período.'}
                        </p>

                        <div className="mt-5 rounded-xl border border-slate-200 p-4">
                            <div className="flex items-baseline justify-between gap-3">
                                <p className="font-semibold text-navy-900">Membresía MHORIZON</p>
                                <p className="whitespace-nowrap font-semibold text-navy-900">{PRECIO_MENSUAL}</p>
                            </div>
                            <p className="mt-1 text-sm text-slate-500">30 días con hasta 10 consultas tributarias o contables, respondidas por escrito.</p>
                        </div>

                        {datos.length > 0 && (
                            <dl className="mt-4 space-y-2 text-sm">
                                {datos.map(([k, v]) => (
                                    <div key={k} className="flex gap-3">
                                        <dt className="w-24 shrink-0 text-slate-500">{k}</dt>
                                        <dd className="min-w-0 break-words font-medium text-slate-800">{v}</dd>
                                    </div>
                                ))}
                            </dl>
                        )}

                        {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

                        <button
                            type="button"
                            onClick={pagar}
                            disabled={enviando || !m.contacto}
                            className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-[0.95rem] font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {enviando ? <LoaderCircle size={18} className="animate-spin" /> : <CreditCard size={18} />}
                            {enviando ? 'Preparando el pago…' : 'Pagar en línea'}
                        </button>
                        <a
                            href={WHATSAPP_RENOVAR(m.ruc)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-navy-900"
                        >
                            <MessageCircle size={16} /> Prefiero pagar por transferencia
                        </a>
                        <p className="mt-3 text-center text-xs leading-relaxed text-slate-500">
                            El pago lo procesa PayPhone. Cuando se confirme, activamos su membresía y le avisamos por correo.
                        </p>
                    </div>
                )}
            </div>
        </div>,
        document.body,
    );
};
