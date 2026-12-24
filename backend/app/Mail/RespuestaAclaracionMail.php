<?php

namespace App\Mail;

use App\Models\ConsultaAclaracion;
use Carbon\CarbonInterface;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Mail\Mailables\Headers;
use Illuminate\Queue\SerializesModels;

// Respuesta a una aclaración: el especialista la revisa en la intranet; el saludo y la firma los pone la plantilla.
// Llega al cliente en el mismo correo de la respuesta a su consulta: mismo asunto con "Re:", como respuesta a ese correo
// y con los mensajes anteriores citados debajo de la firma.
class RespuestaAclaracionMail extends Mailable
{
    use FirmaMilton, Queueable, SerializesModels;

    public function __construct(public ConsultaAclaracion $aclaracion) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            from: $this->remitente(),
            replyTo: [new Address('consultores@mhorizon.com.ec', 'MHORIZON')],
            subject: 'Re: ' . $this->aclaracion->consulta->asuntoRespuesta(),
        );
    }

    // Continúa el correo de la respuesta y, si ya hubo otras aclaraciones, la última que recibió el cliente
    public function headers(): Headers
    {
        $anteriores = [
            $this->aclaracion->consulta->idCorreo(),
            ...$this->aclaracion->enviadasAntes()->map(fn ($a) => $a->idCorreo()),
        ];

        return new Headers(
            messageId: $this->aclaracion->idCorreo(),
            references: $anteriores,
            text: ['In-Reply-To' => '<' . end($anteriores) . '>'],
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
                'url'       => $consulta->urlSeguimiento(),
                'anteriores' => $this->aclaracion->enviadasAntes()->reverse()->map(fn ($a) => [
                    'fecha'     => self::fecha($a->respondida_at),
                    'pregunta'  => $a->pregunta,
                    'respuesta' => self::sinSaludo((string) $a->respuesta),
                ])->all(),
                'enviada'     => self::fecha($consulta->respondida_at),
                'descripcion' => $consulta->descripcion(),
                'fecha'       => $consulta->created_at->locale('es')->translatedFormat('j \d\e F \d\e Y'),
            ],
        );
    }

    // "El 21 de diciembre de 2026, 10:15", como citan los mensajes anteriores los programas de correo
    private static function fecha(?CarbonInterface $f): string
    {
        return $f ? 'El ' . $f->locale('es')->translatedFormat('j \d\e F \d\e Y, H:i') . ', ' : '';
    }

    // El saludo ya está en la plantilla: si el texto empieza con uno ("Estimado(a) María:"), se quita para no repetirlo
    private static function sinSaludo(string $texto): string
    {
        return preg_replace('/^\s*(estimad[oa]|hola|buen[oa]s)[^\r\n]{0,80}[:,.]\s*\R+/iu', '', $texto) ?? $texto;
    }
}
