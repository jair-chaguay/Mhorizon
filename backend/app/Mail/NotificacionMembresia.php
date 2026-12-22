<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use Illuminate\Mail\Mailables\Address;

class NotificacionMembresia extends Mailable
{
    use Queueable, SerializesModels;
    public $datos;

    /**
     * Create a new message instance.
     */
    public function __construct($datos)
    {
        $this-> datos = $datos;
    }

    /**
     * Get the message envelope.
     */
    public function envelope(): Envelope
    {
         return new Envelope(
            from: new Address('informativo@mhorizon.com.ec', 'MHORIZON'),
            replyTo: [new Address($this->datos['correo'], $this->datos['nombre'])],
            subject: 'Nueva solicitud de membresía: ' . $this->datos['empresa'],
        );
    }

    /**
     * Get the message content definition.
     */
    public function content(): Content
    {
        return new Content(
            view: 'emails.nueva_membresia'
        );
    }


    public function attachments(): array
    {
        return [];
    }
}
