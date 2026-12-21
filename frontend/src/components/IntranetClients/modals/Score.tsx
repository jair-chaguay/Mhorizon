import React, { useState, useEffect } from "react";
import ReactDOM from "react-dom"; 
import { Check, Loader2 } from 'lucide-react';
import api from '../../../api/axios';
import { Aviso, Dialogo } from '../../pages/Intranet/Dialogo';
import { Campo } from '../../pages/Intranet/PiezasFormulario';
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO } from '../../pages/Intranet/estilos';

interface Pregunta {
    id: number;
    enunciado: string;
    peso_maximo: number;
}

interface ModalScoreProps {
    onClose: () => void;
    clienteId: number; 
    onScoreActualizado: () => void; 
}

const Score: React.FC<ModalScoreProps> = ({ onClose, clienteId, onScoreActualizado }) => {
    const [preguntas, setPreguntas] = useState<Pregunta[]>([]);
    const [respuestas, setRespuestas] = useState<Record<number, number>>({});
    const [comentario, setComentario] = useState<string>('');
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const cargarPreguntas = async () => {
            try {
                const response = await api.get('/preguntas-score');
                setPreguntas(response.data.preguntas);
            } catch (error) {
                console.error("Error al cargar las preguntas:", error);
            } finally {
                setIsLoading(false);
            }
        };

        cargarPreguntas();
    }, []);

    const manejarCambio = (preguntaId: number, valor: number) => {
        setRespuestas(prev => ({
            ...prev,
            [preguntaId]: valor
        }));
    };

    const manejarEnvio = async (evento: React.FormEvent) => {
        evento.preventDefault();
        
        const formatoRespuestas = Object.entries(respuestas).map(([id, valor]) => ({
            pregunta_id: Number(id),
            valor: valor
        }));

        setIsSubmitting(true);
        setError(null);
        try {
            await api.post(`/clientes/${clienteId}/evaluar-score`, {
                respuestas: formatoRespuestas,
                comentario: comentario
            });
            onScoreActualizado(); 
            onClose(); 
            
        } catch (error) {
            console.error("Error al enviar la evaluación:", error);
            setError('No se pudo enviar la evaluación. Intente de nuevo en unos minutos.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const todasRespondidas = preguntas.length > 0 && Object.keys(respuestas).length === preguntas.length;
    const tieneComentario = comentario.trim().length > 0;

    const modalContent = (
        <Dialogo
            id="modal-score"
            etiqueta="Evaluación del servicio"
            titulo="Califique nuestro servicio"
            descripcion="Responda de 1 (muy bajo) a 5 (excelente). Su evaluación actualiza el score tributario de su panel."
            onClose={onClose}
            onSubmit={manejarEnvio}
            ocupado={isSubmitting}
            ancho="xl"
            pie={
                <>
                    <button type="button" onClick={onClose} disabled={isSubmitting} className={BOTON_SECUNDARIO}>Cancelar</button>
                    <button type="submit" disabled={!todasRespondidas || !tieneComentario || isSubmitting} className={BOTON_PRIMARIO}>
                        {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                        {isSubmitting ? 'Enviando…' : 'Enviar evaluación'}
                    </button>
                </>
            }
        >
            {error && <Aviso>{error}</Aviso>}
            {isLoading ? (
                <div className="space-y-3">
                    {[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-lg bg-slate-100" />)}
                </div>
            ) : (
                <>
                    <ol className="space-y-3">
                        {preguntas.map((pregunta, index) => (
                            <li key={pregunta.id}>
                                <fieldset className="rounded-lg border border-slate-200 px-4 py-3.5">
                                    <legend className="sr-only">{pregunta.enunciado}</legend>
                                    <p aria-hidden className="text-sm font-medium leading-snug text-slate-900">
                                        <span className="mr-1.5 tabular-nums text-slate-400">{index + 1}.</span>{pregunta.enunciado}
                                    </p>
                                    <div className="mt-3 flex gap-2">
                                        {[1, 2, 3, 4, 5].map((numero) => {
                                            const estaSeleccionada = respuestas[pregunta.id] === numero;
                                            return (
                                                <label
                                                    key={numero}
                                                    className={`grid h-9 w-11 cursor-pointer place-items-center rounded-lg border text-sm font-semibold tabular-nums transition has-focus-visible:ring-2 has-focus-visible:ring-brand-600/30 ${
                                                        estaSeleccionada
                                                        ? "border-brand-600 bg-brand-600 text-white"
                                                        : "border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900"
                                                    }`}
                                                >
                                                    <input
                                                        type="radio"
                                                        name={`pregunta_${pregunta.id}`}
                                                        value={numero}
                                                        checked={estaSeleccionada}
                                                        onChange={() => manejarCambio(pregunta.id, numero)}
                                                        className="sr-only"
                                                    />
                                                    {numero}
                                                </label>
                                            )
                                        })}
                                    </div>
                                </fieldset>
                            </li>
                        ))}
                    </ol>
                    <Campo etiqueta="Su recomendación" htmlFor="score-comentario" ayuda="Cuéntenos qué podemos mejorar o qué valora de nuestro servicio.">
                        <textarea
                            id="score-comentario"
                            required
                            value={comentario}
                            onChange={(e) => setComentario(e.target.value)}
                            className={`${CAMPO} resize-y`}
                            rows={3}
                        ></textarea>
                    </Campo>
                </>
            )}
        </Dialogo>
    );

    return ReactDOM.createPortal(modalContent, document.body);
}

export default Score;