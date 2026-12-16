import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { createPortal } from 'react-dom';
import {
  AlertTriangle, CalendarPlus, CheckCircle2, ChevronRight, FileText, Inbox, Loader2, Mail, Minus, Phone, Plus,
  Power, PowerOff, RefreshCw, Save, Search, UserRound, X,
} from 'lucide-react';
import api from '../../../../api/axios';

// Intranet (roles 1 y 3): clientes registrados en la consultoría. La tabla solo muestra lo necesario para ubicar a
// cada cliente; todo lo que se hace con una membresía (activar días, agregar consultas, desactivar) está en su panel.

type Estado = 'prueba' | 'activa' | 'por_renovar' | 'vencida' | 'desactivada';
type Filtro = 'todas' | Estado;

interface Membresia {
  id: number;
  ruc: string;
  empresa: string;
  nombre: string;
  correo: string;
  telefono: string;
  ciudad: string;
  perfil: string;
  estado: Estado;
  origen: 'prueba' | 'pago';
  activa: boolean;
  limite: number;
  limite_base: number;
  consultas_extra: number;
  usadas: number;
  consultas_total: number;
  periodo_inicia: string;
  periodo_vence: string;
  gracia_hasta: string | null;
  ultimo_pago: string | null;
  puede_reactivar: boolean;
  dias_restantes: number;
  dias_periodo: number;
  tiene_usuario: boolean;
  notas: string | null;
  creada: string;
}

interface Evento { id: number; tipo: string; detalle: string | null; por: string; vence: string | null; fecha: string }
interface ConsultaResumen { id: number; numero: string; tipo: string | null; asunto: string | null; resumen: string; estado: 'respondida' | 'en_revision'; creada: string }
interface Detalle extends Membresia { eventos: Evento[]; consultas: ConsultaResumen[] }
interface Resumen { total: number; prueba: number; activa: number; por_renovar: number; vencida: number; desactivada: number }

type Dialogo = 'activar' | 'consultas' | 'desactivar' | 'reactivar';

const ESTADOS: Record<Estado, { texto: string; clase: string; punto: string }> = {
  prueba: { texto: 'En prueba', clase: 'bg-sky-50 text-sky-700', punto: 'bg-sky-500' },
  activa: { texto: 'Activa', clase: 'bg-emerald-50 text-emerald-700', punto: 'bg-emerald-500' },
  por_renovar: { texto: 'Por renovar', clase: 'bg-amber-50 text-amber-700', punto: 'bg-amber-500' },
  vencida: { texto: 'Vencida', clase: 'bg-rose-50 text-rose-700', punto: 'bg-rose-500' },
  desactivada: { texto: 'Desactivada', clase: 'bg-slate-100 text-slate-600', punto: 'bg-slate-400' },
};

const PESTANAS: { id: Filtro; texto: string }[] = [
  { id: 'todas', texto: 'Todas' },
  { id: 'prueba', texto: 'En prueba' },
  { id: 'activa', texto: 'Activas' },
  { id: 'por_renovar', texto: 'Por renovar' },
  { id: 'vencida', texto: 'Vencidas' },
  { id: 'desactivada', texto: 'Desactivadas' },
];

const TIPO_EVENTO: Record<string, string> = {
  registro: 'Se registró',
  pago: 'Activada con pago',
  consultas: 'Consultas agregadas',
  reactivacion: 'Reactivada',
  desactivacion: 'Desactivada',
};

const DIAS_RAPIDOS = [30, 60, 90, 180, 365];
const DIAS_MAXIMO = 730;
const EXTRA_MAXIMO = 50;
const PLAZO_PAGO = 10;
const DIA = 86_400_000;

