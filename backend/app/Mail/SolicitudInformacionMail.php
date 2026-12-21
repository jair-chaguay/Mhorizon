<?php

namespace App\Mail;

use App\Models\ConsultaTributaria;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

// Correo sencillo, como escrito por una persona: qué información falta y el enlace para enviarla
class SolicitudInformacionMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public ConsultaTributaria $consulta,
        public string $mensaje,      // saludo y lista de lo que falta, redactado por el revisor
        public int $quedarian,       // consultas que le quedarán después de completar
        public int $limite,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            from: new Address(config('mail.from.address'), 'Milton Montecé | MHORIZON'),
            replyTo: [new Address('consultores@mhorizon.com.ec', 'MHORIZON')],
            subject: 'Su consulta CTC-' . $this->consulta->id . ': necesitamos un dato adicional',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.solicitud_informacion',
            text: 'emails.solicitud_informacion_texto',
            with: ['url' => $this->consulta->urlSeguimiento()],
        );
    }
}
