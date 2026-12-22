<?php

namespace App\Mail;

use App\Models\Membresia;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class MembresiaFinPruebaMail extends Mailable {
    use Queueable, SerializesModels;
    
    public function __construct(public Membresia $membresia){}

    public function envelope(): Envelope {
        return new Envelope(
            from: new Address(config('mail.from.address'), 'MHORIZON'),
            replyTo: [new Address('consultores@mhorizon.com.ec', 'MHORIZON')],
            subject: 'Su prueba gratis de la Membresía MHORIZON ha finalizado',
        );
    }

    public function content(): Content {
        return new Content(
            view: 'emails.membresia_fin_prueba',
            with: ['m' => $this->membresia, 'porConsultas' => $this->membresia->estado() === 'prueba'],
        );
    }
}