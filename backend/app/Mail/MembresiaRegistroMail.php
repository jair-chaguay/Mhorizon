<?php

namespace App\Mail;

use App\Models\Membresia;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

// Aviso al registrarse en la membresía: al cliente (prueba de 30 días activa) y al equipo (nuevo registro)
class MembresiaRegistroMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Membresia $membresia, public bool $paraCliente, public ?string $cuenta = null)
    {
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            from: new Address(config('mail.from.address'), 'MHORIZON'),
            replyTo: [new Address('consultores@mhorizon.com.ec', 'MHORIZON')],
            subject: $this->paraCliente
                ? ($this->membresia->origen === 'prueba'
                    ? 'Su prueba gratis de la Membresía MHORIZON está activa'
                    : 'Su Membresía MHORIZON está activa')
                : 'Nueva membresía en prueba: ' . $this->membresia->empresa . ' (RUC ' . $this->membresia->ruc . ')',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: $this->paraCliente ? 'emails.membresia_registro_cliente' : 'emails.membresia_registro_equipo',
            with: ['m' => $this->membresia, 'cuenta' => $this->cuenta],
        );
    }
}
