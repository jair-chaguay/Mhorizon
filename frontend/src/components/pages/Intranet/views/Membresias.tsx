import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { createPortal } from 'react-dom';
import {
  AlertTriangle, CalendarPlus, CheckCircle2, ChevronRight, FileText, Inbox, KeyRound, Loader2, Mail, MessageCircle, Minus, Phone, Plus,
  Power, PowerOff, RefreshCw, Search, UserPlus, UserRound, X,
} from 'lucide-react';
import api from '../../../../api/axios';
import { ListaDesplegable } from '../../../ListaDesplegable';
import { CIUDADES, PERFILES } from '../../../Membresia/membresiaApi';
import { calcularPrecio, dinero, textoPlazo } from '../../../Membresia/plazo';
import type { SolicitudMembresia } from '../solicitudesMembresia';
import { RevisarSolicitud, SolicitudesMembresia } from './SolicitudesMembresia';

// Intranet (roles 1 y 3): clientes registrados en la consultoría. Se abre en "Por atender": cada fila dice qué
// necesita el cliente y ofrece ese botón. Todo lo demás (contacto, notas, historial) está en el panel de la membresía.

type Estado = 'prueba' | 'activa' | 'por_renovar' | 'vencida' | 'desactivada';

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
  // Con qué entra al Portal Cliente: cliente con servicios (rol 2), miembro (rol 4) o sin usuario
  acceso?: 'cliente' | 'miembro' | null;
  // El cliente pidió activar, renovar o más consultas (pago manual): hay que enviarle la factura
  solicitud?: { tipo: 'activacion' | 'renovacion' | 'consultas'; fecha: string | null; meses?: number | null } | null;
  // Con varios meses pagados, cuándo vuelve a tener sus consultas del mes
  consultas_se_renuevan?: string | null;
  notas: string | null;
  actividad_economica?: string | null;
  creada: string;
}

interface Evento { id: number; tipo: string; detalle: string | null; por: string; vence: string | null; fecha: string }
interface ConsultaResumen { id: number; numero: string; tipo: string | null; asunto: string | null; resumen: string; estado: 'respondida' | 'en_revision'; creada: string }
interface Detalle extends Membresia { eventos: Evento[]; consultas: ConsultaResumen[] }

type Dialogo = 'activar' | 'consultas' | 'desactivar' | 'reactivar' | 'cliente';

const ESTADOS: Record<Estado, { texto: string; clase: string }> = {
  prueba: { texto: 'En prueba', clase: 'bg-sky-50 text-sky-700' },
  activa: { texto: 'Activa', clase: 'bg-emerald-50 text-emerald-700' },
  por_renovar: { texto: 'Por renovar', clase: 'bg-amber-50 text-amber-700' },
  vencida: { texto: 'Vencida', clase: 'bg-rose-50 text-rose-700' },
  desactivada: { texto: 'Desactivada', clase: 'bg-slate-100 text-slate-600' },
};

