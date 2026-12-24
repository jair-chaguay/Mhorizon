import { useState, type ReactNode } from 'react';
import axios from 'axios';
import { Loader2, MessageCircle } from 'lucide-react';
import api from '../../../../api/axios';
import { ListaDesplegable } from '../../../ListaDesplegable';
import { DetallePago } from '../../../Membresia/ElegirPlazo';
import { PERFILES, formatearRuc } from '../../../Membresia/membresiaApi';
import { MESES_MAXIMO, calcularPrecio, dinero, textoPlazo } from '../../../Membresia/plazo';
import { hace } from '../aclaraciones';
import { Aviso, Dialogo } from '../Dialogo';
import { BOTON_PELIGRO, BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO } from '../estilos';
import type { SolicitudMembresia } from '../solicitudesMembresia';

const mensajeError = (e: unknown, porDefecto: string) => (axios.isAxiosError(e) && e.response?.data?.message ? String(e.response.data.message) : porDefecto);

const whatsApp = (s: SolicitudMembresia) => {
  const digitos = s.telefono.replace(/\D/g, '');
  const texto = `Hola ${s.nombre.split(' ')[0]}, le saluda el equipo de MHORIZON. Recibimos su solicitud para activar la membresía de ${s.empresa}.`;
  return `https://wa.me/${digitos.startsWith('0') ? `593${digitos.slice(1)}` : digitos}?text=${encodeURIComponent(texto)}`;
};

const Dato = ({ nombre, children }: { nombre: string; children: ReactNode }) => (
  <div className="flex gap-3">
    <dt className="w-20 shrink-0 text-slate-500">{nombre}</dt>
    <dd className="min-w-0 text-slate-800 [overflow-wrap:anywhere]">{children}</dd>
  </div>
);

