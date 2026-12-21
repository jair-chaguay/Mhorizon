/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect } from 'react';
import { Loader2, Plus, Trash2, TriangleAlert, X } from 'lucide-react';
import api from '../../../../api/axios';
import { ListaDesplegable } from '../../../ListaDesplegable';
import { Bloque, Campo, Ficha, Interruptor } from '../PiezasFormulario';

const validarModulo10 = (cedula: string): boolean => {
    const coeficientes = [2, 1, 2, 1, 2, 1, 2, 1, 2];
    const verificador = parseInt(cedula.charAt(9), 10);
    let suma = 0;

    for (let i = 0; i < 9; i++) {
        let valor = parseInt(cedula.charAt(i), 10) * coeficientes[i];
        if (valor >= 10) valor -= 9;
        suma += valor;
    }

    const modulo = suma % 10;
    const digitoCalculado = modulo === 0 ? 0 : 10 - modulo;
    return digitoCalculado === verificador;
};

const validarModulo11Sociedades = (ruc: string): boolean => {
    const coeficientes = [4, 3, 2, 7, 6, 5, 4, 3, 2];
    const verificador = parseInt(ruc.charAt(9), 10);
    let suma = 0;

    for (let i = 0; i < 9; i++) {
        suma += parseInt(ruc.charAt(i), 10) * coeficientes[i];
    }

    const modulo = suma % 11;
    const digitoCalculado = modulo === 0 ? 0 : 11 - modulo;
    return digitoCalculado === verificador;
};

const validarModulo11Publicas = (ruc: string): boolean => {
    if (ruc.charAt(9) !== '0') return false;

    const coeficientes = [3, 2, 7, 6, 5, 4, 3, 2];
    const verificador = parseInt(ruc.charAt(8), 10);
    let suma = 0;

    for (let i = 0; i < 8; i++) {
        suma += parseInt(ruc.charAt(i), 10) * coeficientes[i];
    }

    const modulo = suma % 11;
    const digitoCalculado = modulo === 0 ? 0 : 11 - modulo;
    return digitoCalculado === verificador;
};

interface ValidacionResult {
    valido: boolean;
    mensaje?: string;
    tipo?: "Persona Natural" | "Sociedad Privada" | "Entidad Pública";
}

const validarEstructuraRUC = (ruc: string): ValidacionResult => {
    if (!ruc || ruc.length !== 13) return { valido: false, mensaje: "El RUC debe tener exactamente 13 dígitos numéricos." };
    if (ruc.substring(10, 13) !== "001") return { valido: false, mensaje: "Todo RUC debe terminar invariablemente en 001." };

    const provincia = parseInt(ruc.substring(0, 2), 10);
    if (provincia < 1 || provincia > 24) return { valido: false, mensaje: "Los dos primeros dígitos (código de provincia) son inválidos." };

    const tercerDigito = parseInt(ruc.charAt(2), 10);

    if (tercerDigito < 6) {
        if (!validarModulo10(ruc.substring(0, 10))) return { valido: false, mensaje: "Fallo en la validación de Cédula/Persona Natural (Módulo 10)." };
        return { valido: true, tipo: "Persona Natural" };
    } else if (tercerDigito === 9) {
        const pasaModulo11 = validarModulo11Sociedades(ruc);
        if (!pasaModulo11) {
            console.warn(`El RUC ${ruc} no pasa el Módulo 11 clásico, pero se acepta por flexibilización del SRI.`)
        }
        return { valido: true, tipo: "Sociedad Privada" }
    } else if (tercerDigito === 6) {
        if (!validarModulo11Publicas(ruc)) return { valido: false, mensaje: "Fallo en la validación de Entidad Pública (Módulo 11)." };
        return { valido: true, tipo: "Entidad Pública" };
    } else {
        return { valido: false, mensaje: "El tercer dígito del RUC es inválido." };
    }
};

interface ModalAñadirClienteProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

