// Membresía tributaria: llamadas al servidor y reglas compartidas entre el modal de registro y el chat.
// Los límites coinciden con MembresiaRegistroController.php y Membresia.php.
import api from '../../api/axios';
import { validarEstructuraRUC } from '../../validarRuc';
import type { Precio } from './plazo';

export const LIMITE_CONSULTAS = 10;
export const DIAS_PRUEBA = 30;
export const DIAS_PLAZO_PAGO = 10;

export type EstadoMembresia = 'prueba' | 'activa' | 'por_renovar' | 'vencida' | 'desactivada' | 'no_registrado';

export interface EstadoRuc {
    estado: EstadoMembresia;
    puede_consultar: boolean;
    restantes: number;
    limite: number;
    vence: string | null;
    // Con varios meses pagados, cuándo vuelve a tener sus consultas del mes
    se_renuevan?: string | null;
    acceso_hasta: string | null;
    es_prueba?: boolean;
    empresa?: string;
    nombre?: string;
    correo_registrado?: string;
    solicitud?: Solicitud | null;
    datos_completos?: boolean;
}

// Perfil tributario de la empresa: llega solo con la sesión iniciada (para mostrar lo guardado al actualizarlo)
export interface PerfilEmpresa {
    actividad_economica: string | null;
    ingresos: string | null;
    tipo_contribuyente: string | null;
    regimen_tributario: string | null;
    condiciones: string[];
    info_adicional: string | null;
}

export interface DatosPerfil {
    actividad_economica: string;
    tipo_contribuyente: string;
    tipo_contribuyente_otro: string;
    regimen_tributario: string;
    regimen_otro: string;
    condiciones: string[];
    info_adicional: string;
}

// El pago es manual por ahora: el cliente solicita, un asesor le envía la factura y, con el pago confirmado,
// el equipo activa el período (o agrega las consultas) desde la intranet.
export type TipoSolicitud = 'activacion' | 'renovacion' | 'consultas';
export interface Solicitud { tipo: TipoSolicitud; fecha: string | null; meses?: number | null }

// Compra directa: queda pendiente hasta que el equipo la acepta en la intranet
export interface SolicitudCompra { correo: string; precio: Precio }

export interface RegistroOk extends EstadoRuc {
    success: true;
    // creada: usuario nuevo con la contraseña que eligió; existente / cliente: ya tenía usuario y entra con su contraseña de siempre
    cuenta: 'creada' | 'existente' | 'cliente';
    ruc: string;
    correo: string;
    // Cuenta nueva: queda con la sesión iniciada (solo cuando cuenta = creada)
    sesion?: { token: string; usuario: unknown } | null;
}

export interface DatosRegistro {
    ruc: string;
    empresa: string;
    ciudad: string;
    nombre: string;
    perfil: string;
    correo: string;
    telefono: string;
    password: string;
    acepta: boolean;
}

export const PERFILES = [
    { valor: 'Gerente', texto: 'Propietario / Gerente' },
    { valor: 'Contador', texto: 'Contador interno' },
    { valor: 'Contador Ext', texto: 'Contador independiente' },
    { valor: 'Administrativo', texto: 'Responsable administrativo' },
    { valor: 'Otro', texto: 'Otro' },
];

// Se envía oculta en el formulario "Hablemos" para que el correo indique de qué oferta viene la solicitud
export const PLAN_MEMBRESIA = 'Membresía MHORIZON · Precio de lanzamiento USD 110 + IVA';

export const enlaceAsesor = (mensaje: string) => `https://wa.me/593983643310?text=${encodeURIComponent(mensaje)}`;

// Opciones del formulario "Hablemos" (mismos valores que ya recibe /membresia/solicitar)
export const CIUDADES_SOLICITUD = [
    { valor: 'Guayaquil', texto: 'Guayaquil' }, { valor: 'Quito', texto: 'Quito' }, { valor: 'Cuenca', texto: 'Cuenca' },
    { valor: 'Manta', texto: 'Manta / Portoviejo' }, { valor: 'Machala', texto: 'Machala' }, { valor: 'Ambato', texto: 'Ambato' },
    { valor: 'Loja', texto: 'Loja' }, { valor: 'Santo Domingo', texto: 'Santo Domingo' }, { valor: 'Otra', texto: 'Otra ciudad' },
];
export const PERFILES_SOLICITUD = [
    { valor: 'Gerente', texto: 'Propietario / Gerente' }, { valor: 'Contador', texto: 'Contador interno' },
    { valor: 'Contador Ext', texto: 'Contador independiente' }, { valor: 'Administrativo', texto: 'Responsable administrativo' },
    { valor: 'Otro', texto: 'Otro' },
];

export const CIUDADES = ['Guayaquil', 'Quito', 'Cuenca', 'Manta', 'Machala', 'Ambato', 'Loja', 'Santo Domingo', 'Otra ciudad'];

export const soloDigitos = (v: string) => v.replace(/\D/g, '');

