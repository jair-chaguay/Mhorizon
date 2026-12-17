import { useState } from 'react';
import api from '../../api/axios';

export interface DatosPago {
    token: string;
    storeId: string;
    clientTransactionId: string;
    amount: number;
    amountWithTax: number;
    tax: number;
    currency: string,
    reference:string,
    iva: number;
}

export const useFormMembresia = () => {
    const [isLoading, setIsLoading] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [pago, setPago] = useState<DatosPago | null>(null);

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const form = e.currentTarget;
        // Por ahora el pago es manual: los formularios solo envían la solicitud y un asesor contacta al cliente
        // con la factura. El pago en línea (PayPhone) queda disponible solo si un botón lo pide con value="pagar".
        const accion = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value || 'contacto';
        setIsLoading(true);
        setIsSuccess(false);
        setErrorMessage('');
        const data: Record<string, FormDataEntryValue> = Object.fromEntries(new FormData(form).entries());

        try {
            if (accion === 'contacto') {
                if (data.plan) {
                    data.mensaje = `[${data.plan}] ${data.mensaje ?? ''}`.trim();
                }
                delete data.plan;
                await api.post('/membresia/solicitar', data);
                setIsSuccess(true);
                form.reset();
            } else {
                delete data.plan;
                const { data: datosPago } = await api.post('/membresia/pago/iniciar', data);
                setPago(datosPago);
            }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (error: any) {
            setErrorMessage(error?.response?.data?.message || 'Ocurrió un error.')
        } finally {
            setIsLoading(false);
        }
    };
    const volverAlFormulario = () => setPago(null);

    const resetForm = () => {
        setIsSuccess(false);
        setErrorMessage('');
        setPago(null);
    };

    return { isLoading, isSuccess, errorMessage, pago, handleSubmit, resetForm, volverAlFormulario };
};