<?php

namespace App\Services;

use Illuminate\Mail\Mailable;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;

class CorreoMilton
{
    public const EQUIPO = 'consultores@mhorizon.com.ec';

    /**
     * Envía al cliente un correo a nombre de Milton Montecé, desde su dirección (config mail.milton).
     * Usa su propia cuenta si el servidor tiene la contraseña (MAIL_MILTON_PASSWORD); si no, la cuenta principal con su dirección.
     * Si el servidor de correo no lo acepta, sale desde la dirección principal para que el cliente reciba su respuesta.
     */
    public static function enviar(string $para, Mailable $correo): void
    {
        $respaldo = clone $correo;
        $cuenta = filled(config('mail.mailers.milton.password')) ? 'milton' : null;

        try {
            Mail::mailer($cuenta)->to($para)->send($correo);
        } catch (TransportExceptionInterface $e) {
            Log::warning('El correo no pudo salir desde la cuenta de Milton Montecé; se envía desde la principal', ['error' => $e->getMessage()]);
            $respaldo->desdeCuentaPrincipal = true;
            Mail::to($para)->send($respaldo);
        }
    }

    /**
     * Avisos internos de pagos, activaciones y renovaciones de membresía: a Milton Montecé, con copia al equipo.
     * Van por separado para que, si una dirección falla, la otra igual reciba el aviso. Solo da error si no llegó a ninguna.
     */
    public static function avisarMembresia(Mailable $aviso): void
    {
        $error = null;
        $enviados = 0;

        foreach ([config('mail.milton.address'), self::EQUIPO] as $para) {
            try {
                Mail::to($para)->send(clone $aviso);
                $enviados++;
            } catch (\Throwable $e) {
                $error = $e;
                Log::error('No se pudo enviar el aviso de membresía', ['para' => $para, 'error' => $e->getMessage()]);
            }
        }

        if ($enviados === 0 && $error) {
            throw $error;
        }
    }
}
