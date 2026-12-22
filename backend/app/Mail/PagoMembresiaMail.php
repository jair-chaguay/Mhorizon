<?php

namespace App\Mail;
use App\Models\PagoMembresia;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class PagoMembresiaMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public PagoMembresia $pago, public bool $paraCliente, public ?string $cuenta = null)
    {
    }

    public function envelope(): Envelope{
        return new Envelope(
            from: new Address(config('mail.from.address'), 'MHORIZON'),
            replyTo: [new Address('consultores@mhorizon.com.ec', 'MHORIZON')],
            subject: $this->paraCliente
                ? 'Confirmación de pago de su Membresía MHORIZON'
                : ($this->pago->estado === 'revisar' ? 'Revisar: ' : '') . 'Nuevo pago de membresía: ' . $this->pago->empresa,
        );
    }

    public function content(): Content
    {
        return new Content(view: $this->paraCliente ? 'emails.pago_membresia_cliente' : 'emails.pago_membresia_equipo');
    }

}