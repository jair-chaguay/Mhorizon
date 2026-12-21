/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useState } from 'react';
import {
    ArrowLeft, Briefcase, Building2, Check, ChevronRight, CircleCheck, Eye, Folder, Hash, Loader2, Pencil, Plus, Trash2, TriangleAlert, Upload, UserRound,
} from 'lucide-react';
import { ListaDesplegable } from '../../../ListaDesplegable';
import { Campo, Ficha, Interruptor } from '../PiezasFormulario';
import { ScrollReveal } from '../../../ScrollReveal';
import { type Cliente } from '../types';
import api from '../../../../api/axios';

export interface ObligacionTributaria {
    id: number;
    cliente_id: number;
    tipo_impuesto: string;
    fecha_presentacion: string;
    fecha_vencimiento_exacta: string;
    estado: 'Pendiente' | 'Presentado';
    creador?: {
        id: number;
        nombre: string;
        apellido: string;
    };
}

interface PerfilClienteProps {
    cliente: Cliente | any; // Usamos any de respaldo si el type no tiene las nuevas propiedades
    refreshSignal?: number;
    onBack: () => void;
    onOpenDeclaracion: () => void;
    onOpenSubir: (obligacionId: number, tipoImpuesto: string) => void;
    onOpenEliminar: (id: number | string, title: string) => void;
    onUpdateSuccess: (updatedCliente: Cliente) => void;
    onJumpToBiblioteca: (clienteId: number, periodoId: number) => void;
    onOpenCrearPeriodo: () => void;
    onOpenEditarObligacion: (obligacion: ObligacionTributaria) => void;
}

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
            console.warn(`El RUC ${ruc} no pasa el Módulo 11 clásico, pero se acepta por flexibilización del SRI.`);
        }
        return { valido: true, tipo: "Sociedad Privada" }
    } else if (tercerDigito === 6) {
        if (!validarModulo11Publicas(ruc)) return { valido: false, mensaje: "Fallo en la validación de Entidad Pública (Módulo 11)." };
        return { valido: true, tipo: "Entidad Pública" };
    } else {
        return { valido: false, mensaje: "El tercer dígito del RUC es inválido." };
    }
};