// Empresas que quieren contratar sin la prueba. Va arriba de las membresías y solo aparece si hay alguna por atender.
export const SolicitudesMembresia = ({ solicitudes, onRevisar }: { solicitudes: SolicitudMembresia[]; onRevisar: (id: number) => void }) => (
  <section className="overflow-hidden rounded-xl border border-slate-200 bg-white" aria-labelledby="tit-solicitudes">
    <div className="border-b border-slate-100 px-5 py-4">
      <h2 id="tit-solicitudes" className="text-base font-semibold text-slate-900">Solicitudes de activación ({solicitudes.length})</h2>
      <p className="mt-0.5 text-sm text-slate-500">Quieren contratar la membresía sin la prueba. Su usuario se crea cuando acepte la solicitud.</p>
    </div>
    <ul className="divide-y divide-slate-100">
      {solicitudes.map((s) => (
        <li key={s.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:gap-6">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900">{s.empresa}</p>
            <p className="truncate text-xs text-slate-500">{s.nombre} · {hace(s.creada)}</p>
          </div>
          <div className="text-sm sm:w-40">
            <p className="text-slate-800">{textoPlazo(s.meses)}</p>
            <p className="text-xs tabular-nums text-slate-500">{dinero(s.precio.total)} con IVA</p>
          </div>
          <button type="button" onClick={() => onRevisar(s.id)} className={`${BOTON_SECUNDARIO} shrink-0`}>Revisar</button>
        </li>
      ))}
    </ul>
  </section>
);

export const RevisarSolicitud = ({ s, onCerrar, onHecho }: { s: SolicitudMembresia; onCerrar: () => void; onHecho: (texto: string) => void }) => {
  const [meses, setMeses] = useState(s.meses);
  const [nota, setNota] = useState('');
  const [rechazando, setRechazando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const precio = meses === s.meses ? s.precio : calcularPrecio(meses);

  const enviar = async (accion: () => Promise<string>) => {
    setEnviando(true);
    setError('');
    try {
      onHecho(await accion());
    } catch (e) {
      setError(mensajeError(e, 'No se pudo completar. Intente de nuevo.'));
      setEnviando(false);
    }
  };

  const aceptar = () =>
    enviar(async () => {
      const { data } = await api.post(`/membresias/solicitudes/${s.id}/aceptar`, { meses, nota: nota.trim() || undefined });
      const vence = new Date(data.membresia.periodo_vence).toLocaleDateString('es-EC', { day: 'numeric', month: 'long', year: 'numeric' });
      return `${s.empresa}: usuario creado y membresía activa hasta el ${vence}. ${data.correo_enviado ? `Se le avisó a ${s.correo}.` : 'No se pudo enviar el correo de aviso al cliente.'}`;
    });
  const rechazar = () =>
    enviar(async () => {
      await api.post(`/membresias/solicitudes/${s.id}/rechazar`, { motivo: motivo.trim() || undefined });
      return `${s.empresa}: solicitud rechazada.`;
    });

  if (rechazando) {
    return (
      <Dialogo
        titulo="¿Rechazar esta solicitud?"
        descripcion={s.empresa}
        ancho="md"
        ocupado={enviando}
        onClose={onCerrar}
        pie={
          <>
            <button type="button" onClick={() => { setRechazando(false); setError(''); }} disabled={enviando} className={BOTON_SECUNDARIO}>Volver</button>
            <button type="button" onClick={rechazar} disabled={enviando} className={BOTON_PELIGRO}>
              {enviando && <Loader2 size={15} className="animate-spin" />} Rechazar solicitud
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-slate-600">No se crea ningún usuario y al cliente no se le envía ningún correo. Si corresponde, avísele usted.</p>
        <label className="block text-sm font-medium text-slate-700">
          Motivo <span className="font-normal text-slate-500">(opcional, solo lo ve el equipo)</span>
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200} className={`${CAMPO} mt-1.5`} />
        </label>
        {error && <Aviso>{error}</Aviso>}
      </Dialogo>
    );
  }

  return (
    <Dialogo
      titulo={s.empresa}
      descripcion={`RUC ${formatearRuc(s.ruc)} · Recibida ${hace(s.creada)}`}
      ocupado={enviando}
      onClose={onCerrar}
      pie={
        <>
          <button type="button" onClick={() => { setRechazando(true); setError(''); }} disabled={enviando} className={`${BOTON_SECUNDARIO} sm:mr-auto`}>Rechazar</button>
          <button type="button" onClick={aceptar} disabled={enviando} className={BOTON_PRIMARIO}>
            {enviando && <Loader2 size={15} className="animate-spin" />} {enviando ? 'Creando el usuario…' : 'Aceptar y crear usuario'}
          </button>
        </>
      }
    >
      <dl className="space-y-2 text-sm">
        <Dato nombre="Contacto">{s.nombre} <span className="text-slate-500">({PERFILES.find((p) => p.valor === s.perfil)?.texto ?? s.perfil})</span></Dato>
        <Dato nombre="Correo"><a href={`mailto:${s.correo}`} className="hover:text-brand-700 hover:underline">{s.correo}</a></Dato>
        <Dato nombre="Celular">
          {s.telefono}
          <a href={whatsApp(s)} target="_blank" rel="noopener noreferrer" className="ml-3 inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">
            <MessageCircle size={14} /> WhatsApp
          </a>
        </Dato>
        <Dato nombre="Ciudad">{s.ciudad}</Dato>
      </dl>

      <div className="border-t border-slate-100 pt-5">
        <p id="plazo-solicitud" className="mb-1.5 text-sm font-medium text-slate-700">Plazo que se activa</p>
        <ListaDesplegable
          labelledBy="plazo-solicitud"
          value={String(meses)}
          onChange={(v) => setMeses(Number(v))}
          opciones={Array.from({ length: MESES_MAXIMO }, (_, i) => ({ valor: String(i + 1), texto: textoPlazo(i + 1) }))}
          disabled={enviando}
          className={CAMPO}
        />
        {meses !== s.meses && <p className="mt-1.5 text-[13px] text-amber-700">El cliente solicitó {textoPlazo(s.meses)}.</p>}
        <div className="mt-3"><DetallePago precio={precio} /></div>
      </div>

      <label className="block text-sm font-medium text-slate-700">
        Referencia del pago <span className="font-normal text-slate-500">(opcional)</span>
        <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={150} disabled={enviando} placeholder="Número de factura o de comprobante" className={`${CAMPO} mt-1.5`} />
      </label>

      <p className="text-[13px] leading-relaxed text-slate-600">
        Acepte cuando el pago esté confirmado. Se crea su usuario con la contraseña que eligió, se activa la membresía y se le avisa por correo.
      </p>
      {error && <Aviso>{error}</Aviso>}
    </Dialogo>
  );
};
