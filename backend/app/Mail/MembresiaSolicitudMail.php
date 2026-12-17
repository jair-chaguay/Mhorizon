<?php

namespace App\Mail;

use App\Models\Membresia;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

// Aviso al equipo: el cliente pidió activar o renovar su membresía, o más consultas. El pago es manual:
// el equipo le envía la factura y, con el pago confirmado, activa el período en la intranet.
class MembresiaSolicitudMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Membresia $membresia, public string $tipo, public string $desde)
    {
    }

    public function envelope(): Envelope
    {
        $que = match ($this->tipo) {
            'activacion' => 'Activar membresía',
            'renovacion' => 'Renovar membresía',
            default      => 'Más consultas',
        };

        return new Envelope(
            from: new Address(config('mail.from.address'), 'MHORIZON'),
            replyTo: [new Address($this->membresia->correo, $this->membresia->nombre)],
            subject: $que . ': ' . $this->membresia->empresa . ' (RUC ' . $this->membresia->ruc . ')',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.membresia_solicitud_equipo',
            with: ['m' => $this->membresia, 'tipo' => $this->tipo, 'desde' => $this->desde],
        );
    }
}
