
export const Terminos = () => {
    return (
        <section className="bg-white py-16 md:py-24 selection:bg-orange-100 selection:text-orange-900">
            <div className="max-w-4xl mx-auto px-5 sm:px-8 md:px-12">
                
                <div className="mb-14">
                    <h1 className="text-[2rem] md:text-[2.5rem] uppercase font-bold text-gray-900 tracking-tight leading-tight mb-6">
                        Términos y Condiciones de Uso
                    </h1>
                </div>

                <div className="space-y-10 text-[1.05rem] md:text-[1.1rem] text-gray-600 font-light leading-relaxed">
                    
                    <div>
                        <h2 className="text-lg md:text-xl font-semibold text-gray-900 mb-3">
                            1. Aceptación de los Términos
                        </h2>
                        <p>
                            El acceso y uso del sitio web de MHORIZON atribuye la condición de usuario y expresa la aceptación plena de los presentes términos. Si no está de acuerdo con estas condiciones, le solicitamos abstenerse de utilizar este portal.
                        </p>
                    </div>

                    <div>
                        <h2 className="text-lg md:text-xl font-semibold text-gray-900 mb-3">
                            2. Naturaleza de la Información (Exención de Responsabilidad)
                        </h2>
                        <p>
                            Los contenidos, artículos y descripciones de servicios publicados en este sitio web tienen un propósito estrictamente informativo y referencial. Bajo ninguna circunstancia constituyen asesoría financiera, tributaria, legal o auditoría formal. La contratación de nuestros servicios de estructuración, control de riesgos o consultoría requiere un análisis previo y la suscripción de un contrato formal. MHORIZON no se responsabiliza por decisiones corporativas tomadas basándose únicamente en la información de este sitio.
                        </p>
                    </div>

                    <div>
                        <h2 className="text-lg md:text-xl font-semibold text-gray-900 mb-3">
                            3. Propiedad Intelectual
                        </h2>
                        <p>
                            Todo el contenido de este sitio web, incluyendo textos, diseño, arquitectura de la información, logotipos y marca MHORIZON, está protegido por las leyes de propiedad intelectual vigentes en Ecuador e internacionalmente. Queda estrictamente prohibida su reproducción, distribución o modificación sin autorización previa y por escrito.
                        </p>
                    </div>

                    <div>
                        <h2 className="text-lg md:text-xl font-semibold text-gray-900 mb-3">
                            4. Uso Correcto del Sitio
                        </h2>
                        <p>
                            El usuario se compromete a utilizar el sitio web y sus servicios de conformidad con la ley, la moral y el orden público. Se prohíbe el uso del portal con fines ilícitos o lesivos contra MHORIZON o terceros.
                        </p>
                    </div>

                    {/* Borrador para revisión de MHORIZON: condiciones de la membresía de consultoría y del Portal Cliente */}
                    <div id="membresia">
                        <h2 className="text-lg md:text-xl font-semibold text-gray-900 mb-3">
                            5. Membresía de Consulta Tributaria y Contable y Portal Cliente
                        </h2>
                        <ul className="list-disc space-y-2 pl-5">
                            <li>Cada empresa puede tener una sola membresía, asociada a su RUC, a un correo y a un número de celular. El usuario declara que los datos que registra son verdaderos y que está autorizado para consultar en nombre de la empresa.</li>
                            <li>El acceso al Portal Cliente es personal. El usuario es responsable de mantener su contraseña en reserva y de las consultas que se envíen con su cuenta.</li>
                            <li>La prueba sin costo dura 30 días e incluye hasta 10 consultas. Al terminar, no se pueden enviar nuevas consultas hasta que se active la membresía; las consultas y los informes anteriores siguen disponibles en el Portal Cliente.</li>
                            <li>La membresía incluye hasta 10 consultas al mes y se paga por anticipado, por un mes o por varios meses juntos. Las consultas que no se usan en un mes no se acumulan para el siguiente. Al terminar el período pagado hay un plazo de 10 días para el pago de la renovación.</li>
                            <li>Las respuestas se entregan por escrito y se basan en la información y los documentos que el usuario envía. Si la información está incompleta, MHORIZON puede pedir que se complete antes de responder.</li>
                            <li>MHORIZON puede desactivar el acceso de una cuenta que se use de forma contraria a estos términos.</li>
                        </ul>
                    </div>

                    <div>
                        <h2 className="text-lg md:text-xl font-semibold text-gray-900 mb-3">
                            6. Jurisdicción y Ley Aplicable
                        </h2>
                        <p>
                            Los presentes términos se rigen e interpretan de acuerdo con las leyes de la República del Ecuador. Para cualquier controversia que pudiera derivarse del acceso o uso de este sitio web, las partes se someten a la jurisdicción de los tribunales competentes de la ciudad de Guayaquil.
                        </p>
                    </div>

                </div>
            </div>
        </section>
    );
};