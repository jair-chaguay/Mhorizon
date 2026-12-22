<?php

namespace App\Mail;

use App\Models\ConsultaAclaracion;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

// Respuesta a una aclaración: la redacta el especialista en la intranet; el saludo y la firma los pone la plantilla
class RespuestaAclaracionMail extends Mailable
{
    use FirmaMilton, Queueable, SerializesModels;

    public function __construct(public ConsultaAclaracion $aclaracion) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            from: $this->remitente(),
            replyTo: [new Address('consultores@mhorizon.com.ec', 'MHORIZON')],
            subject: 'Respuesta a su aclaración sobre la consulta N.º CTC-' . $this->aclaracion->consulta_id,
        );
    }

    public function content(): Content
    {
        $consulta = $this->aclaracion->consulta;

        return new Content(
            view: 'emails.respuesta_aclaracion',
            text: 'emails.respuesta_aclaracion_texto',
            with: [
                'consulta'  => $consulta,
                'respuesta' => self::sinSaludo($this->aclaracion->respuesta),
                'restantes' => $consulta->aclaracionesRestantes(),
                'url'       => $consulta->urlSeguimiento(),
            ],
        );
    }

    // El saludo ya está en la plantilla: si el texto empieza con uno ("Estimado(a) María:"), se quita para no repetirlo
    private static function sinSaludo(string $texto): string
    {
        return preg_replace('/^\s*(estimad[oa]|hola|buen[oa]s)[^\r\n]{0,80}[:,.]\s*\R+/iu', '', $texto) ?? $texto;
    }
}
