import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleAlert, CircleCheck, Mail, MessageSquarePlus, RefreshCw } from 'lucide-react';
import { diasHasta, fechaLarga, formatearRuc, solicitarMembresia, type EstadoMembresia, type Solicitud } from '../Membresia/membresiaApi';
import { RenovarMembresia } from './RenovarMembresia';

// Portal Cliente → "Mis consultas": estado de la membresía de consulta tributaria, para clientes y miembros que la tienen.
// Cuántas consultas le quedan, hasta cuándo, y el botón para hacer una consulta o renovar. Datos: GET /mi-membresia.

export interface MembresiaPortal {
    ruc: string;
    empresa: string;
    estado: Exclude<EstadoMembresia, 'no_registrado'>;
    es_prueba: boolean;
    limite: number;
    usadas: number;
    restantes: number;
    periodo_inicia: string | null;
    periodo_vence: string | null;
    // Con varios meses pagados, cuándo vuelve a tener sus consultas del mes
    se_renuevan?: string | null;
    acceso_hasta: string | null;
    puede_consultar: boolean;
    // Ya pidió activar, renovar o más consultas (pago manual) y el equipo aún no lo atiende
    solicitud?: Solicitud | null;
    contacto?: { nombre: string; correo: string; telefono: string; ciudad: string; perfil: string };
}

// Mismas etiquetas y colores que la intranet: solo texto
const ESTADOS: Record<MembresiaPortal['estado'], { texto: string; clase: string }> = {
    prueba: { texto: 'Prueba gratis', clase: 'bg-sky-50 text-sky-700' },
    activa: { texto: 'Activa', clase: 'bg-emerald-50 text-emerald-700' },
    por_renovar: { texto: 'Por renovar', clase: 'bg-amber-50 text-amber-700' },
    vencida: { texto: 'Vencida', clase: 'bg-rose-50 text-rose-700' },
    desactivada: { texto: 'Desactivada', clase: 'bg-slate-100 text-slate-600' },
};

// Para hablar con el equipo sin salir del portal (correo de consultores)
export const CORREO_ASESOR =
    'mailto:consultores@mhorizon.com.ec?subject=' + encodeURIComponent('Membresía MHORIZON: consulta desde el Portal Cliente');

const BOTON = 'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60';
const PRIMARIO = `${BOTON} bg-brand-600 text-white shadow-sm hover:bg-brand-700`;
const SECUNDARIO = `${BOTON} border border-slate-200 bg-white text-slate-700 hover:border-brand-600 hover:text-brand-700`;

// Diez casillas, una por consulta: las que quedan en naranja
const Medidor = ({ restantes, limite }: { restantes: number; limite: number }) => (
    <div className="mt-3 flex gap-1" role="img" aria-label={`Quedan ${restantes} de ${limite} consultas`}>
        {Array.from({ length: limite }, (_, i) => (
            <span key={i} className={`h-2 flex-1 rounded-full ${i < restantes ? 'bg-brand-600' : 'bg-slate-200'}`} />
        ))}
    </div>
);