const TIPO_EVENTO: Record<string, string> = {
  registro: 'Se registró',
  solicitud: 'Envió una solicitud',
  pago: 'Activada con pago',
  consultas: 'Consultas agregadas',
  reactivacion: 'Reactivada',
  desactivacion: 'Desactivada',
  aviso_fin: 'Se le avisó que terminó la prueba',
  datos: 'Actualizó los datos de su empresa',
  aviso_pago: 'Se le recordó el pago',
  cliente: 'Pasó a ser cliente',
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
  <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${ESTADOS[estado].clase}`}>
    {ESTADOS[estado].texto}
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
  // Si el cliente pidió varios meses, se propone ese plazo
  const pedidos = m.solicitud?.tipo === 'consultas' ? null : m.solicitud?.meses;
  const [dias, setDias] = useState(String(pedidos === 12 ? 365 : (pedidos ?? 1) * 30));
  const [desde, setDesde] = useState<'hoy' | 'vencimiento'>(m.estado === 'activa' && m.origen === 'pago' ? 'vencimiento' : 'hoy');
  const [nota, setNota] = useState('');
  const [avisar, setAvisar] = useState(true);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [ahora] = useState(() => Date.now()); // hora en que se abrió el diálogo, para calcular las fechas

  const n = Number(dias);
  const valido = Number.isInteger(n) && n >= 1 && n <= DIAS_MAXIMO;
  const base = desde === 'vencimiento' && vigente(m) ? new Date(m.periodo_vence).getTime() : ahora;
  const vence = base + (valido ? n : 0) * DIA;
  const consultas = `${m.limite_base} consultas${(vence - ahora) / DIA >= 60 ? ' al mes' : ''}`;

  const activar = async () => {
    if (!valido) return setError(`Escriba un número de días entre 1 y ${DIAS_MAXIMO}.`);
    setEnviando(true);
    setError('');
    try {
      const { data } = await api.post(`/membresias/${m.id}/activar`, { modo: 'pago', dias: n, desde: vigente(m) ? desde : 'hoy', nota: nota.trim() || undefined, avisar });
      const aviso = data.correo_enviado === true ? ` Se le avisó a ${m.correo}.` : data.correo_enviado === false ? ' No se pudo enviar el correo de aviso al cliente.' : '';
      onHecho(`${m.empresa}: activa hasta el ${fecha(vence)} con ${consultas}.${aviso}`);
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
        {pedidos && <p className="mt-2 text-[13px] text-slate-600">El cliente solicitó {textoPlazo(pedidos)}: {dinero(calcularPrecio(pedidos).total)} con IVA.</p>}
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

      <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
        <input type="checkbox" checked={avisar} onChange={(e) => setAvisar(e.target.checked)} className="h-4 w-4 accent-brand-600" />
        Avisar al cliente por correo que su membresía está activa
      </label>

      <div className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600" aria-live="polite">
        {valido ? (
          <>
            Activa hasta el <b className="text-slate-800">{fecha(vence)}</b> con <b className="text-slate-800">{consultas}</b>.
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

// ------------------------------------------------------------------------------------------- Añadir membresía
// Para un cliente que ya tenemos (se busca su usuario y solo se le asignan los días) o para uno nuevo (creamos el usuario).
interface UsuarioCliente { id: number; nombre: string; correo: string; cargo: string | null; tipo: 'cliente' | 'miembro'; empresa: string | null; ruc: string | null }

const soloDigitos = (v: string) => v.replace(/\D/g, '');
const rucValido = (v: string) => {
  const r = soloDigitos(v);
  if (r.length !== 13) return false;
  const provincia = Number(r.slice(0, 2));
  const tercero = Number(r[2]);
  return ((provincia >= 1 && provincia <= 24) || provincia === 30) && (tercero <= 6 || tercero === 9) && r.slice(10) !== '000';
};
const correoValido = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
const celularValido = (v: string) => /^[0-9+\s()-]{7,20}$/.test(v.trim()) && soloDigitos(v).length >= 7;
const OPCIONES_CIUDAD = CIUDADES.map((c) => ({ valor: c === 'Otra ciudad' ? 'Otra' : c, texto: c }));
const PERFIL_VALIDO = new Set(PERFILES.map((p) => p.valor));

const Etiqueta = ({ htmlFor, id, children }: { htmlFor?: string; id?: string; children: React.ReactNode }) => (
  <label htmlFor={htmlFor} id={id} className="mb-1 block text-sm font-medium text-slate-700">{children}</label>
);

const DialogoNueva = ({ onCerrar, onHecho }: { onCerrar: () => void; onHecho: (texto: string) => void }) => {
  const [modo, setModo] = useState<'existente' | 'nuevo'>('existente');
  const [buscar, setBuscar] = useState('');
  const [resultados, setResultados] = useState<UsuarioCliente[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [elegido, setElegido] = useState<UsuarioCliente | null>(null);
  const [f, setF] = useState({ correo: '', ruc: '', empresa: '', nombre: '', perfil: '', telefono: '', ciudad: '' });
  const [origen, setOrigen] = useState<'prueba' | 'pago'>('pago');
  const [dias, setDias] = useState('30');
  const [nota, setNota] = useState('');
  const [avisar, setAvisar] = useState(true);
  const [intento, setIntento] = useState(false);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [ahora] = useState(() => Date.now());

  // Búsqueda con una pausa corta para no consultar en cada tecla
  useEffect(() => {
    if (modo !== 'existente' || elegido) return;
    const q = buscar.trim();
    if (q.length < 2) {
      setResultados([]);
      return;
    }
    let vivo = true;
    setBuscando(true);
    const t = setTimeout(async () => {
      try {
        const { data } = await api.get<UsuarioCliente[]>('/membresias/usuarios', { params: { buscar: q } });
        if (vivo) setResultados(data);
      } catch {
        if (vivo) setResultados([]);
      } finally {
        if (vivo) setBuscando(false);
      }
    }, 250);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [buscar, modo, elegido]);

  const cambiar = (campo: keyof typeof f, valor: string) => {
    setF((x) => ({ ...x, [campo]: valor }));
    setError('');
  };

  const elegir = (u: UsuarioCliente) => {
    setElegido(u);
    // Lo que ya sabemos del cliente se completa solo; el resto lo escribe el equipo
    setF((x) => ({
      ...x,
      ruc: u.ruc ?? x.ruc,
      empresa: u.empresa ?? x.empresa,
      nombre: u.nombre || x.nombre,
      perfil: u.cargo && PERFIL_VALIDO.has(u.cargo) ? u.cargo : x.perfil,
    }));
    setError('');
  };

  const n = Number(dias);
  const diasOk = Number.isInteger(n) && n >= 1 && n <= DIAS_MAXIMO;
  const errores = {
    usuario: modo === 'existente' && !elegido ? 'Busque y elija al cliente.' : '',
    correo: modo === 'nuevo' && !correoValido(f.correo) ? 'Escriba un correo válido.' : '',
    ruc: !rucValido(f.ruc) ? 'El RUC debe tener 13 dígitos y terminar en 001.' : '',
    empresa: f.empresa.trim().length < 2 ? 'Escriba la razón social.' : '',
    nombre: f.nombre.trim().length < 3 ? 'Escriba el nombre del contacto.' : '',
    perfil: !f.perfil ? 'Elija el cargo.' : '',
    telefono: !celularValido(f.telefono) ? 'Escriba un celular válido.' : '',
    ciudad: !f.ciudad ? 'Elija la ciudad.' : '',
    dias: !diasOk ? `Entre 1 y ${DIAS_MAXIMO} días.` : '',
  };
  const err = (c: keyof typeof errores) => (intento && errores[c] ? errores[c] : '');
  const vence = ahora + (diasOk ? n : 0) * DIA;

  const guardar = async () => {
    setIntento(true);
    if (Object.values(errores).some(Boolean)) return setError('Revise los campos marcados.');
    setEnviando(true);
    setError('');
    try {
      const { data } = await api.post('/membresias', {
        usuario_id: elegido?.id,
        correo: modo === 'nuevo' ? f.correo.trim().toLowerCase() : undefined,
        ruc: soloDigitos(f.ruc),
        empresa: f.empresa.trim(),
        nombre: f.nombre.trim(),
        perfil: f.perfil,
        telefono: f.telefono.trim(),
        ciudad: f.ciudad,
        origen,
        dias: n,
        nota: nota.trim() || undefined,
        avisar,
      });
      const acceso = data.cuenta === 'creada_por_equipo'
        ? ' Se creó su usuario: el cliente crea su contraseña en "Recuperar credenciales".'
        : ' Entra al Portal Cliente con su usuario de siempre.';
      onHecho(`${f.empresa.trim()}: ${origen === 'pago' ? 'activa' : 'en prueba'} hasta el ${fecha(vence)} con 10 consultas.${acceso}`);
    } catch (e) {
      setError(mensajeError(e, 'No se pudo añadir la membresía. Intente de nuevo.'));
      setEnviando(false);
    }
  };

  const campo = (c: keyof typeof f, etiqueta: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <Etiqueta htmlFor={`nueva-${c}`}>{etiqueta}</Etiqueta>
      <input
        id={`nueva-${c}`}
        value={f[c]}
        onChange={(e) => cambiar(c, e.target.value)}
        aria-invalid={!!err(c as keyof typeof errores)}
        className={`${CAMPO} ${err(c as keyof typeof errores) ? 'border-rose-400' : ''}`}
        {...props}
      />
      {err(c as keyof typeof errores) && <p className="mt-1 text-xs text-rose-600">{err(c as keyof typeof errores)}</p>}
    </div>
  );

  const lista = (c: 'perfil' | 'ciudad', etiqueta: string, opciones: { valor: string; texto: string }[]) => (
    <div>
      <Etiqueta id={`nueva-${c}-etiqueta`}>{etiqueta}</Etiqueta>
      <ListaDesplegable id={`nueva-${c}`} labelledBy={`nueva-${c}-etiqueta`} opciones={opciones} value={f[c]} onChange={(v) => cambiar(c, v)} invalido={!!err(c)} className={`${CAMPO} text-left`} />
      {err(c) && <p className="mt-1 text-xs text-rose-600">{err(c)}</p>}
    </div>
  );

  return (
    <Ventana titulo="Añadir membresía" subtitulo="Para un cliente que ya tenemos o para uno nuevo." onCerrar={onCerrar} enviando={enviando} ancho>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1" role="radiogroup" aria-label="Usuario">
        {([
          ['existente', 'Ya tiene usuario'],
          ['nuevo', 'Crear usuario nuevo'],
        ] as const).map(([valor, texto]) => (
          <button
            key={valor}
            type="button"
            role="radio"
            aria-checked={modo === valor}
            onClick={() => { setModo(valor); setError(''); }}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-sm transition ${modo === valor ? 'bg-white font-semibold text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            {texto}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        {modo === 'existente' ? (
          elegido ? (
            <div className="flex items-start gap-3 rounded-lg border border-brand-600/40 bg-brand-50/40 px-3.5 py-3">
              <UserRound size={18} className="mt-0.5 shrink-0 text-brand-700" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold text-slate-800">{elegido.nombre}</p>
                <p className="truncate text-xs text-slate-500">{elegido.correo}{elegido.empresa ? ` · ${elegido.empresa}` : ''}</p>
                <p className="mt-1 text-xs text-slate-500">{elegido.tipo === 'cliente' ? 'Cliente con servicios: sigue viendo su panel y biblioteca.' : 'Ya entra al Portal Cliente.'} No cambiamos su contraseña.</p>
              </div>
              <button type="button" onClick={() => { setElegido(null); setBuscar(''); }} className="cursor-pointer text-xs font-medium text-brand-700 hover:underline">Cambiar</button>
            </div>
          ) : (
            <div>
              <Etiqueta htmlFor="nueva-buscar">Buscar cliente</Etiqueta>
              <div className="relative">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input id="nueva-buscar" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Nombre, correo, empresa o RUC" autoComplete="off" className={`${CAMPO} pl-9 ${err('usuario') ? 'border-rose-400' : ''}`} />
                {buscando && <Loader2 size={15} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-slate-400" />}
              </div>
              {buscar.trim().length >= 2 && !buscando && (
                resultados.length ? (
                  <ul className="mt-2 max-h-52 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                    {resultados.map((u) => (
                      <li key={u.id}>
                        <button type="button" onClick={() => elegir(u)} className="flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-slate-50">
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium text-slate-800">{u.nombre}</span>
                            <span className="block truncate text-xs text-slate-500">{u.correo}{u.empresa ? ` · ${u.empresa}` : ''}</span>
                          </span>
                          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{u.tipo === 'cliente' ? 'Cliente' : 'Miembro'}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-slate-500">
                    Ningún cliente sin membresía coincide.{' '}
                    <button type="button" onClick={() => { setModo('nuevo'); cambiar('correo', buscar.includes('@') ? buscar.trim() : ''); }} className="cursor-pointer font-medium text-brand-700 hover:underline">Crear usuario nuevo</button>
                  </p>
                )
              )}
              {err('usuario') && <p className="mt-1 text-xs text-rose-600">{err('usuario')}</p>}
            </div>
          )
        ) : (
          <div>
            {campo('correo', 'Correo del cliente', { type: 'email', autoComplete: 'off', placeholder: 'nombre@empresa.com' })}
            <p className="mt-1 text-xs text-slate-500">Será su usuario del Portal Cliente. Crea su contraseña con "Recuperar credenciales"; se lo explicamos en el correo.</p>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {campo('ruc', 'RUC', { inputMode: 'numeric', maxLength: 16, autoComplete: 'off' })}
          {campo('empresa', 'Razón social', { autoComplete: 'off' })}
          {campo('nombre', 'Nombre del contacto', { autoComplete: 'off' })}
          {lista('perfil', 'Cargo', PERFILES)}
          {campo('telefono', 'Celular', { type: 'tel', autoComplete: 'off' })}
          {lista('ciudad', 'Ciudad', OPCIONES_CIUDAD)}
        </div>
      </div>

      <fieldset className="mt-5 border-t border-slate-100 pt-4">
        <legend className="sr-only">Membresía</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {([
            ['pago', 'Pagada', `Con plazo de ${PLAZO_PAGO} días para el siguiente pago`],
            ['prueba', 'Prueba sin costo', 'Al terminar, se desactiva sola'],
          ] as const).map(([valor, titulo, ayuda]) => (
            <label key={valor} className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-sm transition ${origen === valor ? 'border-brand-600 bg-brand-50/50' : 'border-slate-200 hover:border-slate-300'}`}>
              <input type="radio" name="origen" checked={origen === valor} onChange={() => setOrigen(valor)} className="mt-0.5 accent-brand-600" />
              <span>
                <span className="block font-medium text-slate-800">{titulo}</span>
                <span className="block text-xs text-slate-500">{ayuda}</span>
              </span>
            </label>
          ))}
        </div>

        <p className="mt-4 text-sm font-medium text-slate-700" id="nueva-dias-etiqueta">Días</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-labelledby="nueva-dias-etiqueta">
          {DIAS_RAPIDOS.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={n === d}
              onClick={() => setDias(String(d))}
              className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm transition ${n === d ? 'border-brand-600 bg-brand-50 font-semibold text-brand-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}
            >
              {d}
            </button>
          ))}
          <label className="ml-1 flex items-center gap-2 text-sm text-slate-500">
            <span className="sr-only">Otra cantidad de días</span>
            <input type="number" inputMode="numeric" min={1} max={DIAS_MAXIMO} value={dias} onChange={(e) => setDias(e.target.value)} onFocus={(e) => e.currentTarget.select()} aria-invalid={!diasOk} className={`${CAMPO} w-24 py-1.5`} />
            días
          </label>
        </div>

        <label className="mt-4 block text-sm font-medium text-slate-700">
          {origen === 'pago' ? 'Referencia del pago' : 'Nota'} <span className="font-normal text-slate-400">(opcional)</span>
          <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={150} placeholder={origen === 'pago' ? 'Transferencia, factura 001-001-000123' : 'Cliente de auditoría, pidió probar'} className={`${CAMPO} mt-1.5`} />
        </label>

        <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
          <input type="checkbox" checked={avisar} onChange={(e) => setAvisar(e.target.checked)} className="h-4 w-4 accent-brand-600" />
          Enviar al cliente un correo con su acceso
        </label>
      </fieldset>

      <div className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600" aria-live="polite">
        {diasOk ? (
          <>
            {origen === 'pago' ? 'Activa' : 'En prueba'} hasta el <b className="text-slate-800">{fecha(vence)}</b> con <b className="text-slate-800">10 consultas</b>.
            {origen === 'pago' && <> Plazo para el siguiente pago: hasta el {fecha(vence + PLAZO_PAGO * DIA)}.</>}
          </>
        ) : (
          <span className="text-rose-700">Escriba un número de días entre 1 y {DIAS_MAXIMO}.</span>
        )}
      </div>

      <Pie error={error} enviando={enviando} onCerrar={onCerrar} onConfirmar={guardar} texto="Añadir membresía" />
    </Ventana>
  );
};