// El mismo validador del Directorio de clientes de la intranet, con mensajes para el cliente
export const errorRuc = (valor: string): string | null => {
    const r = soloDigitos(valor);
    if (!r) return 'Escriba su RUC para continuar.';
    if (r.length < 13) return `El RUC tiene 13 dígitos; faltan ${13 - r.length}.`;
    if (r.length > 13) return 'El RUC tiene 13 dígitos.';
    if (!r.endsWith('001')) return 'Todo RUC termina en 001. Revise los últimos números.';
    return validarEstructuraRUC(r).valido ? null : 'Este RUC no es válido. Revise que esté escrito igual que en su certificado del SRI.';
};

export const errorCorreo = (v: string): string | null =>
    !v.trim() ? 'Escriba su correo.' : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? null : 'Revise el correo: debe tener la forma nombre@empresa.com.';

export const errorTelefono = (v: string): string | null => {
    if (!v.trim()) return 'Escriba su celular o WhatsApp.';
    if (!/^[0-9+\s()-]+$/.test(v)) return 'Use solo números (puede incluir +, espacios o guiones).';
    return soloDigitos(v).length < 7 || v.length > 20 ? 'Escriba un número válido, como 099 123 4567.' : null;
};

export const errorNombre = (v: string): string | null => {
    const t = v.trim();
    if (!t) return 'Escriba su nombre y apellido.';
    if (t.split(/\s+/).length < 2) return 'Escriba al menos un nombre y un apellido.';
    return /\d/.test(t) ? 'El nombre no debe llevar números.' : null;
};

// Igual que el servidor: 8 a 72 caracteres, con letras y números
export const errorPassword = (v: string): string | null => {
    if (!v) return 'Cree una contraseña para entrar al Portal Cliente.';
    if (v.length < 8) return `La contraseña debe tener al menos 8 caracteres; faltan ${8 - v.length}.`;
    if (v.length > 72) return 'La contraseña es demasiado larga.';
    if (!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(v) || !/\d/.test(v)) return 'La contraseña debe tener letras y números.';
    return null;
};

export const errorEmpresa = (v: string): string | null =>
    v.trim().length < 2 ? 'Escriba el nombre de la empresa.' : v.length > 255 ? 'El nombre es demasiado largo.' : null;

// 0992345678001 → 0992 345 678 001 (solo para mostrar mientras escribe)
export const formatearRuc = (v: string) => soloDigitos(v).slice(0, 13).replace(/^(\d{4})(\d{0,3})(\d{0,3})(\d{0,3})$/, (_, a, b, c, d) => [a, b, c, d].filter(Boolean).join(' '));

export const fechaLarga = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleDateString('es-EC', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

export const fechaCorta = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleDateString('es-EC', { day: 'numeric', month: 'short' }).replace('.', '') : '';

export const diasHasta = (iso?: string | null) => (iso ? Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000)) : 0);

// ---------------------------------------------------------------- Servidor

export const registrarMembresia = async (d: DatosRegistro): Promise<RegistroOk> => {
    const { data } = await api.post('/membresia/registro', { ...d, ruc: soloDigitos(d.ruc), correo: d.correo.trim().toLowerCase() });
    return data as RegistroOk;
};

export const contratarMembresia = async (d: DatosRegistro, meses: number): Promise<SolicitudCompra> => {
    const { data } = await api.post('/membresia/contratar', { ...d, ruc: soloDigitos(d.ruc), correo: d.correo.trim().toLowerCase(), meses });
    return data as SolicitudCompra;
};

// Con sesión (Portal Cliente, donde elige los meses) o, desde el chat, con el RUC
export const solicitarMembresia = async (tipo: TipoSolicitud, ruc?: string, meses?: number): Promise<{ solicitud: Solicitud; correo: string }> => {
    const { data } = ruc
        ? await api.post('/membresia/solicitud', { ruc: soloDigitos(ruc), tipo })
        : await api.post('/mi-membresia/solicitud', { tipo, meses });
    return data;
};

export const verificarRuc = async (ruc: string): Promise<EstadoRuc> => {
    const { data } = await api.post('/membresia/ruc', { ruc: soloDigitos(ruc) });
    return data as EstadoRuc;
};

export const guardarDatosEmpresa = async (ruc: string, d: DatosPerfil): Promise<EstadoRuc> => {
    const { data } = await api.post('/membresia/datos', { ruc: soloDigitos(ruc), ...d });
    return data as EstadoRuc;
};
// ---------------------------------------------------------------- Recordar el RUC en este navegador (no se guardan más datos)

const CLAVE_RUC = 'mh_membresia_ruc';
export const EVENTO_REGISTRO = 'mh:membresia-registrada';

export const leerRuc = (): string | null => {
    try {
        const r = localStorage.getItem(CLAVE_RUC) ?? '';
        return /^\d{13}$/.test(r) ? r : null;
    } catch {
        return null;
    }
};

export const guardarRuc = (ruc: string) => {
    try {
        localStorage.setItem(CLAVE_RUC, soloDigitos(ruc));
    } catch {
        /* sin almacenamiento disponible: no pasa nada */
    }
};

export const olvidarRuc = () => {
    try {
        localStorage.removeItem(CLAVE_RUC);
    } catch {
        /* nada */
    }
};

// El modal avisa al chat (si está en la página) que ya se registró, para que siga con la primera consulta
export const avisarRegistro = (r: RegistroOk) => {
    guardarRuc(r.ruc);
    window.dispatchEvent(new CustomEvent(EVENTO_REGISTRO, { detail: r }));
};
