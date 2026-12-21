<?php

namespace App\Mail;

use App\Models\ConsultaAclaracion;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

// Respuesta a una aclaración: correo sencillo, como una respuesta escrita por una persona
class RespuestaAclaracionMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public ConsultaAclaracion $aclaracion) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            from: new Address(config('mail.from.address'), 'Milton Montecé | MHORIZON'),
            replyTo: [new Address('consultores@mhorizon.com.ec', 'MHORIZON')],
            subject: 'Re: Su consulta CTC-' . $this->aclaracion->consulta_id,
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
                'restantes' => $consulta->aclaracionesRestantes(),
                'url'       => $consulta->urlSeguimiento(),
            ],
        );
    }
}
