import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { CircleCheck, FileText, LoaderCircle, X } from 'lucide-react';
import { ElegirPlazo } from '../Membresia/ElegirPlazo';
import { fechaLarga, formatearRuc, solicitarMembresia, type Solicitud } from '../Membresia/membresiaApi';

// Activar (al terminar la prueba) o renovar desde el Portal Cliente. Por ahora el pago es manual: el cliente
// elige los meses, confirma sus datos y lo solicita; un asesor le envía la factura y, con el pago confirmado, el equipo activa
// el nuevo período desde la intranet. Los datos ya los tenemos, así que no vuelve a escribir nada.

export interface DatosRenovacion {
    ruc: string;
    empresa: string;
    es_prueba: boolean;
    estado: string;
    periodo_vence: string | null;
    solicitud?: Solicitud | null;
    contacto?: { nombre: string; correo: string; telefono: string; ciudad: string; perfil: string };
}

export const RenovarMembresia = ({ m, onCerrar, onSolicitada }: { m: DatosRenovacion; onCerrar: () => void; onSolicitada?: (s: Solicitud) => void }) => {
    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState('');
    const [hecha, setHecha] = useState(false);
    const [meses, setMeses] = useState(1);
    const activar = m.es_prueba;
    const vigente = m.estado === 'activa';
    const titulo = activar ? 'Activar membresía' : 'Renovar membresía';
    const tipo = activar ? 'activacion' : 'renovacion';
    const yaPedida = m.solicitud?.tipo === tipo;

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

    const solicitar = async () => {
        setEnviando(true);
        setError('');
        try {
            const r = await solicitarMembresia(tipo, undefined, meses);
            setHecha(true);
            onSolicitada?.(r.solicitud);
        } catch (e) {
            setError(axios.isAxiosError(e) && e.response?.data?.message ? String(e.response.data.message) : 'No se pudo enviar su solicitud. Intente de nuevo en unos minutos.');
        } finally {
            setEnviando(false);
        }
    };

    const datos = [
        ['Facturar a', `${m.empresa} · RUC ${formatearRuc(m.ruc)}`],
        ...(m.contacto
            ? [
                ['Contacto', m.contacto.nombre],
                ['Correo', m.contacto.correo],
                ['Celular', m.contacto.telefono],
            ]
            : []),
    ];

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

                {hecha || yaPedida ? (
                    <div className="overflow-y-auto px-6 pb-6 pt-8 text-center sm:px-7" role="status">
                        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                            <CircleCheck size={26} />
                        </span>
                        <h2 id="renovar-titulo" className="mt-4 text-xl font-bold text-navy-900">Solicitud recibida</h2>
                        <p className="mx-auto mt-2 max-w-[22rem] text-sm leading-relaxed text-slate-600">
                            {yaPedida && !hecha && m.solicitud?.fecha ? `La recibimos el ${fechaLarga(m.solicitud.fecha)}. ` : ''}
                            Un asesor de MHORIZON le enviará la factura
                            {m.contacto ? <> a <span className="font-semibold text-navy-900">{m.contacto.correo}</span></> : null} y coordinará el pago con usted.
                        </p>
                        <p className="mx-auto mt-3 max-w-[22rem] rounded-lg bg-slate-50 px-4 py-3 text-[0.85rem] leading-relaxed text-slate-600">
                            Apenas se confirme el pago activamos su {activar ? 'membresía' : 'nuevo período'} y se lo avisamos por correo.
                        </p>
                        <button
                            type="button"
                            onClick={onCerrar}
                            className="mt-6 w-full cursor-pointer rounded-xl bg-navy-900 px-4 py-3 text-[0.95rem] font-semibold text-white transition hover:bg-navy-800"
                        >
                            Entendido
                        </button>
                    </div>
                ) : (
                    <>
                    <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-5 pt-6 sm:px-7">
                        <h2 id="renovar-titulo" className="pr-8 text-xl font-bold text-navy-900">{titulo}</h2>
                        <p className="mt-1 text-sm text-slate-500">
                            {activar
                                ? 'Continúe con nuestros especialistas después de su prueba.'
                                : vigente && m.periodo_vence
                                    ? `Su período actual termina el ${fechaLarga(m.periodo_vence)}. Los días que le quedan no se pierden.`
                                    : 'Retome sus consultas con nuestros especialistas.'}
                        </p>

                        <div className="mt-5">
                            <ElegirPlazo meses={meses} onMeses={setMeses} disabled={enviando} />
                        </div>
                        <p className="mt-3 text-sm text-slate-500">Hasta 10 consultas tributarias o contables al mes, respondidas por escrito.</p>

                        <dl className="mt-5 space-y-2 border-t border-slate-100 pt-5 text-sm">
                            {datos.map(([k, v]) => (
                                <div key={k} className="flex gap-3">
                                    <dt className="w-24 shrink-0 text-slate-500">{k}</dt>
                                    <dd className="min-w-0 break-words font-medium text-slate-800">{v}</dd>
                                </div>
                            ))}
                        </dl>
                        <p className="mt-4 text-[0.82rem] leading-relaxed text-slate-500">
                            Un asesor le enviará la factura y coordinará el pago con usted. Activamos su {activar ? 'membresía' : 'nuevo período'} apenas se confirme.
                        </p>
                    </div>
                    {/* El botón queda siempre a la vista, aunque el contenido no quepa en la pantalla */}
                    <div className="border-t border-slate-100 px-6 py-4 sm:px-7">
                        {error && <p role="alert" className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
                        <button
                            type="button"
                            onClick={solicitar}
                            disabled={enviando}
                            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-[0.95rem] font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {enviando ? <LoaderCircle size={18} className="animate-spin" /> : <FileText size={18} />}
                            {enviando ? 'Enviando…' : activar ? 'Solicitar activación' : 'Solicitar renovación'}
                        </button>
                    </div>
                    </>
                )}
            </div>
        </div>,
        document.body,
    );
};