const fecha = (f: string | number | Date | null) => (f ? new Date(f).toLocaleDateString('es-EC', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const fechaHora = (f: string | null) => (f ? new Date(f).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const CAMPO = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15';
const BOTON = 'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50';

const mensajeError = (e: unknown, porDefecto: string) => {
  if (!axios.isAxiosError(e)) return porDefecto;
  const d = e.response?.data as { message?: string; errors?: Record<string, string[]> } | undefined;
  return (d?.errors && Object.values(d.errors)[0]?.[0]) || d?.message || porDefecto;
};

const vigente = (m: Membresia) => (m.estado === 'prueba' || m.estado === 'activa') && m.dias_periodo > 0;
const puedeConsultar = (m: Membresia) => m.estado === 'prueba' || m.estado === 'activa' || m.estado === 'por_renovar';

const Insignia = ({ estado }: { estado: Estado }) => (
  <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${ESTADOS[estado].clase}`}>
    <span className={`h-1.5 w-1.5 rounded-full ${ESTADOS[estado].punto}`} /> {ESTADOS[estado].texto}
  </span>
);

const Consultas = ({ m }: { m: Membresia }) => (
  <div className="min-w-28">
    <p className="text-xs text-slate-600">
      <span className="font-semibold text-slate-800">{m.usadas}</span> de {m.limite}
      {m.consultas_extra > 0 && <span className="ml-1.5 rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700">+{m.consultas_extra} extra</span>}
    </p>
    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
      <div className={`h-full rounded-full ${m.usadas >= m.limite ? 'bg-rose-500' : 'bg-brand-600'}`} style={{ width: `${Math.min(100, (m.usadas / Math.max(1, m.limite)) * 100)}%` }} />
    </div>
  </div>
);

// Fecha de vencimiento con lo que importa debajo: cuántos días quedan o hasta cuándo puede pagar
const Vence = ({ m }: { m: Membresia }) => (
  <div className="whitespace-nowrap">
    <p className="text-sm text-slate-700">{fecha(m.periodo_vence)}</p>
    <p className={`text-xs ${m.estado === 'por_renovar' ? 'text-amber-700' : 'text-slate-400'}`}>
      {m.estado === 'por_renovar' && m.gracia_hasta
        ? `Plazo de pago hasta ${fecha(m.gracia_hasta)}`
        : m.activa && m.dias_periodo > 0
          ? `Quedan ${plural(m.dias_periodo, 'día', 'días')}`
          : m.estado === 'vencida' ? 'Sin acceso' : ''}
    </p>
  </div>
);

// ------------------------------------------------------------------------------------------- Activar días
const DialogoActivar = ({ m, onCerrar, onHecho }: { m: Membresia; onCerrar: () => void; onHecho: (texto: string) => void }) => {
  const [dias, setDias] = useState('30');
  const [desde, setDesde] = useState<'hoy' | 'vencimiento'>(m.estado === 'activa' && m.origen === 'pago' ? 'vencimiento' : 'hoy');
  const [nota, setNota] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [ahora] = useState(() => Date.now()); // hora en que se abrió el diálogo, para calcular las fechas

  const n = Number(dias);
  const valido = Number.isInteger(n) && n >= 1 && n <= DIAS_MAXIMO;
  const base = desde === 'vencimiento' && vigente(m) ? new Date(m.periodo_vence).getTime() : ahora;
  const vence = base + (valido ? n : 0) * DIA;

  const activar = async () => {
    if (!valido) return setError(`Escriba un número de días entre 1 y ${DIAS_MAXIMO}.`);
    setEnviando(true);
    setError('');
    try {
      await api.post(`/membresias/${m.id}/activar`, { modo: 'pago', dias: n, desde: vigente(m) ? desde : 'hoy', nota: nota.trim() || undefined });
      onHecho(`${m.empresa}: activa hasta el ${fecha(vence)} con ${m.limite_base} consultas.`);
    } catch (e) {
      setError(mensajeError(e, 'No se pudo activar. Intente de nuevo.'));
      setEnviando(false);
    }
  };

  return (
    <Ventana titulo="Activar membresía" subtitulo={`${m.empresa} · RUC ${m.ruc}`} onCerrar={onCerrar} enviando={enviando}>
      <fieldset>
        <legend className="text-sm font-medium text-slate-700">Días que pagó</legend>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {DIAS_RAPIDOS.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={n === d}
              onClick={() => { setDias(String(d)); setError(''); }}
              className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm transition ${n === d ? 'border-brand-600 bg-brand-50 font-semibold text-brand-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}
            >
              {d}
            </button>
          ))}
          <label className="ml-1 flex items-center gap-2 text-sm text-slate-500">
            <span className="sr-only">Otra cantidad de días</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={DIAS_MAXIMO}
              value={dias}
              onChange={(e) => { setDias(e.target.value); setError(''); }}
              onFocus={(e) => e.currentTarget.select()}
              aria-invalid={!valido}
              className={`${CAMPO} w-24 py-1.5`}
            />
            días
          </label>
        </div>
      </fieldset>

      {vigente(m) && (
        <fieldset className="mt-4">
          <legend className="text-sm font-medium text-slate-700">Contar los días desde</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {([
              ['hoy', 'Hoy', 'Empieza un período nuevo hoy'],
              ['vencimiento', 'Su vencimiento', `Se suman a los ${plural(m.dias_periodo, 'día', 'días')} que le quedan`],
            ] as const).map(([valor, titulo, ayuda]) => (
              <label key={valor} className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-sm transition ${desde === valor ? 'border-brand-600 bg-brand-50/50' : 'border-slate-200 hover:border-slate-300'}`}>
                <input type="radio" name="desde" checked={desde === valor} onChange={() => setDesde(valor)} className="mt-0.5 accent-brand-600" />
                <span>
                  <span className="block font-medium text-slate-800">{titulo}</span>
                  <span className="block text-xs text-slate-500">{ayuda}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <label className="mt-4 block text-sm font-medium text-slate-700">
        Referencia del pago <span className="font-normal text-slate-400">(opcional)</span>
        <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={150} placeholder="Transferencia, factura 001-001-000123" className={`${CAMPO} mt-1.5`} />
      </label>

      <div className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600" aria-live="polite">
        {valido ? (
          <>
            Activa hasta el <b className="text-slate-800">{fecha(vence)}</b> con <b className="text-slate-800">{m.limite_base} consultas</b>.
            Plazo para el siguiente pago: hasta el {fecha(vence + PLAZO_PAGO * DIA)}.
            <span className="mt-1 block text-xs text-slate-500">Las consultas que no usó en el período anterior no se acumulan.</span>
          </>
        ) : (
          <span className="text-rose-700">Escriba un número de días entre 1 y {DIAS_MAXIMO}.</span>
        )}
      </div>

      <Pie error={error} enviando={enviando} onCerrar={onCerrar} onConfirmar={activar} texto={valido ? `Activar ${plural(n, 'día', 'días')}` : 'Activar'} deshabilitado={!valido} />
    </Ventana>
  );
};

// ------------------------------------------------------------------------------------------- Agregar consultas
const DialogoConsultas = ({ m, onCerrar, onHecho }: { m: Membresia; onCerrar: () => void; onHecho: (texto: string) => void }) => {
  const [cantidad, setCantidad] = useState(1);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const disponibles = Math.max(0, m.limite - m.usadas);
  const hasta = m.estado === 'por_renovar' && m.gracia_hasta ? m.gracia_hasta : m.periodo_vence;

  const agregar = async () => {
    setEnviando(true);
    setError('');
    try {
      await api.post(`/membresias/${m.id}/consultas`, { cantidad, motivo: motivo.trim() || undefined });
      onHecho(`${m.empresa}: ${plural(cantidad, 'consulta agregada', 'consultas agregadas')}. Ahora tiene ${disponibles + cantidad} disponibles.`);
    } catch (e) {
      setError(mensajeError(e, 'No se pudieron agregar las consultas.'));
      setEnviando(false);
    }
  };

  const cambiar = (n: number) => setCantidad(Math.max(1, Math.min(EXTRA_MAXIMO, n)));

  return (
    <Ventana titulo="Agregar consultas" subtitulo={`${m.empresa} · usó ${m.usadas} de ${m.limite}`} onCerrar={onCerrar} enviando={enviando}>
      <p className="text-sm font-medium text-slate-700" id="cantidad-etiqueta">Cantidad</p>
      <div className="mt-2 flex items-center gap-2" role="group" aria-labelledby="cantidad-etiqueta">
        <button type="button" onClick={() => cambiar(cantidad - 1)} disabled={cantidad <= 1} aria-label="Una menos" className={`${BOTON} border border-slate-200 px-2.5 text-slate-600 hover:bg-slate-50`}><Minus size={16} /></button>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={EXTRA_MAXIMO}
          value={cantidad}
          onChange={(e) => cambiar(Number(e.target.value) || 1)}
          onFocus={(e) => e.currentTarget.select()}
          aria-label="Consultas a agregar"
          className={`${CAMPO} w-20 text-center text-base font-semibold`}
        />
        <button type="button" onClick={() => cambiar(cantidad + 1)} disabled={cantidad >= EXTRA_MAXIMO} aria-label="Una más" className={`${BOTON} border border-slate-200 px-2.5 text-slate-600 hover:bg-slate-50`}><Plus size={16} /></button>
      </div>

      <label className="mt-4 block text-sm font-medium text-slate-700">
        Motivo <span className="font-normal text-slate-400">(opcional)</span>
        <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={150} placeholder="Cierre de mes, pago adicional" className={`${CAMPO} mt-1.5`} />
      </label>

      <div className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600" aria-live="polite">
        Tendrá <b className="text-slate-800">{plural(disponibles + cantidad, 'consulta disponible', 'consultas disponibles')}</b> hasta el {fecha(hasta)}.
        <span className="mt-1 block text-xs text-slate-500">Valen solo para este período: no pasan al siguiente.</span>
      </div>

      <Pie error={error} enviando={enviando} onCerrar={onCerrar} onConfirmar={agregar} texto={`Agregar ${plural(cantidad, 'consulta', 'consultas')}`} />
    </Ventana>
  );
};

// ------------------------------------------------------------------------------------------- Desactivar / reactivar
const DialogoEstado = ({ m, modo, onCerrar, onHecho }: { m: Membresia; modo: 'desactivar' | 'reactivar'; onCerrar: () => void; onHecho: (texto: string) => void }) => {
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const confirmar = async () => {
    setEnviando(true);
    setError('');
    try {
      if (modo === 'desactivar') await api.post(`/membresias/${m.id}/desactivar`, { motivo: motivo.trim() || undefined });
      else await api.post(`/membresias/${m.id}/activar`, { modo: 'reactivar' });
      onHecho(modo === 'desactivar' ? `${m.empresa}: desactivada.` : `${m.empresa}: reactivada.`);
    } catch (e) {
      setError(mensajeError(e, 'No se pudo completar la acción.'));
      setEnviando(false);
    }
  };

  return (
    <Ventana titulo={modo === 'desactivar' ? 'Desactivar membresía' : 'Reactivar membresía'} subtitulo={`${m.empresa} · RUC ${m.ruc}`} onCerrar={onCerrar} enviando={enviando}>
      <p className="text-sm leading-relaxed text-slate-600">
        {modo === 'desactivar'
          ? 'El cliente no podrá enviar consultas mientras esté desactivada. Conserva su usuario y su historial, y puede reactivarla mientras le queden días.'
          : `Vuelve a quedar activa con lo que le quedaba: hasta el ${fecha(m.estado === 'desactivada' && m.gracia_hasta ? m.gracia_hasta : m.periodo_vence)} y ${plural(Math.max(0, m.limite - m.usadas), 'consulta', 'consultas')}.`}
      </p>
      {modo === 'desactivar' && (
        <label className="mt-4 block text-sm font-medium text-slate-700">
          Motivo <span className="font-normal text-slate-400">(opcional)</span>
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200} placeholder="Falta de pago, pidió pausar" className={`${CAMPO} mt-1.5`} />
        </label>
      )}
      <Pie error={error} enviando={enviando} onCerrar={onCerrar} onConfirmar={confirmar} texto={modo === 'desactivar' ? 'Desactivar' : 'Reactivar'} peligro={modo === 'desactivar'} />
    </Ventana>
  );
};

