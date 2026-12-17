import React, {useEffect} from "react";
import { Link } from "react-router-dom";
import { Cookie } from "lucide-react";
import CookieConsent, { getCookieConsentValue } from "react-cookie-consent";
import { initGA, logPageView } from "./analyticsConfig";

// Aviso de cookies (rediseño dic-2026): tarjeta abajo a la izquierda, con la línea gráfica del sitio y los dos
// botones del mismo tamaño. La cookie, su duración y la activación de Analytics no cambian.
export const CookieBanner: React.FC = () => {
    useEffect(() => {
        const isConsentGiven = getCookieConsentValue("mi_web_consentimiento");
        if (isConsentGiven === "true") {
            initGA();
            logPageView();
        }
    }, []);

    const handleAccept = () => {
        initGA();
        logPageView();
    };

    const boton = "h-10 flex-1 cursor-pointer rounded-sm px-4 text-[0.82rem] font-semibold tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500";

    return (
    <CookieConsent
      location="none"
      disableStyles
      buttonText="Aceptar"
      declineButtonText="Rechazar"
      enableDeclineButton
      cookieName="mi_web_consentimiento"
      expires={365}
      onAccept={handleAccept}
      containerClasses="fixed inset-x-3 bottom-3 z-[60] font-intranet overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_24px_60px_-20px_rgba(23,30,39,0.45)] sm:inset-x-auto sm:bottom-6 sm:left-6 sm:w-[26rem]"
      contentClasses="px-5 pt-5"
      buttonWrapperClasses="flex gap-2.5 px-5 pb-5 pt-4"
      declineButtonClasses={`${boton} border border-slate-300 bg-white text-navy-900 hover:border-navy-900`}
      buttonClasses={`${boton} border border-navy-900 bg-navy-900 text-white hover:bg-orange-500 hover:border-orange-500`}
      customContainerAttributes={{ role: "region", "aria-label": "Aviso de cookies" }}
    >
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-navy-900">
          <Cookie size={18} />
        </span>
        <div>
          <p className="text-[0.95rem] font-semibold text-navy-900">Su privacidad</p>
          <p className="mt-1 text-[0.82rem] leading-relaxed text-slate-600">
            Usamos cookies propias y de terceros para analizar el tráfico y mejorar su experiencia en el sitio. Puede aceptarlas o rechazarlas.{" "}
            <Link to="/politicas-de-privacidad" className="font-medium text-navy-900 underline decoration-slate-300 underline-offset-2 hover:decoration-orange-500">
              Política de privacidad
            </Link>
          </p>
        </div>
      </div>
    </CookieConsent>
  );
}