export const ModalAñadirCliente: React.FC<ModalAñadirClienteProps> = ({ isOpen, onClose, onSuccess }) => {

    const [razonSocial, setRazonSocial] = useState('');
    const [identificacion, setIdentificacion] = useState('');
    const [score, setScore] = useState<number>(100);
    const [correo, setCorreo] = useState('');
    const [password, setPassword] = useState('');
    const [tiposServicioSeleccionados, setTiposServicioSeleccionados] = useState<string[]>([]);
    const [representantes, setRepresentantes] = useState([
        { nombre: '', correo: '', cargo: '', telefono: '' }
    ]);
    const [tipoContribuyente, setTipoContribuyente] = useState('Persona Natural');
    const [regimenTributario, setRegimenTributario] = useState('General');
    const [agenteRetencion, setAgenteRetencion] = useState(false);
    const [actividadEconomica, setActividadEconomica] = useState('');
    const [sector, setSector] = useState('Servicios');
    const [telefonoContacto, setTelefonoContacto] = useState(''); // Teléfono de la empresa en general
    const [gestoresSeleccionados, setGestoresSeleccionados] = useState<number[]>([]);
    const [usuariosGestores, setUsuariosGestores] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const handleServicioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setTiposServicioSeleccionados(prev =>
            e.target.checked ? [...prev, value] : prev.filter(s => s !== value)
        );
    };
    const handleRepresentanteChange = (index: number, field: string, value: string) => {
        const nuevosRepresentantes = [...representantes];
        (nuevosRepresentantes[index] as any)[field] = value;
        setRepresentantes(nuevosRepresentantes);
    };
    const agregarRepresentante = () => {
        setRepresentantes([...representantes, { nombre: '', correo: '', cargo: '', telefono: '' }]);
    };
    const eliminarRepresentante = (index: number) => {
        const nuevos = representantes.filter((_, i) => i !== index);
        setRepresentantes(nuevos);
    };



    useEffect(() => {
        const fetchUsuarios = async () => {
            try {
                const { data } = await api.get('/usuario');
                const filtrados = data.usuarios.filter((u: any) => u.rol_id === 1 || u.rol_id === 3);
                setUsuariosGestores(filtrados);
            } catch (error) {
                console.error("Error al cargar usuarios gestores:", error);
            }
        };

        if (isOpen) {
            fetchUsuarios();
            setRazonSocial('');
            setIdentificacion('');
            setScore(100);
            setCorreo('');
            setPassword('');
            setGestoresSeleccionados([]);
            setTiposServicioSeleccionados([]);
            setRepresentantes([{ nombre: '', correo: '', cargo: '', telefono: '' }]);
            setTipoContribuyente('Persona Natural');
            setRegimenTributario('General');
            setAgenteRetencion(false);
            setActividadEconomica('');
            setSector('Servicios');
            setTelefonoContacto('');
            setErrorMsg('');
        }
    }, [isOpen]);

    // Esc cierra el formulario (como la X)
    useEffect(() => {
        if (!isOpen) return;
        const alTeclear = (e: KeyboardEvent) => e.key === 'Escape' && !loading && onClose();
        document.addEventListener('keydown', alTeclear);
        return () => document.removeEventListener('keydown', alTeclear);
    }, [isOpen, loading, onClose]);

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setErrorMsg('');

        if (gestoresSeleccionados.length === 0) {
            setErrorMsg("Debes seleccionar al menos un gestor para el cliente.");
            return;
        }


        const representantesInvalidos = representantes.some(rep => rep.nombre.trim() === '');
        if (representantesInvalidos) {
            setErrorMsg("Todos los representantes añadidos deben tener al menos un nombre.");
            return;
        }


        const identificacionClean = identificacion.trim();

        const validacion = validarEstructuraRUC(identificacionClean);
        if (!validacion.valido) {
            setErrorMsg("RUC Inválido: " + validacion.mensaje);
            return;
        }

        setLoading(true);
        try {
            const payload = {
                razon_social_nombres: razonSocial,
                identificacion: identificacionClean,
                score_tributario: score,
                correo: correo,
                password: password,
                gestores: gestoresSeleccionados,

                tipo_servicio: tiposServicioSeleccionados,
                representantes: representantes,
                tipo_contribuyente: tipoContribuyente,
                regimen_tributario: regimenTributario,
                agente_retencion: agenteRetencion,
                actividad_economica: actividadEconomica,
                sector: sector,
                telefono_contacto: telefonoContacto
            };

            await api.post('/cliente', payload);

            onSuccess();
            onClose();
            alert("Cliente añadido exitosamente");

        } catch (error: any) {
            const msg = error?.response?.data?.message || "Error al crear cliente";
            setErrorMsg(msg);
            console.error(error?.response?.data?.errors);
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div id="add-client-modal" className="font-intranet fixed inset-0 z-[150] flex items-end justify-center bg-slate-900/50 transition-opacity duration-300 sm:items-center sm:p-4">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="anadir-cliente-titulo"
                className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
            >
                <header className="relative border-b border-slate-100 px-6 pb-4 pt-5 sm:px-7">
                    <p className="text-xs font-medium text-slate-500">Directorio de clientes</p>
                    <h2 id="anadir-cliente-titulo" className="mt-0.5 text-lg font-semibold tracking-tight text-slate-900">Añadir cliente</h2>
                    <p className="mt-1 text-sm text-slate-500">Registra la empresa, quién la gestiona y su usuario del Portal Cliente.</p>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Cerrar"
                        className="absolute right-4 top-4 grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-900"
                    >
                        <X size={18} />
                    </button>
                </header>

                <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
                    <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-6 py-6 sm:px-7">
                        {errorMsg && (
                            <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                                <TriangleAlert size={17} className="mt-px shrink-0" />
                                <span>{errorMsg}</span>
                            </div>
                        )}

                        <Bloque titulo="Empresa">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Campo etiqueta="Razón social" htmlFor="ac-razon">
                                    <input id="ac-razon" type="text" value={razonSocial} onChange={(e) => setRazonSocial(e.target.value)} placeholder="Empresa S.A." className={CAMPO} required />
                                </Campo>
                                <Campo etiqueta="RUC o cédula" htmlFor="ac-ruc">
                                    <input id="ac-ruc" type="text" inputMode="numeric" maxLength={13} value={identificacion} onChange={(e) => setIdentificacion(e.target.value)} placeholder="1790000000001" className={`${CAMPO} tabular-nums`} required />
                                </Campo>
                                <div className="sm:col-span-2">
                                    <Campo etiqueta="Actividad económica" htmlFor="ac-actividad" opcional>
                                        <textarea id="ac-actividad" value={actividadEconomica} onChange={(e) => setActividadEconomica(e.target.value)} placeholder="Actividad principal de la empresa" rows={2} className={`${CAMPO} resize-none`} />
                                    </Campo>
                                </div>
                            </div>
                        </Bloque>

                        <Bloque titulo="Datos tributarios">
                            <div className="grid gap-4 sm:grid-cols-3">
                                <Campo etiqueta="Tipo de contribuyente" id="ac-tipo-etiqueta">
                                    <ListaDesplegable labelledBy="ac-tipo-etiqueta" opciones={opciones(['Persona Natural', 'Sociedad'])} value={tipoContribuyente} onChange={setTipoContribuyente} className={CAMPO} />
                                </Campo>
                                <Campo etiqueta="Régimen tributario" id="ac-regimen-etiqueta">
                                    <ListaDesplegable labelledBy="ac-regimen-etiqueta" opciones={opciones(['General', 'RIMPE', 'Grande Contribuyente', 'Contribuyente Especial', 'Exportador habitual'])} value={regimenTributario} onChange={setRegimenTributario} className={CAMPO} />
                                </Campo>
                                <Campo etiqueta="Sector" id="ac-sector-etiqueta">
                                    <ListaDesplegable labelledBy="ac-sector-etiqueta" opciones={opciones(['Servicios', 'Comercial', 'Industrial', 'Turismo', 'Financiero', 'Otros'])} value={sector} onChange={setSector} className={CAMPO} />
                                </Campo>
                                <Campo etiqueta="Score tributario" htmlFor="ac-score" ayuda="De 0 a 100">
                                    <input id="ac-score" type="number" value={score} onChange={(e) => setScore(Number(e.target.value))} max="100" min="0" className={`${CAMPO} tabular-nums`} required />
                                </Campo>
                                <label className="flex cursor-pointer items-center justify-between gap-4 self-start rounded-lg border border-slate-200 px-4 py-2.5 sm:col-span-2 sm:mt-[1.375rem]">
                                    <span>
                                        <span className="block text-sm font-medium text-slate-800">Agente de retención</span>
                                        <span className="block text-xs text-slate-500">Designado por el SRI</span>
                                    </span>
                                    <Interruptor checked={agenteRetencion} onChange={(e) => setAgenteRetencion(e.target.checked)} />
                                </label>
                            </div>
                        </Bloque>

                        <Bloque titulo="Servicios contratados">
                            <div className="flex flex-wrap gap-2">
                                {['Impuestos', 'Outsourcing contable', 'Auditoria', 'Trabajos especiales', 'Outsourcing de Nomina'].map((servicio) => (
                                    <Ficha key={servicio} texto={servicio} value={servicio} checked={tiposServicioSeleccionados.includes(servicio)} onChange={handleServicioChange} />
                                ))}
                            </div>
                        </Bloque>

                        <Bloque titulo="Gestionado por" ayuda="Elija al menos una persona del equipo.">
                            {usuariosGestores.length > 0 ? (
                                <div className="flex flex-wrap gap-2">
                                    {usuariosGestores.map((u) => (
                                        <Ficha
                                            key={u.id}
                                            texto={`${u.nombre} ${u.apellido}`}
                                            checked={gestoresSeleccionados.includes(u.id)}
                                            onChange={(e) => {
                                                if (e.target.checked) {
                                                    setGestoresSeleccionados([...gestoresSeleccionados, u.id]);
                                                } else {
                                                    setGestoresSeleccionados(gestoresSeleccionados.filter(id => id !== u.id));
                                                }
                                            }}
                                        />
                                    ))}
                                </div>
                            ) : (
                                <p className="text-sm text-slate-400">No hay gestores disponibles.</p>
                            )}
                        </Bloque>

                        <Bloque
                            titulo="Contactos"
                            accion={
                                <button type="button" onClick={agregarRepresentante} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-brand-600 hover:text-brand-700">
                                    <Plus size={14} /> Añadir contacto
                                </button>
                            }
                        >
                            <div className="space-y-3">
                                {representantes.map((rep, index) => (
                                    <div key={index} className="rounded-lg border border-slate-200 p-4">
                                        <div className="mb-3 flex items-center justify-between gap-2">
                                            <p className="text-xs font-semibold text-slate-500">{index === 0 ? 'Contacto principal' : `Contacto ${index + 1}`}</p>
                                            {index > 0 && (
                                                <button type="button" onClick={() => eliminarRepresentante(index)} className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-slate-400 transition hover:bg-rose-50 hover:text-rose-600">
                                                    <Trash2 size={13} /> Quitar
                                                </button>
                                            )}
                                        </div>
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            <Campo etiqueta="Nombre completo" htmlFor={`ac-rep-${index}-nombre`}>
                                                <input id={`ac-rep-${index}-nombre`} type="text" value={rep.nombre} onChange={(e) => handleRepresentanteChange(index, 'nombre', e.target.value)} className={CAMPO} required />
                                            </Campo>
                                            <Campo etiqueta="Cargo" htmlFor={`ac-rep-${index}-cargo`} opcional>
                                                <input id={`ac-rep-${index}-cargo`} type="text" value={rep.cargo} onChange={(e) => handleRepresentanteChange(index, 'cargo', e.target.value)} placeholder="Gerente general" className={CAMPO} />
                                            </Campo>
                                            <Campo etiqueta="Correo" htmlFor={`ac-rep-${index}-correo`} opcional>
                                                <input id={`ac-rep-${index}-correo`} type="email" value={rep.correo} onChange={(e) => handleRepresentanteChange(index, 'correo', e.target.value)} placeholder="contacto@empresa.com" className={CAMPO} />
                                            </Campo>
                                            <Campo etiqueta="Celular" htmlFor={`ac-rep-${index}-telefono`} opcional>
                                                <input id={`ac-rep-${index}-telefono`} type="tel" value={rep.telefono} onChange={(e) => handleRepresentanteChange(index, 'telefono', e.target.value)} placeholder="099 999 9999" className={`${CAMPO} tabular-nums`} />
                                            </Campo>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </Bloque>

                        <Bloque titulo="Acceso al Portal Cliente" ayuda="Con este correo y contraseña el cliente entra a ver sus documentos.">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Campo etiqueta="Correo del usuario" htmlFor="ac-correo">
                                    <input id="ac-correo" type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="correo@empresa.com" autoComplete="off" className={CAMPO} required />
                                </Campo>
                                <Campo etiqueta="Contraseña" htmlFor="ac-clave" ayuda="8 caracteres o más">
                                    <input id="ac-clave" type="text" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" className={CAMPO} required minLength={8} />
                                </Campo>
                            </div>
                        </Bloque>
                    </div>

                    <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-white px-6 py-4 sm:flex-row sm:justify-end sm:px-7">
                        <button type="button" onClick={onClose} disabled={loading} className="cursor-pointer rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50">
                            Cancelar
                        </button>
                        <button type="submit" disabled={loading} className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-wait disabled:opacity-60">
                            {loading ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                            {loading ? 'Creando…' : 'Añadir cliente'}
                        </button>
                    </footer>
                </form>
            </div>
        </div>
    );
};

// ------------------------------------------------------------------ Piezas del formulario

const CAMPO =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20';

const opciones = (lista: string[]) => lista.map((v) => ({ valor: v, texto: v }));
