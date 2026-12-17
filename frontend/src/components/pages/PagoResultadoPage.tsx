import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async';
import api from "../../api/axios";
import {Header, Footer} from '../../components';

type Estado = 'verificando' | 'aprobado' | 'revisar' | 'cancelado' | 'rechazado' | 'error';

export const PagoResultadoPage = () => {
    const [params] = useSearchParams();
    const [estado, setEstado] = useState<Estado>('verificando');
    const [detalle, setDetalle] = useState<{ monto?: string; autorizacion?: string; referencia?: string; mensaje?: string }>({});
    const llamado = useRef(false);

    useEffect(() => {
        if (llamado.current) return; // evita confirmar dos veces
        llamado.current = true;

        const id = params.get('id');
        const clientTransactionId = params.get('clientTransactionId');
        if (!id || !clientTransactionId) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setEstado('error');
            setDetalle({ mensaje: 'No encontramos los datos del pago.' });
            return;
        }

        api.post('/membresia/pago/confirmar', { id: Number(id), clientTransactionId })
            .then(({ data }) => {
                setEstado(data.estado);
                setDetalle(data);
            })
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            .catch((e: any) => {
                setEstado('error');
                setDetalle({ mensaje: e?.response?.data?.mensaje });
            });
    }, [params]);

    const textos: Record<Estado, { titulo: string; texto: string; color: string }> = {
        verificando: { titulo: 'Verificando su pago...', texto: 'Esto toma unos segundos. No cierre esta página.', color: 'text-[#151E28]' },
        aprobado: { titulo: '¡Pago recibido!', texto: 'Gracias por confiar en MHORIZON. Le enviamos la confirmación a su correo y un asesor le contactará para activar su membresía y emitir su factura.', color: 'text-green-600' },
        revisar: { titulo: 'Pago recibido, en verificación', texto: 'Recibimos su pago y nuestro equipo lo está verificando. Un asesor le contactará en breve.', color: 'text-orange-500' },
        cancelado: { titulo: 'Pago cancelado', texto: 'No se realizó ningún cobro. Puede intentarlo de nuevo cuando desee.', color: 'text-gray-700' },
        rechazado: { titulo: 'Pago no aprobado', texto: 'Su pago no fue aprobado y no se realizó ningún cobro. Puede intentar con otra tarjeta o solicitar que un asesor le contacte.', color: 'text-red-600' },
        error: { titulo: 'No pudimos verificar su pago', texto: detalle.mensaje || 'Si se realizó un cobro, escríbanos a consultores@mhorizon.com.ec y lo revisaremos de inmediato.', color: 'text-red-600' },
    };
    const t = textos[estado] ?? textos.error;

    return (
        <main>
            <Helmet>
                <title>Resultado del pago | MHORIZON</title>
                <meta name="robots" content="noindex" />
            </Helmet>
            <Header />
            <section className="bg-gray-800 px-4 py-24 fondo-puntos-claro">
                <div className="mx-auto max-w-xl rounded-3xl bg-white p-10 text-center shadow-xl">
                    <h1 className={`text-3xl font-extrabold tracking-tight ${t.color}`}>{t.titulo}</h1>
                    <p className="mt-4 text-gray-500 texto-desc">{t.texto}</p>

                    {(estado === 'aprobado' || estado === 'revisar') && (
                        <div className="mt-6 rounded-2xl bg-gray-50 p-5 text-left text-sm text-gray-600">
                            {detalle.monto && <p><b>Monto:</b> {detalle.monto}</p>}
                            {detalle.referencia && <p><b>Referencia:</b> {detalle.referencia}</p>}
                            {detalle.autorizacion && <p><b>Autorización:</b> {detalle.autorizacion}</p>}
                        </div>
                    )}

                    {estado !== 'verificando' && (
                        <Link to="/soluciones/membresia" className="mt-8 inline-block rounded-xl bg-orange-500 px-6 py-3 font-bold text-white hover:bg-orange-600">
                            {estado === 'aprobado' || estado === 'revisar' ? 'Volver a la membresía' : 'Intentar de nuevo'}
                        </Link>
                    )}
                </div>
            </section>
            <section className="bg-blue-200 fondo-puntos">
                <Footer />
            </section>
        </main>
    );
}