<?php
namespace App\Mail;
use App\Models\Membresia;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class MembresiaRecordatorioPagoMail extends Mailable {
    use Queueable, SerializesModels;

    public function __construct(public Membresia $membresia){}

    public function envelope(): Envelope {
        $prueba = $this->membresia->origen === 'prueba';

        return new Envelope(
            from: new Address(config('mail.from.address'), 'MHORIZON'),
            replyTo: [new Address('consultores@mhorizon.com.ec', 'MHORIZON')],
            subject: $prueba
                ? 'Su prueba gratis de la Membresía MHORIZON termina pronto'
                : 'Su Membresía MHORIZON vence pronto: renueve su pago',
        );
    }

    public function content(): Content {
        return new Content(
            view: 'emails.membresia_recordatorio_pago',
            with: ['m' => $this->membresia, 'prueba' => $this->membresia->origen === 'prueba'],
        );
    }
}