export const TarjetaMembresia = ({ m: inicial }: { m: MembresiaPortal }) => {
    const [renovar, setRenovar] = useState(false);
    // Al solicitar desde el modal, la tarjeta lo refleja sin recargar
    const [solicitud, setSolicitud] = useState<Solicitud | null>(inicial.solicitud ?? null);
    const m = { ...inicial, solicitud };
    const tipoRenovar = m.es_prueba ? 'activacion' : 'renovacion';
    const pedida = solicitud?.tipo === tipoRenovar;
    const [pidiendoMas, setPidiendoMas] = useState(false);

    const porRenovar = m.estado === 'por_renovar';
    const fechaClave = porRenovar ? m.acceso_hasta : m.periodo_vence;
    const dias = diasHasta(fechaClave);
    const vigente = m.estado === 'prueba' || m.estado === 'activa' || porRenovar;
    // El botón de renovar se destaca cuando falta poco, cuando venció o cuando ya no puede consultar
    const urgente = porRenovar || m.estado === 'vencida' || (vigente && dias <= 7);
    const puedeRenovar = m.estado !== 'desactivada';
    const textoRenovar = pedida ? 'Solicitud enviada' : m.es_prueba ? 'Activar membresía' : 'Renovar membresía';

    // Usó todas las consultas del período y sigue vigente: puede pedir más (el equipo las agrega a mano)
    const sinConsultas = (m.estado === 'prueba' || m.estado === 'activa' || porRenovar) && m.restantes === 0;
    const pedirMas = async () => {
        setPidiendoMas(true);
        try {
            setSolicitud((await solicitarMembresia('consultas')).solicitud);
        } catch {
            // Si falla, el botón sigue disponible para intentarlo de nuevo
        } finally {
            setPidiendoMas(false);
        }
    };

    const aviso = (() => {
        if (solicitud?.tipo === 'consultas' && sinConsultas) return { clase: 'border-emerald-200 bg-emerald-50 text-emerald-900', titulo: 'Recibimos su pedido de más consultas', texto: 'Un asesor le escribirá para coordinarlas.', listo: true };
        if (sinConsultas && !pedida) return { clase: 'border-amber-200 bg-amber-50 text-amber-900', titulo: `Usó todas sus consultas de este ${m.se_renuevan ? 'mes' : 'período'}`, texto: m.se_renuevan ? `El ${fechaLarga(m.se_renuevan)} vuelve a tener 10. Si necesita más antes, pídalas y se las agregamos.` : 'Si necesita más antes de renovar, pídalas y se las agregamos.', mas: true };
        if (pedida) return { clase: 'border-emerald-200 bg-emerald-50 text-emerald-900', titulo: `Recibimos su solicitud${solicitud?.fecha ? ` del ${fechaLarga(solicitud.fecha)}` : ''}`, texto: 'Un asesor le enviará la factura y coordinará el pago. Activamos su membresía apenas se confirme.', listo: true };
        if (porRenovar) return { clase: 'border-amber-200 bg-amber-50 text-amber-900', titulo: `Renueve antes del ${fechaLarga(m.acceso_hasta)}`, texto: 'Su período terminó. Mientras tanto puede usar las consultas que le quedan.' };
        if (m.estado === 'vencida') return { clase: 'border-rose-200 bg-rose-50 text-rose-900', titulo: m.es_prueba ? 'Su prueba gratis terminó' : 'Su membresía venció', texto: 'Sus consultas e informes siguen aquí. Para volver a consultar, active su membresía.' };
        if (m.estado === 'desactivada') return { clase: 'border-slate-200 bg-slate-50 text-slate-800', titulo: 'Su membresía está desactivada', texto: 'Si cree que es un error o desea reactivarla, escríbanos y lo resolvemos.' };
        if (vigente && dias <= 7) return { clase: 'border-amber-200 bg-amber-50 text-amber-900', titulo: dias === 0 ? 'Su período termina hoy' : `Su período termina en ${dias} ${dias === 1 ? 'día' : 'días'}`, texto: m.es_prueba ? 'Active su membresía para seguir consultando sin interrupciones.' : 'Renueve ahora y los días que le quedan no se pierden.' };
        return null;
    })();

    return (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white" aria-labelledby="tit-membresia">
            <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 id="tit-membresia" className="text-base font-semibold text-slate-900">Membresía de consulta tributaria</h2>
                        <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${ESTADOS[m.estado].clase}`}>{ESTADOS[m.estado].texto}</span>
                    </div>
                    <p className="mt-0.5 text-sm text-slate-500">{m.empresa} · RUC {formatearRuc(m.ruc)}</p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                    {m.puede_consultar && (
                        <Link to="/consulta-tributaria" className={urgente ? SECUNDARIO : PRIMARIO}>
                            <MessageSquarePlus size={16} /> Hacer una consulta
                        </Link>
                    )}
                    {puedeRenovar ? (
                        <button type="button" onClick={() => setRenovar(true)} className={(urgente || !m.puede_consultar) && !pedida ? PRIMARIO : SECUNDARIO}>
                            {pedida ? <CircleCheck size={16} /> : <RefreshCw size={16} />} {textoRenovar}
                        </button>
                    ) : (
                        <a href={CORREO_ASESOR} className={SECUNDARIO}>
                            <Mail size={16} /> Hablar con un asesor
                        </a>
                    )}
                </div>
            </div>

            <div className="grid border-t border-slate-100 sm:grid-cols-2">
                <div className="p-5">
                    <p className="text-sm text-slate-500">Consultas de este {m.se_renuevan ? 'mes' : 'período'}</p>
                    <p className="mt-1 text-slate-900">
                        <span className="text-2xl font-bold">{m.restantes}</span>
                        <span className="text-sm text-slate-500"> de {m.limite} disponibles</span>
                    </p>
                    <Medidor restantes={m.restantes} limite={m.limite} />
                    <p className="mt-2 text-xs text-slate-500">{m.se_renuevan ? `Vuelve a tener 10 el ${fechaLarga(m.se_renuevan)}. No se acumulan.` : 'No se acumulan para el siguiente período.'}</p>
                </div>
                <div className="border-t border-slate-100 p-5 sm:border-l sm:border-t-0">
                    <p className="text-sm text-slate-500">{porRenovar ? 'Plazo para renovar' : m.es_prueba ? 'Prueba gratis hasta' : 'Membresía hasta'}</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">{fechaLarga(fechaClave)}</p>
                    <p className="mt-1 text-sm text-slate-500">
                        {!vigente ? 'Sin acceso a nuevas consultas' : dias === 0 ? 'Termina hoy' : dias === 1 ? 'Queda 1 día' : `Quedan ${dias} días`}
                    </p>
                </div>
            </div>

            {aviso && (
                <div className={`flex flex-col gap-3 border-t p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${aviso.clase}`} role="status">
                    <div className="flex gap-2.5">
                        {'listo' in aviso ? <CircleCheck size={18} className="mt-0.5 shrink-0" aria-hidden /> : <CircleAlert size={18} className="mt-0.5 shrink-0" aria-hidden />}
                        <div>
                            <p className="text-sm font-semibold">{aviso.titulo}</p>
                            <p className="mt-0.5 text-sm opacity-90">{aviso.texto}</p>
                        </div>
                    </div>
                    {'mas' in aviso ? (
                        <button type="button" onClick={pedirMas} disabled={pidiendoMas} className={`${PRIMARIO} shrink-0`}>
                            {pidiendoMas ? 'Enviando…' : 'Pedir más consultas'}
                        </button>
                    ) : puedeRenovar && !pedida && !('listo' in aviso) && (
                        <button type="button" onClick={() => setRenovar(true)} className={`${PRIMARIO} shrink-0`}>
                            {m.es_prueba ? 'Activar ahora' : 'Renovar ahora'}
                        </button>
                    )}
                </div>
            )}

            {renovar && <RenovarMembresia m={m} onCerrar={() => setRenovar(false)} onSolicitada={setSolicitud} />}
        </section>
    );
};

// Para quien entra como miembro y todavía no tiene membresía de consultas (si pagó y aún no la asociamos)
export const SinMembresia = () => (
    <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
            <h2 className="text-base font-semibold text-slate-900">Aún no tiene una membresía de consulta tributaria</h2>
            <p className="mt-1 text-sm text-slate-500">Active 30 días de prueba con hasta 10 consultas. Si ya pagó la membresía, escríbanos y la activamos.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
            <Link to="/consulta-tributaria" className={PRIMARIO}><MessageSquarePlus size={16} /> Activar mi prueba</Link>
            <a href={CORREO_ASESOR} className={SECUNDARIO}><Mail size={16} /> Hablar con un asesor</a>
        </div>
    </section>
);
