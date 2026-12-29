import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { FileKey, Loader2, PenLine, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import api from '../../../../api/axios';
import { agregarFirma, borrarFirma, firmar, listarFirmas, type FirmaGuardada } from './firmaElectronica';

type Props = {
  id: number;
  correo: string;
  respuesta: string;
  onListo: (mensaje: string) => void;
  onCancelar: () => void;
};

const caducada = (f: FirmaGuardada) => f.vence.getTime() < Date.now();
const fecha = (d: Date) => d.toLocaleDateString('es-EC', { dateStyle: 'long' });

const BOTON = 'inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-50';
const SECUNDARIO = `${BOTON} border border-slate-200 text-slate-700 hover:border-brand-500`;
const PRINCIPAL = `${BOTON} bg-brand-600 font-semibold text-white shadow-sm hover:bg-brand-700`;

// Ventana para elegir la firma guardada en este navegador, firmar el informe y enviarlo al cliente
const FirmarInforme: React.FC<Props> = ({ id, correo, respuesta, onListo, onCancelar }) => {
  const [firmas, setFirmas] = useState<FirmaGuardada[] | null>(null);
  const [elegida, setElegida] = useState<string | null>(null);
  const [agregando, setAgregando] = useState(false);
  const [quitar, setQuitar] = useState<string | null>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [contrasena, setContrasena] = useState('');
  const [paso, setPaso] = useState('');
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const ocupado = paso !== '';
  const formulario = agregando || firmas?.length === 0;
  const firma = firmas?.find((f) => f.id === elegida && !caducada(f));

  useEffect(() => {
    listarFirmas()
      .catch(() => [] as FirmaGuardada[])
      .then((lista) => {
        setFirmas(lista);
        setElegida(lista.find((f) => !caducada(f))?.id ?? null);
      });
  }, []);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && !ocupado && onCancelar();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [ocupado, onCancelar]);

  const guardarFirma = async () => {
    if (!archivo || !contrasena) return;
    setPaso('Guardando la firma…');
    try {
      const nueva = await agregarFirma(archivo, contrasena);
      setFirmas(await listarFirmas());
      setElegida(nueva.id);
      setAgregando(false);
      setArchivo(null);
      setContrasena('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar la firma.');
    } finally {
      setPaso('');
    }
  };

  const quitarFirma = async (cual: string) => {
    try {
      await borrarFirma(cual);
      const lista = await listarFirmas();
      setFirmas(lista);
      setElegida(lista.find((f) => !caducada(f))?.id ?? null);
    } catch {
      setError('No se pudo quitar la firma.');
    } finally {
      setQuitar(null);
    }
  };

  const firmarYEnviar = async () => {
    if (!firma) return;
    try {
      setPaso('Preparando el informe…');
      const { data } = await api.post(`/consultas-tributarias/${id}/firma/preparar`, { respuesta, certificados: firma.certificados });
      setPaso('Firmando y enviando…');
      const { data: r } = await api.post(`/consultas-tributarias/${id}/firma/enviar`, {
        token: data.token,
        firma: await firmar(firma, data.atributos),
      });
      onListo(r.message || 'Informe firmado y enviado al cliente.');
    } catch (e) {
      const delServidor = axios.isAxiosError(e) ? e.response?.data?.message : null;
      setError(String(delServidor || 'No se pudo firmar el informe. Intente de nuevo.'));
      setPaso('');
    }
  };

  const alEnviar = (e: React.FormEvent) => {
    e.preventDefault();
    if (ocupado) return;
    setError('');
    void (formulario ? guardarFirma() : firmarYEnviar());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={() => !ocupado && onCancelar()}>
      <form
        onSubmit={alEnviar}
        role="dialog"
        aria-modal="true"
        aria-labelledby="firmar-titulo"
        autoComplete="off"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="firmar-titulo" className="text-base font-semibold text-slate-800">
          {formulario ? 'Agregar firma electrónica' : 'Firmar y enviar el informe'}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {formulario ? (
            'Solo se hace una vez en esta computadora. Después podrá elegirla y firmar sin el archivo ni la contraseña.'
          ) : (
            <>El informe CTC-{id} se firmará a nombre de Milton Montecé y se enviará a <b>{correo}</b>. Después ya no se podrá editar.</>
          )}
        </p>

        {firmas === null ? (
          <p className="mt-5 flex items-center gap-2 text-sm text-slate-500"><Loader2 size={15} className="animate-spin" /> Buscando sus firmas…</p>
        ) : formulario ? (
          <>
            <div className="mt-5">
              <span className="text-sm font-medium text-slate-700">Archivo de firma (.p12 o .pfx)</span>
              <input
                ref={input}
                type="file"
                accept=".p12,.pfx"
                hidden
                onChange={(e) => {
                  setArchivo(e.target.files?.[0] ?? null);
                  setError('');
                }}
              />
              <button
                type="button"
                onClick={() => input.current?.click()}
                disabled={ocupado}
                className="mt-1.5 flex w-full cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-left text-sm text-slate-700 transition hover:border-brand-500 disabled:opacity-60"
              >
                <FileKey size={16} className="shrink-0 text-slate-400" />
                <span className="truncate">{archivo ? archivo.name : 'Elegir archivo'}</span>
              </button>
            </div>
            <label className="mt-4 block text-sm font-medium text-slate-700">
              Contraseña de la firma
              <input
                type="password"
                value={contrasena}
                onChange={(e) => {
                  setContrasena(e.target.value);
                  setError('');
                }}
                disabled={ocupado}
                autoComplete="new-password"
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
              />
            </label>
            <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-slate-500">
              <ShieldCheck size={15} className="mt-px shrink-0 text-emerald-600" />
              Queda guardada solo en este navegador. La contraseña no se guarda y nada se envía al servidor. Agréguela únicamente en su computadora.
            </p>
          </>
        ) : (
          <fieldset className="mt-5" disabled={ocupado}>
            <legend className="text-sm font-medium text-slate-700">Firma electrónica</legend>
            <div className="mt-1.5 space-y-2">
              {firmas.map((f) => (
                <div
                  key={f.id}
                  className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 ${f.id === elegida ? 'border-brand-500 bg-brand-50' : 'border-slate-200'}`}
                >
                  <label className={`flex min-w-0 flex-1 items-center gap-3 ${caducada(f) ? 'opacity-60' : 'cursor-pointer'}`}>
                    <input
                      type="radio"
                      name="firma"
                      checked={f.id === elegida}
                      disabled={caducada(f)}
                      onChange={() => setElegida(f.id)}
                      className="accent-brand-600"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-slate-800">{f.nombre}</span>
                      <span className={`block text-xs ${caducada(f) ? 'text-rose-600' : 'text-slate-500'}`}>
                        {caducada(f) ? 'Caducó' : 'Vence'} el {fecha(f.vence)}
                      </span>
                    </span>
                  </label>
                  {quitar === f.id ? (
                    <button type="button" onClick={() => quitarFirma(f.id)} className="cursor-pointer whitespace-nowrap text-xs font-semibold text-rose-600 hover:underline">
                      Sí, quitar
                    </button>
                  ) : (
                    <button type="button" onClick={() => setQuitar(f.id)} aria-label={`Quitar la firma de ${f.nombre}`} className="cursor-pointer p-1 text-slate-400 hover:text-rose-600">
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setAgregando(true);
                setError('');
              }}
              className="mt-2.5 inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline"
            >
              <Plus size={15} /> Agregar otra firma
            </button>
          </fieldset>
        )}

        {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              if (agregando && firmas?.length) {
                setAgregando(false);
                setArchivo(null);
                setContrasena('');
                setError('');
              } else onCancelar();
            }}
            disabled={ocupado}
            className={SECUNDARIO}
          >
            {agregando && firmas?.length ? 'Volver' : 'Cancelar'}
          </button>
          <button type="submit" disabled={ocupado || (formulario ? !archivo || !contrasena : !firma)} className={PRINCIPAL}>
            {ocupado ? <Loader2 size={15} className="animate-spin" /> : formulario ? <FileKey size={15} /> : <PenLine size={15} />}
            {paso || (formulario ? 'Guardar firma' : 'Firmar y enviar')}
          </button>
        </div>
      </form>
    </div>
  );
};

export default FirmarInforme;