const PerfilCliente: React.FC<PerfilClienteProps> = ({
    cliente,
    onBack,
    onOpenDeclaracion,
    onOpenSubir,
    refreshSignal,
    onOpenEliminar,
    onUpdateSuccess,
    onJumpToBiblioteca,
    onOpenCrearPeriodo,
    onOpenEditarObligacion
}) => {

    const usuarioAsociado = cliente.usuarios && cliente.usuarios.length > 0 ? cliente.usuarios[0] : null;

    const [formData, setFormData] = useState({
        razon_social_nombres: cliente.razon_social_nombres || '',
        identificacion: cliente.identificacion || '',
        score_tributario: cliente.score_tributario ,
        telefono_contacto: cliente.telefono_contacto || '',
        sector: cliente.sector || '',
        tipo_contribuyente: cliente.tipo_contribuyente || '',
        regimen_tributario: cliente.regimen_tributario || '',
        agente_retencion: cliente.agente_retencion || false,
        actividad_economica: cliente.actividad_economica || '',
        correos_adicionales: cliente.correos ? cliente.correos.map((c: any) => c.correo).join(', ') : '',
        correo: usuarioAsociado ? usuarioAsociado.correo : '',
        correo_personal: usuarioAsociado?.correo_personal || '',
        cargo: usuarioAsociado?.cargo || '',
        activo: usuarioAsociado?.activo !== undefined ? usuarioAsociado.activo : true,
        password: ''
    });

    // NUEVOS ESTADOS PARA ARREGLOS
    const [tiposServicioSeleccionados, setTiposServicioSeleccionados] = useState<string[]>([]);
    const [representantes, setRepresentantes] = useState<any[]>([{ nombre: '', correo: '', cargo: '', telefono: '' }]);

    const [carpetasRaiz, setCarpetasRaiz] = useState<any[]>([]);
    const [obligaciones, setObligaciones] = useState<ObligacionTributaria[]>([]);
    const [isLoadingObligaciones, setIsLoadingObligaciones] = useState(true);
    const [usuariosGestores, setUsuariosGestores] = useState<any[]>([]);
    const [gestoresSeleccionados, setGestoresSeleccionados] = useState<number[]>(
        cliente.gestores?.map((g: any) => g.id) || []
    );
    const [isSaving, setIsSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [guardado, setGuardado] = useState(false);
    const [currentUser, setCurrentUser] = useState<any>(null);

    // INICIALIZAR ARREGLOS CUANDO CAMBIE EL CLIENTE
    useEffect(() => {
        if (cliente) {
            // Inicializar servicios
            if (Array.isArray(cliente.tipo_servicio)) {
                setTiposServicioSeleccionados(cliente.tipo_servicio);
            } else {
                setTiposServicioSeleccionados([]);
            }

            // Inicializar representantes
            if (cliente.representantes && cliente.representantes.length > 0) {
                setRepresentantes(cliente.representantes);
            } else {
                setRepresentantes([{ nombre: '', correo: '', cargo: '', telefono: '' }]);
            }
        }
    }, [cliente, refreshSignal]);

    useEffect(() => {
        const fetchCurrentUser = async () => {
            try {
                const { data } = await api.get('/user');
                setCurrentUser(data);
            } catch (error) {
                console.error("Error al obtener el usuario actual:", error);
            }
        };
        fetchCurrentUser();
    }, []);

    const isSuperAdmin = currentUser?.rol_id === 3;
    const isGestorAsignado = gestoresSeleccionados.includes(currentUser?.id);
    const canEdit = isSuperAdmin || isGestorAsignado;

    useEffect(() => {
        const loadPerfilData = async () => {
            try {
                setIsLoadingObligaciones(true);

                const [resArbol, resObligaciones, resUsuarios] = await Promise.all([
                    api.get(`/biblioteca/arbol/${cliente.id}`),
                    api.get(`/cliente/${cliente.id}/obligaciones`),
                    api.get('/usuario')
                ]);

                setCarpetasRaiz(resArbol.data.biblioteca || []);
                setObligaciones(resObligaciones.data.obligaciones || []);

                const filtrados = resUsuarios.data.usuarios.filter(
                    (u: any) => u.rol_id === 1 || u.rol_id === 3
                );
                setUsuariosGestores(filtrados);

            } catch (error) {
                console.error("Error al cargar los datos del perfil del cliente:", error);
            } finally {
                setIsLoadingObligaciones(false);
            }
        };

        loadPerfilData();
    }, [cliente.id, refreshSignal]);


    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;

        let targetValue: any = value;
        if (type === 'checkbox') {
            targetValue = (e.target as HTMLInputElement).checked;
        } else if (name === 'score_tributario') {
            targetValue = Number(value);
        } else if (name === 'activo') {
            targetValue = value === 'true';
        }

        setFormData(prev => ({
            ...prev,
            [name]: targetValue
        }));
        setGuardado(false);
    };

    // Para las listas desplegables (devuelven el valor, no un evento)
    const setCampo = (name: string, value: string | boolean) => {
        setFormData(prev => ({ ...prev, [name]: value }));
        setGuardado(false);
    };

    // HANDLERS PARA ARREGLOS
    const handleServicioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setTiposServicioSeleccionados(prev =>
            e.target.checked ? [...prev, value] : prev.filter(s => s !== value)
        );
    };

    const handleRepresentanteChange = (index: number, field: string, value: string) => {
        const nuevos = [...representantes];
        nuevos[index] = { ...nuevos[index], [field]: value };
        setRepresentantes(nuevos);
    };

    const agregarRepresentante = () => {
        setRepresentantes([...representantes, { nombre: '', correo: '', cargo: '', telefono: '' }]);
    };

    const eliminarRepresentante = (index: number) => {
        const nuevos = representantes.filter((_, i) => i !== index);
        setRepresentantes(nuevos);
    };


    const handleGuardarPerfil = async () => {
        setErrorMsg('');
        setGuardado(false);
        const identificacionClean = formData.identificacion.trim();

        // Validación estricta únicamente matemática del RUC
        const validacion = validarEstructuraRUC(identificacionClean);
        if (!validacion.valido) {
            setErrorMsg("RUC Inválido: " + validacion.mensaje);
            return;
        }

        // Validar contactos
        const representantesInvalidos = representantes.some(rep => rep.nombre.trim() === '');
        if (representantesInvalidos) {
            setErrorMsg("Todos los contactos añadidos deben tener al menos un nombre.");
            return;
        }

        setIsSaving(true);
        try {
            const correosArray = formData.correos_adicionales
                .split(',')
                .map((str: string) => str.trim())
                .filter((str: string) => str.length > 0)
                .map((correo: string) => ({ correo }));

            const payload = {
                ...formData,
                correos: correosArray,
                gestores: gestoresSeleccionados,
                tipo_servicio: tiposServicioSeleccionados,
                representantes: representantes
            };

            if (!payload.password) {
                delete (payload as any).password;
            }

            const { data } = await api.put(`/cliente/${cliente.id}`, payload);
            setGuardado(true);
            onUpdateSuccess(data.cliente);
        } catch (error: any) {
            console.error("Error al actualizar el perfil:", error);
            const msg = error?.response?.data?.message || "Hubo un error al intentar actualizar el perfil.";
            setErrorMsg(msg);
        } finally {
            setIsSaving(false);
        }
    };


    const nombresGestores = usuariosGestores
        .filter((u) => gestoresSeleccionados.includes(u.id))
        .map((u) => `${u.nombre} ${u.apellido}`);
    const score = Number(formData.score_tributario ?? 0);
    const scoreSeguro = Number.isFinite(score) ? Math.max(0, Math.min(100, score)) : 0;
    const colorScore = scoreSeguro >= 80 ? '#10b981' : scoreSeguro >= 60 ? '#d4681c' : '#e11d48';

    return (
        <ScrollReveal>
            <div className="max-w-350 mx-auto space-y-5 reveal-element active">
                {/* Ruta */}
                <div className="flex flex-wrap items-center gap-3">
                    <button
                        type="button"
                        onClick={onBack}
                        aria-label="Volver al directorio"
                        className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:text-slate-900"
                    >
                        <ArrowLeft size={18} />
                    </button>
                    <nav aria-label="Ruta" className="flex min-w-0 items-center text-sm text-slate-500">
                        <button type="button" onClick={onBack} className="cursor-pointer whitespace-nowrap transition hover:text-brand-700">
                            Directorio de clientes
                        </button>
                        <ChevronRight size={15} className="mx-1.5 shrink-0 text-slate-300" />
                        <span className="truncate font-semibold text-slate-900">{formData.razon_social_nombres || 'Cliente'}</span>
                    </nav>
                    <span className={`ml-auto inline-flex items-center gap-1.5 text-xs font-medium ${canEdit ? 'text-slate-500' : 'text-amber-700'}`}>
                        {canEdit ? <Pencil size={13} /> : <Eye size={13} />}
                        {canEdit ? 'Puede editar este perfil' : 'Solo lectura: no es gestor de este cliente'}
                    </span>
                </div>

                {/* Perfil editable: cabecera, datos y la barra de guardar (fija mientras se recorre el perfil) */}
                <div className="space-y-5">
                    <section className="rounded-xl border border-slate-200 bg-white">
                        <div className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center">
                            <div className="min-w-0 flex-1">
                                <label htmlFor="pc-razon" className="text-xs font-medium text-slate-500">Razón social</label>
                                <input
                                    id="pc-razon"
                                    type="text"
                                    name="razon_social_nombres"
                                    value={formData.razon_social_nombres}
                                    onChange={handleInputChange}
                                    disabled={!canEdit}
                                    className="-mx-2 mt-0.5 w-[calc(100%+1rem)] rounded-lg border border-transparent bg-transparent px-2 py-1 text-2xl font-bold tracking-tight text-slate-900 outline-none transition hover:border-slate-200 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 disabled:hover:border-transparent sm:text-[1.85rem]"
                                />
                                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-slate-500">
                                    <span className="inline-flex items-center gap-1.5"><Hash size={14} className="text-slate-400" /><span className="tabular-nums text-slate-700">{formData.identificacion || 'Sin RUC'}</span></span>
                                    {formData.tipo_contribuyente && <span className="inline-flex items-center gap-1.5"><Building2 size={14} className="text-slate-400" />{formData.tipo_contribuyente}</span>}
                                    {formData.sector && <span className="inline-flex items-center gap-1.5"><Briefcase size={14} className="text-slate-400" />Sector {formData.sector}</span>}
                                    <span className="inline-flex items-center gap-1.5"><UserRound size={14} className="text-slate-400" />{nombresGestores.length ? nombresGestores.join(', ') : <span className="text-amber-700">Sin gestor</span>}</span>
                                </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-5 rounded-xl bg-slate-50 px-5 py-4">
                                <div className="flex items-center gap-3">
                                    <svg viewBox="0 0 44 44" className="h-14 w-14 -rotate-90" aria-hidden>
                                        <circle cx="22" cy="22" r="18" fill="none" stroke="#e2e8f0" strokeWidth="4" />
                                        <circle cx="22" cy="22" r="18" fill="none" stroke={colorScore} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(scoreSeguro / 100) * 113.1} 113.1`} />
                                    </svg>
                                    <div>
                                        <p className="text-2xl font-bold leading-none tabular-nums text-slate-900">{scoreSeguro}</p>
                                        <p className="mt-1 text-xs text-slate-500">Score tributario</p>
                                    </div>
                                </div>
                                <div className="h-10 w-px bg-slate-200" aria-hidden />
                                <div>
                                    <p className={`text-sm font-semibold ${!usuarioAsociado ? 'text-slate-400' : formData.activo ? 'text-emerald-700' : 'text-slate-500'}`}>
                                        {!usuarioAsociado ? 'Sin usuario' : formData.activo ? 'Acceso activo' : 'Acceso inactivo'}
                                    </p>
                                    <p className="mt-1 text-xs text-slate-500">Portal Cliente</p>
                                </div>
                            </div>
                        </div>
                        {errorMsg && (
                            <div role="alert" className="mx-5 mb-5 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:mx-6">
                                <TriangleAlert size={17} className="mt-px shrink-0" />
                                <span>{errorMsg}</span>
                            </div>
                        )}
                    </section>

                    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
                        <div className="space-y-5">
                            <Seccion titulo="Datos tributarios" descripcion="Identificación y régimen con el que declara.">
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <Campo etiqueta="RUC o cédula" htmlFor="pc-ruc">
                                        <input id="pc-ruc" type="text" inputMode="numeric" maxLength={13} name="identificacion" value={formData.identificacion} onChange={handleInputChange} disabled={!canEdit} className={`${CAMPO} tabular-nums`} />
                                    </Campo>
                                    <Campo etiqueta="Score tributario" htmlFor="pc-score" ayuda="De 0 a 100">
                                        <input id="pc-score" type="text" inputMode="numeric" maxLength={3} name="score_tributario" value={formData.score_tributario} onChange={handleInputChange} disabled={!canEdit} className={`${CAMPO} tabular-nums`} />
                                    </Campo>
                                    <Campo etiqueta="Tipo de contribuyente" id="pc-tipo-etiqueta">
                                        <ListaDesplegable
                                            labelledBy="pc-tipo-etiqueta"
                                            opciones={[{ valor: 'Persona Natural', texto: 'Persona Natural' }, { valor: 'Sociedad', texto: 'Sociedad' }]}
                                            value={formData.tipo_contribuyente}
                                            onChange={(v) => setCampo('tipo_contribuyente', v)}
                                            disabled={!canEdit}
                                            className={CAMPO}
                                        />
                                    </Campo>
                                    <Campo etiqueta="Régimen tributario" id="pc-regimen-etiqueta">
                                        <ListaDesplegable
                                            labelledBy="pc-regimen-etiqueta"
                                            opciones={['General', 'RIMPE', 'Grande Contribuyente', 'Contribuyente Especial', 'Exportador habitual'].map((r) => ({ valor: r, texto: r }))}
                                            value={formData.regimen_tributario}
                                            onChange={(v) => setCampo('regimen_tributario', v)}
                                            disabled={!canEdit}
                                            className={CAMPO}
                                        />
                                    </Campo>
                                    <div className="sm:col-span-2">
                                        <Campo etiqueta="Actividad económica principal" htmlFor="pc-actividad">
                                            <input id="pc-actividad" type="text" name="actividad_economica" value={formData.actividad_economica} onChange={handleInputChange} placeholder="Actividades comerciales de la empresa" disabled={!canEdit} className={CAMPO} />
                                        </Campo>
                                    </div>
                                    <label className={`flex items-center justify-between gap-4 rounded-lg border border-slate-200 px-4 py-3 sm:col-span-2 ${canEdit ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'}`}>
                                        <span>
                                            <span className="block text-sm font-medium text-slate-800">Agente de retención</span>
                                            <span className="block text-xs text-slate-500">Designado por el SRI</span>
                                        </span>
                                        <Interruptor name="agente_retencion" checked={!!formData.agente_retencion} onChange={handleInputChange} disabled={!canEdit} />
                                    </label>
                                </div>
                            </Seccion>

                            <Seccion titulo="Servicios y sector" descripcion="Lo que tiene contratado con MHORIZON.">
                                <fieldset>
                                    <legend className="mb-2 text-xs font-medium text-slate-600">Tipos de servicio contratados</legend>
                                    <div className="flex flex-wrap gap-2">
                                        {SERVICIOS.map((servicio) => (
                                            <Ficha key={servicio} texto={servicio} value={servicio} checked={tiposServicioSeleccionados.includes(servicio)} onChange={handleServicioChange} disabled={!canEdit} />
                                        ))}
                                    </div>
                                </fieldset>
                                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                    <Campo etiqueta="Sector" id="pc-sector-etiqueta">
                                        <ListaDesplegable
                                            labelledBy="pc-sector-etiqueta"
                                            opciones={['Servicios', 'Comercial', 'Industrial', 'Turismo', 'Financiero', 'Otros'].map((r) => ({ valor: r, texto: r }))}
                                            value={formData.sector}
                                            onChange={(v) => setCampo('sector', v)}
                                            disabled={!canEdit}
                                            className={CAMPO}
                                        />
                                    </Campo>
                                    <Campo etiqueta="Teléfono de la empresa" htmlFor="pc-telefono">
                                        <input id="pc-telefono" type="tel" name="telefono_contacto" value={formData.telefono_contacto} onChange={handleInputChange} placeholder="022 999 999" disabled={!canEdit} className={`${CAMPO} tabular-nums`} />
                                    </Campo>
                                </div>
                            </Seccion>

                            <Seccion
                                titulo="Contactos"
                                descripcion="Personas con las que coordinamos el servicio."
                                accion={canEdit && (
                                    <button type="button" onClick={agregarRepresentante} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-brand-600 hover:text-brand-700">
                                        <Plus size={14} /> Añadir contacto
                                    </button>
                                )}
                            >
                                <div className="space-y-3">
                                    {representantes.map((rep, index) => (
                                        <div key={index} className="rounded-lg border border-slate-200 p-4">
                                            <div className="mb-3 flex items-center justify-between gap-2">
                                                <p className="text-xs font-semibold text-slate-500">{index === 0 ? 'Contacto principal' : `Contacto ${index + 1}`}</p>
                                                {canEdit && index > 0 && (
                                                    <button type="button" onClick={() => eliminarRepresentante(index)} className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-slate-400 transition hover:bg-rose-50 hover:text-rose-600">
                                                        <Trash2 size={13} /> Quitar
                                                    </button>
                                                )}
                                            </div>
                                            <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
                                                <Campo etiqueta="Nombre completo" htmlFor={`pc-rep-${index}-nombre`}>
                                                    <input id={`pc-rep-${index}-nombre`} type="text" value={rep.nombre} onChange={(e) => handleRepresentanteChange(index, 'nombre', e.target.value)} disabled={!canEdit} className={CAMPO} />
                                                </Campo>
                                                <Campo etiqueta="Cargo" htmlFor={`pc-rep-${index}-cargo`}>
                                                    <input id={`pc-rep-${index}-cargo`} type="text" value={rep.cargo || ''} onChange={(e) => handleRepresentanteChange(index, 'cargo', e.target.value)} placeholder="Gerente general" disabled={!canEdit} className={CAMPO} />
                                                </Campo>
                                                <Campo etiqueta="Correo" htmlFor={`pc-rep-${index}-correo`}>
                                                    <input id={`pc-rep-${index}-correo`} type="email" value={rep.correo || ''} onChange={(e) => handleRepresentanteChange(index, 'correo', e.target.value)} placeholder="contacto@empresa.com" disabled={!canEdit} className={CAMPO} />
                                                </Campo>
                                                <Campo etiqueta="Celular" htmlFor={`pc-rep-${index}-telefono`}>
                                                    <input id={`pc-rep-${index}-telefono`} type="tel" value={rep.telefono || ''} onChange={(e) => handleRepresentanteChange(index, 'telefono', e.target.value)} placeholder="099 876 5432" disabled={!canEdit} className={`${CAMPO} tabular-nums`} />
                                                </Campo>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </Seccion>
                        </div>

                        <div className="space-y-5">
                            <Seccion titulo="Acceso al Portal Cliente" descripcion="Con este usuario el cliente ve sus documentos y consultas.">
                                <div className="space-y-4">
                                    <Campo etiqueta="Correo del usuario" htmlFor="pc-correo">
                                        <input id="pc-correo" type="email" name="correo" value={formData.correo} onChange={handleInputChange} placeholder="correo@empresa.com" disabled={!canEdit} className={CAMPO} />
                                    </Campo>
                                    <Campo etiqueta="Contraseña" htmlFor="pc-clave" ayuda="Déjela en blanco para no cambiarla.">
                                        <input id="pc-clave" type="password" name="password" value={formData.password} onChange={handleInputChange} autoComplete="new-password" disabled={!canEdit} className={CAMPO} />
                                    </Campo>
                                    <Campo etiqueta="Estado del acceso" id="pc-activo-etiqueta">
                                        <ListaDesplegable
                                            labelledBy="pc-activo-etiqueta"
                                            opciones={[{ valor: 'true', texto: 'Usuario activo' }, { valor: 'false', texto: 'Usuario inactivo' }]}
                                            value={formData.activo ? 'true' : 'false'}
                                            onChange={(v) => setCampo('activo', v === 'true')}
                                            disabled={!canEdit}
                                            className={CAMPO}
                                        />
                                    </Campo>
                                </div>
                            </Seccion>

                            <Seccion titulo="Gestionado por" descripcion="Quienes pueden editar este cliente.">
                                {usuariosGestores.length > 0 ? (
                                    <div className="flex flex-wrap gap-2">
                                        {usuariosGestores.map((u) => (
                                            <Ficha
                                                key={u.id}
                                                texto={`${u.nombre} ${u.apellido}`}
                                                checked={gestoresSeleccionados.includes(u.id)}
                                                onChange={(e) => {
                                                    if (e.target.checked) setGestoresSeleccionados([...gestoresSeleccionados, u.id]);
                                                    else setGestoresSeleccionados(gestoresSeleccionados.filter((id) => id !== u.id));
                                                }}
                                                disabled={!canEdit}
                                            />
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-sm text-slate-400">No hay gestores disponibles.</p>
                                )}
                            </Seccion>
                        </div>
                    </div>

                    {canEdit && (
                        <div className="sticky bottom-3 z-20 flex flex-col-reverse gap-3 rounded-xl border border-slate-200 bg-white/95 px-4 py-3 shadow-[0_10px_30px_-12px_rgba(15,23,42,0.35)] backdrop-blur sm:flex-row sm:items-center sm:justify-between">
                            <button
                                type="button"
                                onClick={() => onOpenEliminar(`/cliente/${cliente.id}`, `Cliente ${cliente.razon_social_nombres} y su usuario`)}
                                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-rose-600 transition hover:bg-rose-50"
                            >
                                <Trash2 size={16} /> Eliminar cliente
                            </button>
                            <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
                                {guardado && (
                                    <span role="status" className="inline-flex items-center justify-center gap-1.5 text-sm font-medium text-emerald-700">
                                        <CircleCheck size={16} /> Cambios guardados
                                    </span>
                                )}
                                <button
                                    type="button"
                                    onClick={handleGuardarPerfil}
                                    disabled={isSaving}
                                    className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-wait disabled:opacity-60"
                                >
                                    {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                                    {isSaving ? 'Guardando…' : 'Guardar cambios'}
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Obligaciones tributarias */}
                <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                        <div>
                            <h2 className="text-base font-semibold text-slate-900">Obligaciones tributarias</h2>
                            <p className="mt-0.5 text-sm text-slate-500">Se presentan subiendo los anexos de cada obligación.</p>
                        </div>
                        {canEdit && (
                            <button onClick={onOpenDeclaracion} className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-brand-600 hover:text-brand-700">
                                <Plus size={15} /> Añadir obligación
                            </button>
                        )}
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-175 border-collapse text-left">
                            <thead>
                                <tr className="border-y border-slate-100 text-xs font-medium text-slate-400">
                                    <th className="whitespace-nowrap px-6 py-3 font-medium">Obligación</th>
                                    <th className="whitespace-nowrap px-6 py-3 font-medium">Fecha límite</th>
                                    <th className="whitespace-nowrap px-6 py-3 font-medium">Estado</th>
                                    {canEdit && <th className="px-6 py-3"><span className="sr-only">Acciones</span></th>}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm">
                                {isLoadingObligaciones ? (
                                    <tr>
                                        <td colSpan={canEdit ? 4 : 3} className="py-10 text-center text-xs font-medium text-slate-400">
                                            <Loader2 size={18} className="mx-auto mb-2 animate-spin" /> Cargando obligaciones…
                                        </td>
                                    </tr>
                                ) : obligaciones.length === 0 ? (
                                    <tr>
                                        <td colSpan={canEdit ? 4 : 3} className="py-12 text-center">
                                            <p className="text-sm font-medium text-slate-700">Sin obligaciones registradas</p>
                                            <p className="mt-1 text-xs text-slate-500">{canEdit ? 'Añada la primera con "Añadir obligación".' : 'El gestor del cliente las registra aquí.'}</p>
                                        </td>
                                    </tr>
                                ) : (
                                    obligaciones.map((ob) => {
                                        const presentado = ob.estado === 'Presentado';
                                        return (
                                            <tr key={ob.id} className="transition-colors hover:bg-slate-50/70">
                                                <td className="px-6 py-3.5 font-medium text-slate-900">{ob.tipo_impuesto}</td>
                                                <td className="px-6 py-3.5 text-slate-600">
                                                    {new Date(ob.fecha_vencimiento_exacta + 'T00:00:00').toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' })}
                                                </td>
                                                <td className="px-6 py-3.5">
                                                    <span className={`text-[13px] font-semibold ${presentado ? 'text-emerald-700' : 'text-amber-700'}`}>{presentado ? 'Presentado' : 'Pendiente'}</span>
                                                </td>
                                                {canEdit && (
                                                    <td className="px-6 py-3.5">
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            {ob.estado === 'Pendiente' && (
                                                                <BotonIcono titulo="Subir anexos y presentar" onClick={() => onOpenSubir(ob.id, ob.tipo_impuesto)} tono="ok">
                                                                    <Upload size={15} />
                                                                </BotonIcono>
                                                            )}
                                                            <BotonIcono titulo="Cambiar encargado" onClick={() => onOpenEditarObligacion(ob)}>
                                                                <Pencil size={15} />
                                                            </BotonIcono>
                                                            <BotonIcono titulo="Eliminar obligación" onClick={() => onOpenEliminar(`/obligacion/${ob.id}`, `Obligacion ${ob.tipo_impuesto}`)} tono="peligro">
                                                                <Trash2 size={15} />
                                                            </BotonIcono>
                                                        </div>
                                                    </td>
                                                )}
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>

                {/* Biblioteca */}
                <section id="perfil-biblioteca" className="scroll-mt-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h2 className="text-base font-semibold text-slate-900">Biblioteca</h2>
                            <p className="mt-0.5 text-sm text-slate-500">Abra una carpeta para ir al gestor de documentos del cliente.</p>
                        </div>
                        {canEdit && (
                            <button onClick={onOpenCrearPeriodo} className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-brand-600 hover:text-brand-700">
                                <Plus size={15} /> Añadir carpeta principal
                            </button>
                        )}
                    </div>
                    {carpetasRaiz.length > 0 ? (
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                            {carpetasRaiz.map((carpeta) => (
                                <button
                                    type="button"
                                    key={carpeta.id}
                                    onClick={() => onJumpToBiblioteca(cliente.id, carpeta.id)}
                                    className="group flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-4 py-3.5 text-left transition hover:border-brand-600 hover:bg-brand-50/40"
                                >
                                    <Folder size={22} className="shrink-0 text-brand-600" fill="currentColor" fillOpacity={0.15} />
                                    <span className="min-w-0 flex-1 truncate font-semibold text-slate-800">{carpeta.nombre}</span>
                                    <ChevronRight size={15} className="shrink-0 text-slate-300 transition group-hover:text-brand-600" />
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center">
                            <p className="text-sm font-medium text-slate-700">Este cliente todavía no tiene carpetas</p>
                            <p className="mt-1 text-xs text-slate-500">Cree la carpeta del año para empezar a subir documentos.</p>
                        </div>
                    )}
                </section>

                {/* Score tributario */}
                <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="mb-5 flex items-start justify-between gap-4">
                        <div>
                            <h2 className="text-base font-semibold text-slate-900">Score tributario</h2>
                            <p className="mt-0.5 text-sm text-slate-500">Calificación de las preguntas que respondió el cliente.</p>
                        </div>
                        <div className="text-right">
                            <span className="block text-3xl font-bold leading-none tabular-nums text-slate-900">{cliente.score_tributario ?? 0}</span>
                            <span className="text-xs text-slate-500">de 100</span>
                        </div>
                    </div>

                    {cliente.detalle_score && cliente.detalle_score.length > 0 ? (
                        <div className="space-y-4">
                            <div className="overflow-hidden rounded-lg border border-slate-100">
                                <table className="w-full border-collapse text-left">
                                    <thead>
                                        <tr className="border-b border-slate-100 text-xs font-medium text-slate-400">
                                            <th className="whitespace-nowrap px-5 py-3 font-medium">Pregunta evaluada</th>
                                            <th className="whitespace-nowrap px-5 py-3 text-center font-medium">Escala (1-5)</th>
                                            <th className="whitespace-nowrap px-5 py-3 text-right font-medium">Puntos</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-sm">
                                        {cliente.detalle_score.map((detalle: any, index: number) => (
                                            <tr key={index}>
                                                <td className="px-5 py-3 text-slate-700">{detalle.enunciado}</td>
                                                <td className="px-5 py-3 text-center font-semibold tabular-nums text-slate-800">{detalle.valor_seleccionado} / 5</td>
                                                <td className="px-5 py-3 text-right font-semibold tabular-nums text-slate-900">
                                                    {detalle.puntos_obtenidos.toFixed(2)}
                                                    <span className="ml-1 text-xs font-normal text-slate-400">de {detalle.peso_maximo}</span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            {cliente.comentario_score && (
                                <div className="rounded-lg bg-slate-50 px-4 py-3">
                                    <span className="mb-1 block text-xs font-medium text-slate-500">Comentario de la evaluación</span>
                                    <p className="text-sm text-slate-700">{cliente.comentario_score}</p>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center">
                            <p className="text-sm font-medium text-slate-700">Sin evaluación registrada</p>
                            <p className="mt-1 text-xs text-slate-500">Aparece aquí cuando el cliente responde las preguntas del score.</p>
                        </div>
                    )}
                </section>
            </div>
        </ScrollReveal>
    );
};

// ------------------------------------------------------------------ Piezas del perfil

const CAMPO =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-600';

const SERVICIOS = ['Impuestos', 'Outsourcing contable', 'Auditoria', 'Trabajos especiales', 'Outsourcing de Nomina'];

const Seccion = ({ titulo, descripcion, accion, children }: { titulo: string; descripcion?: string; accion?: React.ReactNode; children: React.ReactNode }) => (
    <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
            <div>
                <h2 className="text-base font-semibold text-slate-900">{titulo}</h2>
                {descripcion && <p className="mt-0.5 text-[13px] text-slate-500">{descripcion}</p>}
            </div>
            {accion}
        </div>
        {children}
    </section>
);

const BotonIcono = ({ titulo, tono, onClick, children }: { titulo: string; tono?: 'ok' | 'peligro'; onClick: () => void; children: React.ReactNode }) => (
    <button
        type="button"
        onClick={onClick}
        title={titulo}
        aria-label={titulo}
        className={`grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-slate-200 text-slate-500 transition ${
            tono === 'ok' ? 'hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-700' : tono === 'peligro' ? 'hover:border-rose-400 hover:bg-rose-50 hover:text-rose-600' : 'hover:border-brand-600 hover:text-brand-700'
        }`}
    >
        {children}
    </button>
);

export default PerfilCliente;