const Ventana = ({ titulo, subtitulo, onCerrar, enviando, children }: { titulo: string; subtitulo: string; onCerrar: () => void; enviando: boolean; children: React.ReactNode }) => {
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => e.key === 'Escape' && !enviando && onCerrar();
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [enviando, onCerrar]);

  // Se dibuja sobre toda la intranet (fuera del contenedor con scroll) para que la barra superior no la tape
  return createPortal(
    <div className="font-intranet fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 text-slate-800" onClick={() => !enviando && onCerrar()}>
      <div role="dialog" aria-modal="true" aria-labelledby="dialogo-titulo" onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <h3 id="dialogo-titulo" className="text-base font-semibold text-slate-800">{titulo}</h3>
        <p className="mb-4 mt-0.5 text-sm text-slate-500">{subtitulo}</p>
        {children}
      </div>
    </div>,
    document.body,
  );
};

const Pie = ({ error, enviando, onCerrar, onConfirmar, texto, peligro, deshabilitado }: { error: string; enviando: boolean; onCerrar: () => void; onConfirmar: () => void; texto: string; peligro?: boolean; deshabilitado?: boolean }) => (
  <>
    {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
    <div className="mt-5 flex justify-end gap-2">
      <button type="button" onClick={onCerrar} disabled={enviando} className={`${BOTON} border border-slate-200 text-slate-700 hover:bg-slate-50`}>Cancelar</button>
      <button type="button" onClick={onConfirmar} disabled={enviando || deshabilitado} className={`${BOTON} font-semibold text-white ${peligro ? 'bg-rose-600 hover:bg-rose-700' : 'bg-brand-600 hover:bg-brand-700'}`}>
        {enviando && <Loader2 size={15} className="animate-spin" />} {texto}
      </button>
    </div>
  </>
);

// ------------------------------------------------------------------------------------------- Vista
const Membresias: React.FC = () => {
  const [lista, setLista] = useState<Membresia[]>([]);
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [busqueda, setBusqueda] = useState('');
  const [detalle, setDetalle] = useState<Detalle | null>(null);
  const [abriendo, setAbriendo] = useState<number | null>(null);
  const [dialogo, setDialogo] = useState<{ tipo: Dialogo; m: Membresia } | null>(null);
  const [notas, setNotas] = useState('');
  const [guardandoNotas, setGuardandoNotas] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const { data } = await api.get('/membresias');
      setLista(data.membresias);
      setResumen(data.resumen);
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeError(e, 'No se pudieron cargar las membresías.') });
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return lista.filter(
      (m) => (filtro === 'todas' || m.estado === filtro) && (!q || [m.empresa, m.ruc, m.nombre, m.correo].some((t) => t.toLowerCase().includes(q))),
    );
  }, [lista, filtro, busqueda]);

  const abrirDetalle = async (id: number) => {
    setAbriendo(id);
    try {
      const { data } = await api.get(`/membresias/${id}`);
      setDetalle(data);
      setNotas(data.notas ?? '');
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeError(e, 'No se pudo abrir la membresía.') });
    } finally {
      setAbriendo(null);
    }
  };

  const alTerminar = async (texto: string) => {
    const id = dialogo?.m.id;
    setDialogo(null);
    setAviso({ tipo: 'ok', texto });
    await cargar();
    if (id && detalle?.id === id) abrirDetalle(id);
  };

  const guardarNotas = async () => {
    if (!detalle) return;
    setGuardandoNotas(true);
    try {
      await api.put(`/membresias/${detalle.id}/notas`, { notas: notas.trim() || null });
      setDetalle({ ...detalle, notas: notas.trim() || null });
      setAviso({ tipo: 'ok', texto: 'Nota guardada.' });
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeError(e, 'No se pudo guardar la nota.') });
    } finally {
      setGuardandoNotas(false);
    }
  };

  const cuenta = (f: Filtro) => (resumen ? (f === 'todas' ? resumen.total : resumen[f]) : 0);

  return (
    <div className="mx-auto max-w-350 space-y-4">
      {aviso && (
        <div role={aviso.tipo === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-xl px-4 py-3 text-sm ${aviso.tipo === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>
          {aviso.tipo === 'ok' ? <CheckCircle2 size={17} className="mt-px shrink-0" /> : <AlertTriangle size={17} className="mt-px shrink-0" />}
          <span className="flex-1">{aviso.texto}</span>
          <button type="button" onClick={() => setAviso(null)} aria-label="Cerrar aviso" className="cursor-pointer opacity-60 hover:opacity-100"><X size={16} /></button>
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 px-4 pt-4">
          <div className="relative min-w-60 flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por empresa, RUC, nombre o correo" aria-label="Buscar membresías" className={`${CAMPO} pl-9`} />
          </div>
          <button type="button" onClick={cargar} disabled={cargando} className={`${BOTON} text-slate-500 hover:text-brand-700`}>
            <RefreshCw size={15} className={cargando ? 'animate-spin' : ''} /> Actualizar
          </button>
        </div>

        {/* Pestañas por estado, con su número: el resumen y el filtro en un solo lugar */}
        <div className="mt-3 flex gap-1 overflow-x-auto border-b border-slate-100 px-3" role="tablist" aria-label="Filtrar por estado">
          {PESTANAS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={filtro === p.id}
              onClick={() => setFiltro(p.id)}
              className={`-mb-px flex cursor-pointer items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm transition ${filtro === p.id ? 'border-brand-600 font-semibold text-slate-800' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
            >
              {p.texto}
              <span className={`rounded-full px-1.5 text-xs ${filtro === p.id ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-500'}`}>{cuenta(p.id)}</span>
            </button>
          ))}
        </div>

        {visibles.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-16 text-center text-sm text-slate-500">
            {cargando ? <Loader2 className="animate-spin" /> : <Inbox size={32} className="text-slate-300" />}
            {cargando ? 'Cargando…' : lista.length === 0 ? 'Todavía no hay clientes registrados.' : 'Ninguna membresía coincide con la búsqueda.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm md:min-w-[760px]">
              <thead className="hidden text-xs font-medium text-slate-400 md:table-header-group">
                <tr>
                  <th className="px-4 py-3 font-medium">Empresa</th>
                  <th className="px-4 py-3 font-medium">Estado</th>
                  <th className="px-4 py-3 font-medium">Consultas del período</th>
                  <th className="px-4 py-3 font-medium">Vence</th>
                  <th className="px-4 py-3"><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 border-t border-slate-100">
                {visibles.map((m) => (
                  <tr key={m.id} onClick={() => abrirDetalle(m.id)} className="cursor-pointer transition hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{m.empresa}</p>
                      <p className="text-xs text-slate-500">RUC {m.ruc} · {m.nombre}</p>
                      {/* En celular las columnas se resumen debajo del nombre */}
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 md:hidden">
                        <Insignia estado={m.estado} />
                        <span className="text-xs text-slate-500">{m.usadas} de {m.limite} consultas</span>
                      </div>
                      <div className="mt-1.5 md:hidden"><Vence m={m} /></div>
                    </td>
                    <td className="hidden px-4 py-3 md:table-cell">
                      <Insignia estado={m.estado} />
                      <p className="mt-1 text-xs text-slate-400">{m.origen === 'prueba' ? 'Prueba gratis' : 'Pagada'}</p>
                    </td>
                    <td className="hidden px-4 py-3 md:table-cell"><Consultas m={m} /></td>
                    <td className="hidden px-4 py-3 md:table-cell"><Vence m={m} /></td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {(m.estado === 'por_renovar' || m.estado === 'vencida') && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setDialogo({ tipo: 'activar', m }); }}
                            aria-label={`Activar días de ${m.empresa}`}
                            title="Activar días"
                            className={`${BOTON} border border-brand-200 py-1.5 text-brand-700 hover:bg-brand-50`}
                          >
                            <CalendarPlus size={15} /> <span className="hidden sm:inline">Activar</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); abrirDetalle(m.id); }}
                          aria-label={`Gestionar ${m.empresa}`}
                          className="cursor-pointer rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          {abriendo === m.id ? <Loader2 size={16} className="animate-spin" /> : <ChevronRight size={16} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Panel de la membresía: todo lo que se puede hacer con ella */}
      {detalle && createPortal(
        <div className="font-intranet fixed inset-0 z-50 flex justify-end bg-slate-900/40 text-slate-800" onClick={() => setDetalle(null)}>
          <aside role="dialog" aria-modal="true" aria-label={`Membresía de ${detalle.empresa}`} onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-base font-semibold text-slate-800">{detalle.empresa}</h2>
                  <Insignia estado={detalle.estado} />
                </div>
                <p className="mt-0.5 text-xs text-slate-500">RUC {detalle.ruc} · {detalle.origen === 'prueba' ? 'Prueba gratis' : 'Pagada'} · desde {fecha(detalle.creada)}</p>
              </div>
              <button type="button" onClick={() => setDetalle(null)} aria-label="Cerrar" className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={18} /></button>
            </header>

            <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 p-3.5">
                  <p className="text-xs text-slate-500">Consultas del período</p>
                  <div className="mt-1.5"><Consultas m={detalle} /></div>
                </div>
                <div className="rounded-xl border border-slate-200 p-3.5">
                  <p className="text-xs text-slate-500">Vence</p>
                  <div className="mt-1"><Vence m={detalle} /></div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setDialogo({ tipo: 'activar', m: detalle })} className={`${BOTON} bg-brand-600 font-semibold text-white hover:bg-brand-700`}>
                  <CalendarPlus size={16} /> Activar días
                </button>
                <button
                  type="button"
                  onClick={() => setDialogo({ tipo: 'consultas', m: detalle })}
                  disabled={!puedeConsultar(detalle)}
                  title={puedeConsultar(detalle) ? undefined : 'Active la membresía para agregar consultas'}
                  className={`${BOTON} border border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50`}
                >
                  <Plus size={16} /> Agregar consultas
                </button>
                {detalle.activa ? (
                  <button type="button" onClick={() => setDialogo({ tipo: 'desactivar', m: detalle })} className={`${BOTON} text-slate-500 hover:bg-rose-50 hover:text-rose-700`}>
                    <PowerOff size={16} /> Desactivar
                  </button>
                ) : (
                  detalle.puede_reactivar && (
                    <button type="button" onClick={() => setDialogo({ tipo: 'reactivar', m: detalle })} className={`${BOTON} text-emerald-700 hover:bg-emerald-50`}>
                      <Power size={16} /> Reactivar
                    </button>
                  )
                )}
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <div><dt className="text-xs text-slate-400">Período desde</dt><dd className="text-slate-700">{fecha(detalle.periodo_inicia)}</dd></div>
                <div><dt className="text-xs text-slate-400">Plazo de pago hasta</dt><dd className="text-slate-700">{fecha(detalle.gracia_hasta)}</dd></div>
                <div><dt className="text-xs text-slate-400">Último pago</dt><dd className="text-slate-700">{fecha(detalle.ultimo_pago)}</dd></div>
                <div><dt className="text-xs text-slate-400">Consultas en total</dt><dd className="text-slate-700">{detalle.consultas_total}</dd></div>
              </dl>

              <div className="space-y-1.5 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                <p className="flex items-center gap-2"><UserRound size={14} className="text-slate-400" /> {detalle.nombre} · {detalle.perfil}</p>
                <p className="flex items-center gap-2"><Mail size={14} className="text-slate-400" /> {detalle.correo}</p>
                <p className="flex items-center gap-2"><Phone size={14} className="text-slate-400" /> {detalle.telefono} · {detalle.ciudad}</p>
              </div>

              <div>
                <label htmlFor="notas-membresia" className="text-sm font-semibold text-slate-800">Notas del equipo</label>
                <textarea id="notas-membresia" value={notas} onChange={(e) => setNotas(e.target.value)} rows={3} maxLength={2000} className={`${CAMPO} mt-2 resize-y`} />
                <button type="button" onClick={guardarNotas} disabled={guardandoNotas || notas === (detalle.notas ?? '')} className={`${BOTON} mt-2 border border-slate-200 py-1.5 text-slate-700 hover:border-slate-300`}>
                  {guardandoNotas ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Guardar nota
                </button>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-800">Historial</h3>
                <ol className="mt-3 space-y-3 border-l border-slate-200 pl-4">
                  {detalle.eventos.map((e) => (
                    <li key={e.id} className="relative text-sm">
                      <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-slate-300" />
                      <p className="font-medium text-slate-700">{TIPO_EVENTO[e.tipo] ?? e.tipo}</p>
                      <p className="text-xs text-slate-500">{e.detalle}</p>
                      <p className="text-xs text-slate-400">{e.por} · {fechaHora(e.fecha)}</p>
                    </li>
                  ))}
                </ol>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-800">Consultas ({detalle.consultas.length})</h3>
                {detalle.consultas.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500">Todavía no ha consultado.</p>
                ) : (
                  <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {detalle.consultas.map((c) => (
                      <li key={c.id} className="flex items-start gap-3 px-3 py-2.5 text-sm">
                        <FileText size={15} className="mt-0.5 shrink-0 text-slate-400" />
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-slate-700">{c.numero} <span className="font-normal text-slate-400">· {fecha(c.creada)}</span></p>
                          <p className="truncate text-xs text-slate-500">{c.asunto || c.resumen}</p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${c.estado === 'respondida' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                          {c.estado === 'respondida' ? 'Respondida' : 'En revisión'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </aside>
        </div>,
        document.body,
      )}

      {dialogo?.tipo === 'activar' && <DialogoActivar m={dialogo.m} onCerrar={() => setDialogo(null)} onHecho={alTerminar} />}
      {dialogo?.tipo === 'consultas' && <DialogoConsultas m={dialogo.m} onCerrar={() => setDialogo(null)} onHecho={alTerminar} />}
      {(dialogo?.tipo === 'desactivar' || dialogo?.tipo === 'reactivar') && (
        <DialogoEstado m={dialogo.m} modo={dialogo.tipo} onCerrar={() => setDialogo(null)} onHecho={alTerminar} />
      )}
    </div>
  );
};

export default Membresias;