const SERVICIOS = ['Impuestos', 'Outsourcing contable', 'Auditoria', 'Trabajos especiales', 'Outsourcing de Nomina'];
const SECTORES = ['Servicios', 'Comercial', 'Industrial', 'Turismo', 'Financiero', 'Otros'];
const REGIMENES = ['General', 'RIMPE', 'Grande Contribuyente', 'Contribuyente Especial', 'Exportador habitual'];
interface Gestor { id: number; nombre: string; apellido: string | null; rol_id: number }

const alternar = <T,>(lista: T[], valor: T) => (lista.includes(valor) ? lista.filter((x) => x !== valor) : [...lista, valor]);

const DialogoCliente = ({ m, onCerrar, onHecho }: { m: Membresia; onCerrar: () => void; onHecho: (texto: string) => void }) => {
  const [f, setF] = useState({
    razon_social: m.empresa,
    // Tercer dígito del RUC: 9 sociedad, 6 entidad pública, 0 a 5 persona natural
    tipo_contribuyente: ['6', '9'].includes(m.ruc[2]) ? 'Sociedad' : 'Persona Natural',
    regimen_tributario: 'General',
    sector: 'Servicios',
    actividad_economica: m.actividad_economica ?? '',
  });
  const [agente, setAgente] = useState(false);
  const [servicios, setServicios] = useState<string[]>([]);
  const [equipo, setEquipo] = useState<Gestor[] | null>(null);
  const [gestores, setGestores] = useState<number[]>([]);
  const [avisar, setAvisar] = useState(true);
  // Nombre del cliente que ya tiene este RUC en el Directorio
  const [existente, setExistente] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vivo = true;
    api.get<{ usuarios: Gestor[] }>('/usuario')
      .then(({ data }) => vivo && setEquipo(data.usuarios.filter((u) => u.rol_id === 1 || u.rol_id === 3)))
      .catch(() => {
        if (!vivo) return;
        setEquipo([]);
        setError('No se pudo cargar la lista de gestores. Cierre e intente de nuevo.');
      });
    return () => { vivo = false; };
  }, []);

  const cambiar = (campo: keyof typeof f, valor: string) => {
    setF((x) => ({ ...x, [campo]: valor }));
    setError('');
  };

  const convertir = async () => {
    if (!existente) {
      if (f.razon_social.trim().length < 2) return setError('Escriba la razón social.');
      if (!gestores.length) return setError('Elija al menos un gestor.');
    }
    setEnviando(true);
    setError('');
    try {
      await api.post(`/membresias/${m.id}/cliente`, existente
        ? { vincular: true, avisar }
        : { ...f, razon_social: f.razon_social.trim(), agente_retencion: agente, tipo_servicio: servicios, gestores, avisar });
      onHecho(`${m.empresa}: ya es cliente. Entra con su usuario de siempre y conserva su membresía.`);
    } catch (e) {
      const d = axios.isAxiosError(e) ? (e.response?.data as { codigo?: string; cliente?: string } | undefined) : undefined;
      if (d?.codigo === 'CLIENTE_EXISTE') setExistente(d.cliente ?? m.empresa);
      else setError(mensajeError(e, 'No se pudo convertir en cliente. Intente de nuevo.'));
      setEnviando(false);
    }
  };

  const lista = (c: 'tipo_contribuyente' | 'regimen_tributario' | 'sector', etiqueta: string, opciones: string[]) => (
    <div>
      <Etiqueta htmlFor={`cliente-${c}`}>{etiqueta}</Etiqueta>
      <select id={`cliente-${c}`} value={f[c]} onChange={(e) => cambiar(c, e.target.value)} className={`${CAMPO} cursor-pointer bg-white`}>
        {opciones.map((o) => <option key={o}>{o}</option>)}
      </select>
    </div>
  );

  return (
    <Ventana titulo="Convertir en cliente" subtitulo={`${m.empresa} · RUC ${m.ruc}`} onCerrar={onCerrar} enviando={enviando} ancho>
      {existente ? (
        <div className="rounded-lg bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">
          Este RUC ya está en el Directorio como <b>{existente}</b>. Si continúa, {m.nombre} ({m.correo}) podrá ver el panel y
          los documentos de ese cliente. Hágalo solo si confirmó que trabaja en la empresa.
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-slate-600">
            Se crea su ficha en el Directorio y verá también su panel y su biblioteca. Conserva su usuario, su contraseña, sus
            consultas y los días de su membresía.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Etiqueta htmlFor="cliente-razon">Razón social</Etiqueta>
              <input id="cliente-razon" value={f.razon_social} onChange={(e) => cambiar('razon_social', e.target.value)} maxLength={255} className={CAMPO} />
            </div>
            {lista('tipo_contribuyente', 'Tipo de contribuyente', ['Persona Natural', 'Sociedad'])}
            {lista('regimen_tributario', 'Régimen tributario', REGIMENES)}
            {lista('sector', 'Sector', SECTORES)}
          </div>
          <div>
            <Etiqueta htmlFor="cliente-actividad">Actividad económica</Etiqueta>
            <textarea id="cliente-actividad" value={f.actividad_economica} onChange={(e) => cambiar('actividad_economica', e.target.value)} rows={2} maxLength={1000} className={`${CAMPO} resize-y`} />
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
            <input type="checkbox" checked={agente} onChange={(e) => setAgente(e.target.checked)} className="h-4 w-4 accent-brand-600" />
            Es agente de retención
          </label>
          <fieldset>
            <legend className="text-sm font-medium text-slate-700">Servicios contratados</legend>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
              {SERVICIOS.map((s) => (
                <label key={s} className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={servicios.includes(s)} onChange={() => setServicios((x) => alternar(x, s))} className="h-4 w-4 accent-brand-600" />
                  {s}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-medium text-slate-700">Gestionado por (uno o más)</legend>
            <div className="mt-2 max-h-40 overflow-y-auto rounded-lg border border-slate-200 p-1.5">
              {equipo === null && <p className="p-2 text-sm text-slate-500">Cargando…</p>}
              {equipo?.map((u) => (
                <label key={u.id} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
                  <input type="checkbox" checked={gestores.includes(u.id)} onChange={() => { setGestores((x) => alternar(x, u.id)); setError(''); }} className="h-4 w-4 accent-brand-600" />
                  {u.nombre} {u.apellido}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      )}

      <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
        <input type="checkbox" checked={avisar} onChange={(e) => setAvisar(e.target.checked)} className="h-4 w-4 accent-brand-600" />
        Avisarle por correo
      </label>

      <Pie error={error} enviando={enviando} onCerrar={onCerrar} onConfirmar={convertir} texto={existente ? 'Vincular a ese cliente' : 'Convertir en cliente'} />
    </Ventana>
  );
};

const Ventana = ({ titulo, subtitulo, onCerrar, enviando, children, ancho }: { titulo: string; subtitulo: string; onCerrar: () => void; enviando: boolean; children: React.ReactNode; ancho?: boolean }) => {
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => e.key === 'Escape' && !enviando && onCerrar();
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [enviando, onCerrar]);

  // Se dibuja sobre toda la intranet (fuera del contenedor con scroll) para que la barra superior no la tape
  return createPortal(
    <div className="font-intranet fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 text-slate-800" onClick={() => !enviando && onCerrar()}>
      <div role="dialog" aria-modal="true" aria-labelledby="dialogo-titulo" onClick={(e) => e.stopPropagation()} className={`max-h-[92vh] w-full overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl ${ancho ? 'max-w-xl' : 'max-w-md'}`}>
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

// ------------------------------------------------------------------------------------------- Qué necesita cada cliente
// Cada fila dice qué hay que hacer y ofrece ese único botón; el resto está en el panel.
type Accion = 'activar' | 'consultas' | 'reactivar' | 'contactar';
interface Atencion { motivo: string; accion: Accion }

const DIAS_AVISO = 5; // días antes de vencer en que la membresía aparece en "Por atender"
const DIAS_SEGUIMIENTO = 15; // días después de vencer en que todavía vale la pena dar seguimiento

const enDias = (n: number) => (n <= 0 ? 'hoy' : n === 1 ? 'mañana' : `en ${n} días`);
const haceDias = (n: number) => (n <= 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`);

const SOLICITO: Record<NonNullable<Membresia['solicitud']>['tipo'], string> = {
  activacion: 'Pidió activar la membresía',
  renovacion: 'Pidió renovar la membresía',
  consultas: 'Pidió más consultas',
};

const atencion = (m: Membresia, ahora: number): Atencion | null => {
  // Lo primero: lo que el cliente pidió. Se le envía la factura y, con el pago confirmado, se activa
  if (m.solicitud && m.estado !== 'desactivada') {
    const cuando = m.solicitud.fecha ? ` · ${haceDias(Math.floor((ahora - new Date(m.solicitud.fecha).getTime()) / DIA))}` : '';
    return { motivo: SOLICITO[m.solicitud.tipo] + (m.solicitud.meses ? ` por ${textoPlazo(m.solicitud.meses)}` : '') + cuando, accion: m.solicitud.tipo === 'consultas' ? 'consultas' : 'activar' };
  }
  if (m.estado === 'por_renovar') return { motivo: 'Pendiente de pago', accion: 'activar' };
  if (puedeConsultar(m) && m.usadas >= m.limite) return { motivo: `Usó sus ${m.limite} consultas`, accion: 'consultas' };
  if (m.estado === 'prueba' && m.dias_periodo <= DIAS_AVISO) return { motivo: `Su prueba termina ${enDias(m.dias_periodo)}`, accion: 'contactar' };
  if (m.estado === 'activa' && m.dias_periodo <= DIAS_AVISO) return { motivo: `Vence ${enDias(m.dias_periodo)}`, accion: 'contactar' };
  if (m.estado === 'vencida') {
    const hace = Math.floor((ahora - new Date(m.gracia_hasta ?? m.periodo_vence).getTime()) / DIA);
    if (hace <= DIAS_SEGUIMIENTO) return { motivo: m.origen === 'prueba' ? `Su prueba terminó ${haceDias(hace)}` : `Sin acceso desde ${haceDias(hace)}`, accion: 'activar' };
  }
  return null;
};

// La situación en una frase, para no leer cuatro fechas
const situacion = (m: Membresia) => {
  const pedido = m.solicitud && m.estado !== 'desactivada'
    ? ` ${SOLICITO[m.solicitud.tipo]}${m.solicitud.meses ? ` por ${textoPlazo(m.solicitud.meses)}` : ''}${m.solicitud.fecha ? ` el ${fecha(m.solicitud.fecha)}` : ''}: envíele la factura y, con el pago confirmado, ${m.solicitud.tipo === 'consultas' ? 'agregue las consultas' : 'active los días'}.`
    : '';
  return situacionBase(m) + pedido;
};

const situacionBase = (m: Membresia) => {
  switch (m.estado) {
    case 'prueba': return `Prueba gratis hasta el ${fecha(m.periodo_vence)}.`;
    case 'activa': return `Activa hasta el ${fecha(m.periodo_vence)}.${m.consultas_se_renuevan ? ` Sus consultas del mes se renuevan el ${fecha(m.consultas_se_renuevan)}.` : ''}`;
    case 'por_renovar': return `Su período terminó el ${fecha(m.periodo_vence)}. Puede seguir consultando mientras paga, hasta el ${fecha(m.gracia_hasta)}.`;
    case 'vencida': return `Sin acceso desde el ${fecha(m.gracia_hasta ?? m.periodo_vence)}. Para que vuelva a consultar, active los días que pagó.`;
    default: return m.puede_reactivar
      ? `Desactivada por el equipo. Puede reactivarla hasta el ${fecha(m.gracia_hasta ?? m.periodo_vence)} sin cobrarle.`
      : 'Desactivada por el equipo. Para que vuelva a consultar, active los días que pagó.';
  }
};

const enlaceWhatsApp = (m: Membresia) => {
  const digitos = m.telefono.replace(/\D/g, '');
  const numero = digitos.startsWith('0') ? `593${digitos.slice(1)}` : digitos;
  const texto = `Hola ${m.nombre.split(' ')[0]}, le saluda el equipo de MHORIZON.`;
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
};

type Pestana = 'atender' | 'prueba' | 'activas' | 'sin_acceso' | 'todas';
const PESTANAS: { id: Pestana; texto: string; incluye: (m: Membresia, a: Atencion | null) => boolean }[] = [
  { id: 'atender', texto: 'Por atender', incluye: (_m, a) => a !== null },
  { id: 'prueba', texto: 'En prueba', incluye: (m) => m.estado === 'prueba' },
  { id: 'activas', texto: 'Activas', incluye: (m) => m.estado === 'activa' || m.estado === 'por_renovar' },
  { id: 'sin_acceso', texto: 'Sin acceso', incluye: (m) => m.estado === 'vencida' || m.estado === 'desactivada' },
  { id: 'todas', texto: 'Todas', incluye: () => true },
];

const ACCIONES: Record<Exclude<Accion, 'contactar'>, { texto: string; icono: React.ReactNode }> = {
  activar: { texto: 'Activar días', icono: <CalendarPlus size={15} /> },
  consultas: { texto: 'Agregar consultas', icono: <Plus size={15} /> },
  reactivar: { texto: 'Reactivar', icono: <Power size={15} /> },
};

const BotonAccion = ({ m, accion, onDialogo, compacto }: { m: Membresia; accion: Accion; onDialogo: (tipo: Dialogo) => void; compacto?: boolean }) => {
  const clase = `${BOTON} whitespace-nowrap border border-slate-200 bg-white py-1.5 text-slate-700 hover:border-brand-600 hover:text-brand-700`;
  if (accion === 'contactar') {
    return (
      <a href={enlaceWhatsApp(m)} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} aria-label={`Escribir por WhatsApp a ${m.nombre}`} className={clase}>
        <MessageCircle size={15} /> <span className={compacto ? 'hidden lg:inline' : ''}>Escribir</span>
      </a>
    );
  }
  const a = ACCIONES[accion];
  return (
    <button type="button" onClick={(e) => { e.stopPropagation(); onDialogo(accion); }} aria-label={`${a.texto}: ${m.empresa}`} className={clase}>
      {a.icono} <span className={compacto ? 'hidden lg:inline' : ''}>{a.texto}</span>
    </button>
  );
};

// ------------------------------------------------------------------------------------------- Vista
interface Props {
  // Compra directa desde la web: esperan que alguien del equipo las acepte
  solicitudes: SolicitudMembresia[] | null;
  actualizarSolicitudes: () => Promise<void>;
  abierta: number | null;
  onAbrir: (id: number | null) => void;
}

const Membresias: React.FC<Props> = ({ solicitudes, actualizarSolicitudes, abierta, onAbrir }) => {
  const [lista, setLista] = useState<Membresia[]>([]);
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const [pestana, setPestana] = useState<Pestana | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [detalle, setDetalle] = useState<Detalle | null>(null);
  const [abriendo, setAbriendo] = useState<number | null>(null);
  const [dialogo, setDialogo] = useState<{ tipo: Dialogo; m: Membresia } | null>(null);
  const [nueva, setNueva] = useState(false);
  const [notas, setNotas] = useState('');
  const [estadoNota, setEstadoNota] = useState<'' | 'guardando' | 'guardada' | 'error'>('');
  const [verHistorial, setVerHistorial] = useState(false);
  const [verConsultas, setVerConsultas] = useState(false);
  const [ahora, setAhora] = useState(() => Date.now());
  const notaGuardada = useRef('');

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const { data } = await api.get('/membresias');
      setLista(data.membresias);
      setAhora(Date.now());
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeError(e, 'No se pudieron cargar las membresías.') });
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const conAtencion = useMemo(() => lista.map((m) => ({ m, a: atencion(m, ahora) })), [lista, ahora]);
  const cuenta = (p: Pestana) => conAtencion.filter(({ m, a }) => PESTANAS.find((x) => x.id === p)!.incluye(m, a)).length;
  // Si no hay nada pendiente, se abre en "Todas"; quien elige una pestaña la conserva
  const activa: Pestana = pestana ?? (conAtencion.some(({ a }) => a) ? 'atender' : 'todas');

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const incluye = PESTANAS.find((p) => p.id === activa)!.incluye;
    // Al buscar se busca en todas: quien escribe un RUC quiere encontrarlo aunque esté en otra pestaña
    return conAtencion.filter(({ m, a }) => (q ? [m.empresa, m.ruc, m.nombre, m.correo].some((t) => t.toLowerCase().includes(q)) : incluye(m, a)));
  }, [conAtencion, activa, busqueda]);

  const abrirDetalle = async (id: number) => {
    setAbriendo(id);
    try {
      const { data } = await api.get(`/membresias/${id}`);
      setDetalle(data);
      setNotas(data.notas ?? '');
      notaGuardada.current = data.notas ?? '';
      setEstadoNota('');
      setVerHistorial(false);
      setVerConsultas(false);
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

  // La nota se guarda sola al salir del campo o al cerrar el panel
  const guardarNotas = async () => {
    if (!detalle) return;
    const valor = notas.trim();
    if (valor === notaGuardada.current.trim()) return;
    const anterior = notaGuardada.current;
    notaGuardada.current = valor;
    setEstadoNota('guardando');
    try {
      await api.put(`/membresias/${detalle.id}/notas`, { notas: valor || null });
      setEstadoNota('guardada');
    } catch {
      notaGuardada.current = anterior;
      setEstadoNota('error');
    }
  };

  const cerrarDetalle = () => {
    guardarNotas();
    setDetalle(null);
  };

  useEffect(() => {
    if (!detalle || dialogo) return;
    const alTeclear = (e: KeyboardEvent) => e.key === 'Escape' && setDetalle(null);
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [detalle, dialogo]);

  const abrirDialogo = (tipo: Dialogo, m: Membresia) => setDialogo({ tipo, m });
  const solicitud = solicitudes?.find((s) => s.id === abierta);

  const atencionDetalle = detalle ? atencion(detalle, ahora) : null;
  // Acción principal del panel: la que pide la situación; si no pide ninguna, activar días
  const principal: Accion = atencionDetalle?.accion ?? (detalle && !detalle.activa && detalle.puede_reactivar ? 'reactivar' : 'activar');
  const historial = detalle ? (verHistorial ? detalle.eventos : detalle.eventos.slice(0, 3)) : [];
  const consultas = detalle ? (verConsultas ? detalle.consultas : detalle.consultas.slice(0, 5)) : [];

  return (
    <div className="mx-auto max-w-350 space-y-4">
      {aviso && (
        <div role={aviso.tipo === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-xl px-4 py-3 text-sm ${aviso.tipo === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>
          {aviso.tipo === 'ok' ? <CheckCircle2 size={17} className="mt-px shrink-0" /> : <AlertTriangle size={17} className="mt-px shrink-0" />}
          <span className="flex-1">{aviso.texto}</span>
          <button type="button" onClick={() => setAviso(null)} aria-label="Cerrar aviso" className="cursor-pointer opacity-60 hover:opacity-100"><X size={16} /></button>
        </div>
      )}

      {abierta !== null && solicitudes && !solicitud && (
        <div role="status" className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
          <span className="flex-1">Esa solicitud ya fue atendida.</span>
          <button type="button" onClick={() => onAbrir(null)} aria-label="Cerrar aviso" className="cursor-pointer text-slate-400 hover:text-slate-700"><X size={16} /></button>
        </div>
      )}
      {!!solicitudes?.length && <SolicitudesMembresia solicitudes={solicitudes} onRevisar={onAbrir} />}

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 px-4 pt-4">
          <div className="relative min-w-60 flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por empresa, RUC, nombre o correo" aria-label="Buscar membresías" className={`${CAMPO} pl-9`} />
          </div>
          <button type="button" onClick={cargar} disabled={cargando} className={`${BOTON} text-slate-500 hover:text-brand-700`}>
            <RefreshCw size={15} className={cargando ? 'animate-spin' : ''} /> Actualizar
          </button>
          <button type="button" onClick={() => setNueva(true)} className={`${BOTON} bg-brand-600 font-semibold text-white hover:bg-brand-700`}>
            <UserPlus size={16} /> Añadir membresía
          </button>
        </div>

        {busqueda.trim() ? (
          <p className="mt-3 border-b border-slate-100 px-4 pb-3 text-sm text-slate-500">
            {plural(visibles.length, 'resultado', 'resultados')} en todas las membresías
          </p>
        ) : (
          <div className="mt-3 flex gap-1 overflow-x-auto border-b border-slate-100 px-3" role="tablist" aria-label="Filtrar membresías">
            {PESTANAS.map((p) => {
              const n = cuenta(p.id);
              const sel = activa === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={sel}
                  onClick={() => setPestana(p.id)}
                  className={`-mb-px flex cursor-pointer items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm transition ${sel ? 'border-brand-600 font-semibold text-slate-800' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
                >
                  {p.texto}
                  <span className={`rounded-full px-1.5 text-xs ${p.id === 'atender' && n > 0 ? 'bg-amber-100 text-amber-800' : sel ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-500'}`}>{n}</span>
                </button>
              );
            })}
          </div>
        )}

        {visibles.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-16 text-center text-sm text-slate-500">
            {cargando ? <Loader2 className="animate-spin" /> : activa === 'atender' && !busqueda.trim() ? <CheckCircle2 size={32} className="text-emerald-400" /> : <Inbox size={32} className="text-slate-300" />}
            {cargando
              ? 'Cargando…'
              : lista.length === 0
                ? 'Todavía no hay clientes registrados.'
                : busqueda.trim()
                  ? 'Ninguna membresía coincide con la búsqueda.'
                  : activa === 'atender' ? 'Todo al día: ninguna membresía necesita algo hoy.' : 'No hay membresías en esta pestaña.'}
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
                {visibles.map(({ m, a }) => (
                  <tr key={m.id} onClick={() => abrirDetalle(m.id)} className="cursor-pointer align-top transition hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{m.empresa}</p>
                      <p className="text-xs text-slate-500">RUC {m.ruc} · {m.nombre}</p>
                      {a && <p className="mt-1 text-xs font-medium text-amber-700">{a.motivo}</p>}
                      {/* En celular las columnas se resumen debajo del nombre */}
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 md:hidden">
                        <Insignia estado={m.estado} />
                        <span className="text-xs text-slate-500">{m.usadas} de {m.limite} consultas · vence el {fecha(m.periodo_vence)}</span>
                      </div>
                    </td>
                    <td className="hidden px-4 py-3 md:table-cell">
                      {/* La línea de abajo empieza donde empieza el texto de la etiqueta */}
                      <Insignia estado={m.estado} />
                      <p className="mt-1 pl-2.5 text-xs text-slate-400">{m.origen === 'prueba' ? 'Prueba gratis' : 'Pagada'}</p>
                    </td>
                    <td className="hidden px-4 py-3 md:table-cell"><Consultas m={m} /></td>
                    <td className="hidden px-4 py-3 md:table-cell"><Vence m={m} /></td>
                    <td className="px-4 py-3 text-right align-middle">
                      <div className="flex items-center justify-end gap-1">
                        {a && <BotonAccion m={m} accion={a.accion} onDialogo={(tipo) => abrirDialogo(tipo, m)} compacto />}
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); abrirDetalle(m.id); }}
                          aria-label={`Ver la membresía de ${m.empresa}`}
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

      {/* Panel de la membresía: primero la situación y lo que hay que hacer; luego contacto, notas e historial */}
      {detalle && createPortal(
        <div className="font-intranet fixed inset-0 z-50 flex justify-end bg-slate-900/40 text-slate-800" onClick={cerrarDetalle}>
          <aside role="dialog" aria-modal="true" aria-label={`Membresía de ${detalle.empresa}`} onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-base font-semibold text-slate-800">{detalle.empresa}</h2>
                  <Insignia estado={detalle.estado} />
                </div>
                <p className="mt-0.5 text-xs text-slate-500">RUC {detalle.ruc} · cliente desde el {fecha(detalle.creada)}</p>
              </div>
              <button type="button" onClick={cerrarDetalle} aria-label="Cerrar" className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={18} /></button>
            </header>

            <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
              <section className="rounded-xl border border-slate-200 p-4" aria-label="Situación">
                {atencionDetalle && <p className="mb-2 text-sm font-semibold text-amber-700">{atencionDetalle.motivo}</p>}
                <p className="text-sm leading-relaxed text-slate-700">
                  {situacion(detalle)}
                  {vigente(detalle) && <span className="text-slate-500"> Quedan {plural(detalle.dias_periodo, 'día', 'días')}.</span>}
                </p>
                <div className="mt-3"><Consultas m={detalle} /></div>
                <p className="mt-3 text-xs text-slate-400">
                  {detalle.ultimo_pago ? `Último pago registrado el ${fecha(detalle.ultimo_pago)}` : 'Sin pagos registrados'} · {plural(detalle.consultas_total, 'consulta', 'consultas')} en total
                </p>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  {principal === 'contactar' ? (
                    <a href={enlaceWhatsApp(detalle)} target="_blank" rel="noopener noreferrer" className={`${BOTON} bg-brand-600 font-semibold text-white hover:bg-brand-700`}>
                      <MessageCircle size={16} /> Escribir por WhatsApp
                    </a>
                  ) : (
                    <button type="button" onClick={() => abrirDialogo(principal, detalle)} className={`${BOTON} bg-brand-600 font-semibold text-white hover:bg-brand-700`}>
                      {ACCIONES[principal].icono} {ACCIONES[principal].texto}
                    </button>
                  )}
                  {principal !== 'activar' && (
                    <button type="button" onClick={() => abrirDialogo('activar', detalle)} className={`${BOTON} border border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50`}>
                      <CalendarPlus size={16} /> Activar días
                    </button>
                  )}
                  {principal !== 'consultas' && puedeConsultar(detalle) && (
                    <button type="button" onClick={() => abrirDialogo('consultas', detalle)} className={`${BOTON} border border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50`}>
                      <Plus size={16} /> Agregar consultas
                    </button>
                  )}
                  {!detalle.activa && principal !== 'reactivar' && detalle.puede_reactivar && (
                    <button type="button" onClick={() => abrirDialogo('reactivar', detalle)} className={`${BOTON} text-emerald-700 hover:bg-emerald-50`}>
                      <Power size={16} /> Reactivar
                    </button>
                  )}
                </div>
              </section>

              <section>
                <h3 className="text-sm font-semibold text-slate-800">Contacto</h3>
                <dl className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
                  <div className="flex items-center gap-3 px-3.5 py-2.5">
                    <dt className="sr-only">Nombre</dt>
                    <UserRound size={15} className="shrink-0 text-slate-400" />
                    <dd className="min-w-0 flex-1 text-slate-700">{detalle.nombre} <span className="text-slate-400">· {detalle.perfil}, {detalle.ciudad}</span></dd>
                  </div>
                  <div className="flex items-center gap-3 px-3.5 py-2.5">
                    <dt className="sr-only">Correo</dt>
                    <Mail size={15} className="shrink-0 text-slate-400" />
                    <dd className="min-w-0 flex-1 truncate"><a href={`mailto:${detalle.correo}`} className="text-slate-700 underline-offset-2 hover:text-brand-700 hover:underline">{detalle.correo}</a></dd>
                  </div>
                  <div className="flex items-center gap-3 px-3.5 py-2.5">
                    <dt className="sr-only">Celular</dt>
                    <Phone size={15} className="shrink-0 text-slate-400" />
                    <dd className="flex min-w-0 flex-1 items-center justify-between gap-2">
                      <span className="text-slate-700">{detalle.telefono}</span>
                      <a href={enlaceWhatsApp(detalle)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline">
                        <MessageCircle size={13} /> WhatsApp
                      </a>
                    </dd>
                  </div>
                  <div className="flex items-start gap-3 px-3.5 py-2.5">
                    <dt className="sr-only">Portal Cliente</dt>
                    <KeyRound size={15} className="mt-0.5 shrink-0 text-slate-400" />
                    <dd className="min-w-0 flex-1 text-slate-700">
                      {!detalle.tiene_usuario ? 'Sin acceso al Portal Cliente' : detalle.acceso === 'cliente' ? 'Cliente con servicios en el Portal Cliente' : 'Tiene acceso al Portal Cliente'}
                      <span className="block text-xs text-slate-400">
                        {!detalle.tiene_usuario
                          ? 'Su correo ya pertenece a otra cuenta de MHORIZON.'
                          : detalle.acceso === 'cliente'
                            ? 'Ve su panel, biblioteca, consultas e informativos. Entra con su usuario de siempre.'
                            : 'Ve sus consultas e informativos. Entra con su correo; si olvidó la contraseña, la crea en "Recuperar credenciales".'}
                      </span>
                      {detalle.acceso === 'miembro' && (
                        <button type="button" onClick={() => abrirDialogo('cliente', detalle)} className={`${BOTON} mt-2 border border-slate-200 py-1.5 text-slate-700 hover:border-brand-600 hover:text-brand-700`}>
                          <UserPlus size={15} /> Convertir en cliente
                        </button>
                      )}
                    </dd>
                  </div>
                </dl>
              </section>

              <section>
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor="notas-membresia" className="text-sm font-semibold text-slate-800">Notas del equipo</label>
                  <span className={`text-xs ${estadoNota === 'error' ? 'text-rose-600' : 'text-slate-400'}`} aria-live="polite">
                    {estadoNota === 'guardando' ? 'Guardando…' : estadoNota === 'guardada' ? 'Guardada' : estadoNota === 'error' ? 'No se guardó. Intente de nuevo.' : 'Se guarda sola'}
                  </span>
                </div>
                <textarea
                  id="notas-membresia"
                  value={notas}
                  onChange={(e) => { setNotas(e.target.value); if (estadoNota) setEstadoNota(''); }}
                  onBlur={guardarNotas}
                  rows={3}
                  maxLength={2000}
                  placeholder="Acuerdos, forma de pago, a quién llamar"
                  className={`${CAMPO} mt-2 resize-y`}
                />
              </section>

              <section>
                <h3 className="text-sm font-semibold text-slate-800">Consultas ({detalle.consultas.length})</h3>
                {detalle.consultas.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500">Todavía no ha consultado.</p>
                ) : (
                  <>
                    <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
                      {consultas.map((c) => (
                        <li key={c.id} className="flex items-start gap-3 px-3.5 py-2.5 text-sm">
                          <FileText size={15} className="mt-0.5 shrink-0 text-slate-400" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-slate-700">{c.asunto || c.resumen}</p>
                            <p className="text-xs text-slate-400">{c.numero} · {fecha(c.creada)}</p>
                          </div>
                          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${c.estado === 'respondida' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                            {c.estado === 'respondida' ? 'Respondida' : 'En revisión'}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {detalle.consultas.length > 5 && (
                      <button type="button" onClick={() => setVerConsultas((v) => !v)} className="mt-2 cursor-pointer text-xs font-medium text-brand-700 hover:underline">
                        {verConsultas ? 'Ver menos' : `Ver las ${detalle.consultas.length}`}
                      </button>
                    )}
                  </>
                )}
              </section>

              <section>
                <h3 className="text-sm font-semibold text-slate-800">Historial</h3>
                <ol className="mt-3 space-y-3 border-l border-slate-200 pl-4">
                  {historial.map((e) => (
                    <li key={e.id} className="relative text-sm">
                      <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-slate-300" />
                      <p className="font-medium text-slate-700">{TIPO_EVENTO[e.tipo] ?? e.tipo}</p>
                      {e.detalle && <p className="text-xs text-slate-500">{e.detalle}</p>}
                      <p className="text-xs text-slate-400">{e.por} · {fechaHora(e.fecha)}</p>
                    </li>
                  ))}
                </ol>
                {detalle.eventos.length > 3 && (
                  <button type="button" onClick={() => setVerHistorial((v) => !v)} className="mt-2 cursor-pointer text-xs font-medium text-brand-700 hover:underline">
                    {verHistorial ? 'Ver menos' : `Ver todo el historial (${detalle.eventos.length})`}
                  </button>
                )}
              </section>

              {/* Desactivar es poco frecuente y corta el acceso: va al final, lejos de las acciones del día a día */}
              {detalle.activa && (
                <section className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
                  <p className="text-xs text-slate-500">Corta el acceso al chat. Conserva su usuario y su historial.</p>
                  <button type="button" onClick={() => abrirDialogo('desactivar', detalle)} className={`${BOTON} border border-slate-200 py-1.5 text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700`}>
                    <PowerOff size={15} /> Desactivar membresía
                  </button>
                </section>
              )}
            </div>
          </aside>
        </div>,
        document.body,
      )}

      {solicitud && createPortal(
        <RevisarSolicitud
          key={solicitud.id}
          s={solicitud}
          onCerrar={() => onAbrir(null)}
          onHecho={(texto) => {
            onAbrir(null);
            setAviso({ tipo: 'ok', texto });
            void actualizarSolicitudes();
            void cargar();
          }}
        />,
        document.body,
      )}
      {nueva && <DialogoNueva onCerrar={() => setNueva(false)} onHecho={(texto) => { setNueva(false); setAviso({ tipo: 'ok', texto }); setPestana('todas'); cargar(); }} />}
      {dialogo?.tipo === 'activar' && <DialogoActivar m={dialogo.m} onCerrar={() => setDialogo(null)} onHecho={alTerminar} />}
      {dialogo?.tipo === 'consultas' && <DialogoConsultas m={dialogo.m} onCerrar={() => setDialogo(null)} onHecho={alTerminar} />}
      {dialogo?.tipo === 'cliente' && <DialogoCliente m={dialogo.m} onCerrar={() => setDialogo(null)} onHecho={alTerminar} />}
      {(dialogo?.tipo === 'desactivar' || dialogo?.tipo === 'reactivar') && (
        <DialogoEstado m={dialogo.m} modo={dialogo.tipo} onCerrar={() => setDialogo(null)} onHecho={alTerminar} />
      )}
    </div>
  );
};

export default Membresias;
