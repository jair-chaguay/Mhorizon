<?php

namespace App\Mail;

use App\Models\SolicitudMembresia;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

// Compra directa de la membresía: al equipo le llega la solicitud con los datos y el total; al cliente, la confirmación de que se recibió.
// Cuando el equipo la acepta, el cliente recibe MembresiaRegistroMail ("Su Membresía MHORIZON está activa").
class MembresiaContratarMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public SolicitudMembresia $solicitud, public bool $paraCliente)
    {
    }

    public function envelope(): Envelope
    {
        $s = $this->solicitud;

        return new Envelope(
            from: new Address(config('mail.from.address'), 'MHORIZON'),
            replyTo: [$this->paraCliente ? new Address('consultores@mhorizon.com.ec', 'MHORIZON') : new Address($s->correo, $s->nombre)],
            subject: $this->paraCliente
                ? 'Recibimos su solicitud de la Membresía MHORIZON'
                : 'Solicitud de activación: ' . $s->empresa . ' (RUC ' . $s->ruc . ')',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: $this->paraCliente ? 'emails.membresia_contratar_cliente' : 'emails.membresia_contratar_equipo',
            with: ['s' => $this->solicitud],
        );
    }
}
