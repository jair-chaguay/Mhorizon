<?php

namespace App\Mail;
use App\Models\Membresia;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class MembresiaClienteMail extends Mailable {
    use Queueable, SerializesModels;
    public function __construct(public Membresia $membresia){}

    public function envelope(): Envelope{
        return new Envelope(
            from: new Address(config('mail.from.address'), 'MHORIZON'),
            replyTo: [new Address('consultores@mhorizon.com.ec', 'MHORIZON')],
            subject: 'Nuevas funciones disponibles en su Portal Cliente',
        );
    }
    public function content(): Content
    {
        return new Content(view: 'emails.membresia_cliente', with: ['m' => $this->membresia]);
    }
}