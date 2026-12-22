<?php

namespace App\Mail;

use App\Models\Membresia;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

// Aviso al cliente cuando el equipo registra su pago en la intranet: su membresía quedó activa o renovada.
// Es el correo que el Portal Cliente le ofrece al solicitar la activación o la renovación.
class MembresiaActivadaMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Membresia $membresia, public bool $renovacion)
    {
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            from: new Address(config('mail.from.address'), 'MHORIZON'),
            replyTo: [new Address('consultores@mhorizon.com.ec', 'MHORIZON')],
            subject: $this->renovacion ? 'Su Membresía MHORIZON ha sido renovada' : 'Su Membresía MHORIZON está activa',
        );
    }

    public function content(): Content
    {
        return new Content(view: 'emails.membresia_activada', with: ['m' => $this->membresia]);
    }
}
